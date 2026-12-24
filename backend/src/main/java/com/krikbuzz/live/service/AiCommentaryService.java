package com.krikbuzz.live.service;

import com.krikbuzz.live.dto.AiDtos.AiCommentaryDto;
import com.krikbuzz.live.dto.MatchDtos.BallDeliveryDto;
import com.krikbuzz.live.entity.AiCommentaryEntity;
import com.krikbuzz.live.repository.AiCommentaryRepository;
import com.krikbuzz.live.repository.MatchRepository;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

@Service
public class AiCommentaryService {

    private final AiCommentaryRepository commentaryRepository;
    private final MatchRepository matchRepository;
    private final GeminiClientService geminiClient;
    private final SimpMessagingTemplate messagingTemplate;

    public AiCommentaryService(
            AiCommentaryRepository commentaryRepository,
            MatchRepository matchRepository,
            GeminiClientService geminiClient,
            SimpMessagingTemplate messagingTemplate
    ) {
        this.commentaryRepository = commentaryRepository;
        this.matchRepository = matchRepository;
        this.geminiClient = geminiClient;
        this.messagingTemplate = messagingTemplate;
    }

    @Async
    public void generateAndBroadcastCommentaryAsync(BallDeliveryDto delivery) {
        try {
            AiCommentaryDto dto = generateAndPersistCommentary(delivery);
            messagingTemplate.convertAndSend("/topic/matches/" + delivery.matchId() + "/commentary", dto);
        } catch (Exception ignored) {
            // Commentary failure must NEVER interrupt ball persistence or broadcasting
        }
    }

    @Transactional
    public AiCommentaryDto generateAndPersistCommentary(BallDeliveryDto delivery) {
        if (commentaryRepository.existsByMatchIdAndSequenceNumber(delivery.matchId(), delivery.sequenceNumber())) {
            return commentaryRepository.findByMatchIdOrderBySequenceNumberAsc(delivery.matchId()).stream()
                    .filter(c -> c.getSequenceNumber() == delivery.sequenceNumber())
                    .findFirst()
                    .map(this::toDto)
                    .orElseThrow();
        }

        String prompt = buildGroundedPrompt(delivery);
        Optional<String> aiText = geminiClient.generateText(prompt);

        boolean aiGenerated = aiText.isPresent();
        String source = aiGenerated ? "gemini-ai" : "rule-based-fallback";
        String commentaryText = aiText.orElseGet(() -> buildGroundedFallbackLine(delivery));

        AiCommentaryEntity entity = new AiCommentaryEntity();
        entity.setMatchId(delivery.matchId());
        entity.setSequenceNumber(delivery.sequenceNumber());
        entity.setOverBall(delivery.overBall());
        entity.setCommentary(commentaryText);
        entity.setAiGenerated(aiGenerated);
        entity.setSource(source);

        AiCommentaryEntity saved = commentaryRepository.saveAndFlush(entity);
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public List<AiCommentaryDto> getMatchCommentary(String matchId) {
        if (!matchRepository.existsById(matchId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        }
        return commentaryRepository.findByMatchIdOrderBySequenceNumberAsc(matchId)
                .stream()
                .map(this::toDto)
                .toList();
    }

    private String buildGroundedPrompt(BallDeliveryDto d) {
        return "Write ONE short cricket commentary sentence strictly from these facts (invent nothing): "
                + "Over " + d.overBall()
                + ", Bowler: " + d.bowlerName()
                + ", Striker: " + d.strikerName()
                + ", Outcome: " + d.outcome()
                + ", Runs: " + d.runsScored()
                + ", Extra: " + d.extraType()
                + ", Wicket: " + d.wicket()
                + ", Score: " + d.totalScoreRuns() + "/" + d.totalScoreWickets()
                + " (" + d.oversDisplay() + " ov).";
    }

    public String buildGroundedFallbackLine(BallDeliveryDto d) {
        String eventPart;
        if (d.wicket()) {
            eventPart = "WICKET! " + d.bowlerName() + " dismisses " + d.strikerName() + ".";
        } else if ("WD".equals(d.extraType())) {
            eventPart = d.bowlerName() + " bowls a wide to " + d.strikerName() + " (" + d.runsScored() + " extra).";
        } else if ("NB".equals(d.extraType())) {
            eventPart = "No ball from " + d.bowlerName() + " to " + d.strikerName() + ", " + d.runsScored() + " run(s) added.";
        } else if ("B".equals(d.extraType()) || "LB".equals(d.extraType())) {
            eventPart = d.bowlerName() + " to " + d.strikerName() + ", " + d.runsScored() + " " + d.extraType() + " extra(s).";
        } else if (d.runsScored() == 6) {
            eventPart = "SIX! " + d.strikerName() + " launches " + d.bowlerName() + " over the boundary!";
        } else if (d.runsScored() == 4) {
            eventPart = "FOUR! " + d.strikerName() + " finds the boundary off " + d.bowlerName() + ".";
        } else if (d.runsScored() == 0) {
            eventPart = "Dot ball from " + d.bowlerName() + " to " + d.strikerName() + ".";
        } else {
            eventPart = d.strikerName() + " takes " + d.runsScored() + " run(s) off " + d.bowlerName() + ".";
        }
        return "[Fallback] " + d.overBall() + ": " + eventPart
                + " Score: " + d.totalScoreRuns() + "/" + d.totalScoreWickets()
                + " (" + d.oversDisplay() + " ov).";
    }

    private AiCommentaryDto toDto(AiCommentaryEntity e) {
        return new AiCommentaryDto(
                e.getId(),
                e.getMatchId(),
                e.getSequenceNumber(),
                e.getOverBall(),
                e.getCommentary(),
                e.isAiGenerated(),
                e.getSource(),
                e.getCreatedAt()
        );
    }
}
