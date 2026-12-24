package com.krikbuzz.live.service;

import com.krikbuzz.live.dto.AiDtos.AskMatchRequest;
import com.krikbuzz.live.dto.AiDtos.AskMatchResponse;
import com.krikbuzz.live.dto.MatchDtos.*;
import com.krikbuzz.live.entity.UserEntity;
import com.krikbuzz.live.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;

@Service
public class AskMatchService {

    private static final Pattern SAFE_MATCH_ID = Pattern.compile("^[a-zA-Z0-9_-]{1,80}$");

    private final MatchService matchService;
    private final UserRepository userRepository;
    private final ChatRateLimiter rateLimiter;
    private final GeminiClientService geminiClient;

    public AskMatchService(
            MatchService matchService,
            UserRepository userRepository,
            ChatRateLimiter rateLimiter,
            GeminiClientService geminiClient
    ) {
        this.matchService = matchService;
        this.userRepository = userRepository;
        this.rateLimiter = rateLimiter;
        this.geminiClient = geminiClient;
    }

    @Transactional(readOnly = true)
    public AskMatchResponse askMatch(String userEmail, String matchId, AskMatchRequest req) {
        if (matchId == null || !SAFE_MATCH_ID.matcher(matchId).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid match ID");
        }

        UserEntity user = userRepository.findByEmail(userEmail.trim().toLowerCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));

        rateLimiter.checkAndRecord("ask:" + user.getId());

        MatchSummaryDto match = matchService.getMatch(matchId);
        MatchScorecardDto scorecard = matchService.getScorecard(matchId);
        List<BallDeliveryDto> balls = matchService.getBallsSince(matchId, 0L);

        List<String> contextUsed = buildGroundedContext(match, scorecard, balls);
        String question = req.question().trim();

        // Check if Gemini is configured; otherwise use grounded rule-based QA
        String prompt = "Answer strictly using ONLY the provided match facts. "
                + "If the answer is not in the facts, reply exactly: "
                + "\"The requested information is not available in the persisted match data.\" "
                + "Facts: " + String.join(" | ", contextUsed)
                + " Question: " + question;

        Optional<String> aiAnswer = geminiClient.generateText(prompt);
        if (aiAnswer.isPresent()) {
            String answerText = aiAnswer.get();
            boolean available = !answerText.toLowerCase(Locale.ROOT).contains("not available");
            return new AskMatchResponse(matchId, question, answerText, true, "gemini-ai", available, contextUsed);
        }

        // Grounded fallback answer (never fabricates unknown facts)
        GroundedFallbackResult fallback = answerFromGroundedData(question, match, scorecard, balls);
        return new AskMatchResponse(
                matchId,
                question,
                fallback.answer(),
                false,
                "rule-based-fallback",
                fallback.available(),
                contextUsed
        );
    }

    private List<String> buildGroundedContext(
            MatchSummaryDto match,
            MatchScorecardDto scorecard,
            List<BallDeliveryDto> balls
    ) {
        List<String> ctx = new ArrayList<>();
        ctx.add("Match: " + match.teamAName() + " vs " + match.teamBName() + " (" + match.series() + ", " + match.format() + ", Status: " + match.status() + ")");
        if (match.venue() != null) {
            ctx.add("Venue: " + match.venue());
        }
        for (InningsScorecardDto inn : scorecard.innings()) {
            ctx.add("Innings " + inn.inningsNumber() + " (" + inn.battingTeamCode() + "): "
                    + inn.totalRuns() + "/" + inn.wickets() + " in " + inn.overs() + " ov (CRR " + inn.runRate() + ")"
                    + (inn.targetRuns() != null ? ", Target " + inn.targetRuns() : "")
                    + (inn.resultNote() != null ? ", Note: " + inn.resultNote() : ""));
            for (BatterScorecardLine b : inn.batters()) {
                ctx.add("Batter " + b.name() + ": " + b.runs() + " runs (" + b.balls() + " balls, 4s=" + b.fours() + ", 6s=" + b.sixes() + ", SR " + b.strikeRate() + ")");
            }
            for (BowlerScorecardLine bw : inn.bowlers()) {
                ctx.add("Bowler " + bw.name() + ": " + bw.overs() + " ov, " + bw.runs() + " runs, " + bw.wickets() + " wkts (Econ " + bw.economy() + ")");
            }
        }
        if (!balls.isEmpty()) {
            BallDeliveryDto latest = balls.get(balls.size() - 1);
            ctx.add("Latest delivery: " + latest.overBall() + " (" + latest.outcome() + ") — " + latest.commentary());
        }
        return ctx;
    }

    private record GroundedFallbackResult(String answer, boolean available) {}

    private GroundedFallbackResult answerFromGroundedData(
            String question,
            MatchSummaryDto match,
            MatchScorecardDto scorecard,
            List<BallDeliveryDto> balls
    ) {
        String q = question.toLowerCase(Locale.ROOT);

        // Explicit unavailable topics unless persisted
        if (q.contains("weather") || q.contains("rain") || q.contains("toss") || q.contains("pitch") || q.contains("umpires")) {
            return new GroundedFallbackResult(
                    "The requested information is not available in the persisted match data.",
                    false
            );
        }

        // Check if asking about a specific batter or bowler in scorecard
        for (InningsScorecardDto inn : scorecard.innings()) {
            for (BatterScorecardLine b : inn.batters()) {
                if (q.contains(b.name().toLowerCase(Locale.ROOT))) {
                    return new GroundedFallbackResult(
                            "[Fallback] " + b.name() + " has scored " + b.runs() + " runs off " + b.balls()
                                    + " balls (SR " + b.strikeRate() + ", 4s: " + b.fours() + ", 6s: " + b.sixes() + ").",
                            true
                    );
                }
            }
            for (BowlerScorecardLine bw : inn.bowlers()) {
                if (q.contains(bw.name().toLowerCase(Locale.ROOT))) {
                    return new GroundedFallbackResult(
                            "[Fallback] " + bw.name() + " figures: " + bw.overs() + " overs, "
                                    + bw.runs() + " runs, " + bw.wickets() + " wicket(s) (Econ " + bw.economy() + ").",
                            true
                    );
                }
            }
        }

        // Score / run rate / status / target questions
        if (q.contains("score") || q.contains("run rate") || q.contains("crr") || q.contains("target") || q.contains("status") || q.contains("overs")) {
            if (scorecard.innings().isEmpty()) {
                return new GroundedFallbackResult(
                        "The requested information is not available in the persisted match data.",
                        false
                );
            }
            InningsScorecardDto latestInn = scorecard.innings().get(scorecard.innings().size() - 1);
            return new GroundedFallbackResult(
                    "[Fallback] " + match.teamAName() + " vs " + match.teamBName()
                            + " — Innings " + latestInn.inningsNumber() + " (" + latestInn.battingTeamCode() + "): "
                            + latestInn.totalRuns() + "/" + latestInn.wickets() + " in " + latestInn.overs()
                            + " overs (CRR " + latestInn.runRate() + ")."
                            + (latestInn.resultNote() != null ? " " + latestInn.resultNote() : ""),
                    true
            );
        }

        if (q.contains("last ball") || q.contains("latest") || q.contains("recent")) {
            if (balls.isEmpty()) {
                return new GroundedFallbackResult(
                        "The requested information is not available in the persisted match data.",
                        false
                );
            }
            BallDeliveryDto last = balls.get(balls.size() - 1);
            return new GroundedFallbackResult(
                    "[Fallback] Latest ball (" + last.overBall() + "): " + last.bowlerName() + " to "
                            + last.strikerName() + ", outcome " + last.outcome() + ". Score: "
                            + last.totalScoreRuns() + "/" + last.totalScoreWickets() + ".",
                    true
            );
        }

        return new GroundedFallbackResult(
                "The requested information is not available in the persisted match data.",
                false
        );
    }
}
