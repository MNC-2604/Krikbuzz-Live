package com.krikbuzz.live.service;

import com.krikbuzz.live.dto.MatchDtos.BallDeliveryDto;
import com.krikbuzz.live.dto.MatchDtos.RecordDeliveryRequest;
import com.krikbuzz.live.entity.BallDeliveryEntity;
import com.krikbuzz.live.entity.InningsEntity;
import com.krikbuzz.live.entity.MatchEntity;
import com.krikbuzz.live.repository.BallDeliveryRepository;
import com.krikbuzz.live.repository.InningsRepository;
import com.krikbuzz.live.repository.MatchRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Locale;

@Service
public class BallDeliveryService {

    private final MatchRepository matchRepository;
    private final InningsRepository inningsRepository;
    private final BallDeliveryRepository ballDeliveryRepository;
    private final PredictionService predictionService;

    public BallDeliveryService(
            MatchRepository matchRepository,
            InningsRepository inningsRepository,
            BallDeliveryRepository ballDeliveryRepository,
            PredictionService predictionService
    ) {
        this.matchRepository = matchRepository;
        this.inningsRepository = inningsRepository;
        this.ballDeliveryRepository = ballDeliveryRepository;
        this.predictionService = predictionService;
    }

    @Transactional
    public BallDeliveryDto recordDelivery(String matchId, RecordDeliveryRequest req) {
        return recordDelivery(matchId, req, null);
    }

    @Transactional
    public BallDeliveryDto recordDelivery(String matchId, RecordDeliveryRequest req, String externalBallKey) {
        if (externalBallKey != null && !externalBallKey.isBlank()
                && ballDeliveryRepository.existsByMatchIdAndExternalBallKey(matchId, externalBallKey)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Duplicate provider delivery key");
        }
        MatchEntity match = matchRepository.findById(matchId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));

        List<InningsEntity> inningsList = inningsRepository.findByMatchIdOrderByInningsNumberAsc(matchId);
        InningsEntity innings = inningsList.stream()
                .filter(i -> i.getInningsNumber() == req.inningsNumber())
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Innings not found"));

        if (innings.isCompleted()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Innings is already completed");
        }

        long nextSequence;
        if (req.sequenceNumber() != null) {
            if (ballDeliveryRepository.existsByMatchIdAndSequenceNumber(matchId, req.sequenceNumber())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Duplicate delivery sequence number");
            }
            long currentMax = ballDeliveryRepository.findMaxSequenceNumberByMatchId(matchId).orElse(0L);
            if (req.sequenceNumber() <= currentMax) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Sequence number must be strictly increasing (>" + currentMax + ")"
                );
            }
            nextSequence = req.sequenceNumber();
        } else {
            nextSequence = ballDeliveryRepository.findMaxSequenceNumberByMatchId(matchId).orElse(0L) + 1;
        }

        String outcome = req.outcome().trim().toUpperCase(Locale.ROOT);
        String extraType = req.extraType() != null && !req.extraType().isBlank()
                ? req.extraType().trim().toUpperCase(Locale.ROOT)
                : ("WD".equals(outcome) || "NB".equals(outcome) || "B".equals(outcome) || "LB".equals(outcome)
                ? outcome
                : "NONE");

        int extraRuns = req.extraRuns() != null
                ? req.extraRuns()
                : switch (extraType) {
                    case "WD", "B", "LB" -> req.runsScored();
                    case "NB" -> 1;
                    default -> 0;
                };

        boolean isLegalDelivery = !"WD".equals(extraType) && !"NB".equals(extraType);
        boolean isWicket = req.wicket() || "W".equals(outcome);

        int batRuns = req.batRuns() != null
                ? req.batRuns()
                : ("WD".equals(extraType) || "B".equals(extraType) || "LB".equals(extraType)
                ? 0
                : Math.max(0, req.runsScored() - extraRuns));

        int prevLegalBalls = innings.getLegalBalls();
        int nextLegalBalls = prevLegalBalls + (isLegalDelivery ? 1 : 0);

        int deliveryOver = isLegalDelivery ? (nextLegalBalls - 1) / 6 : prevLegalBalls / 6;
        int deliveryBall = isLegalDelivery ? ((nextLegalBalls - 1) % 6) + 1 : (prevLegalBalls % 6) + 1;
        boolean isOverComplete = isLegalDelivery && nextLegalBalls > 0 && nextLegalBalls % 6 == 0;

        int nextTotalRuns = innings.getTotalRuns() + req.runsScored();
        int nextWickets = Math.min(10, innings.getWickets() + (isWicket ? 1 : 0));

        innings.setTotalRuns(nextTotalRuns);
        innings.setWickets(nextWickets);
        innings.setLegalBalls(nextLegalBalls);

        switch (extraType) {
            case "WD" -> innings.setExtrasWide(innings.getExtrasWide() + extraRuns);
            case "NB" -> innings.setExtrasNoBall(innings.getExtrasNoBall() + extraRuns);
            case "B" -> innings.setExtrasBye(innings.getExtrasBye() + extraRuns);
            case "LB" -> innings.setExtrasLegBye(innings.getExtrasLegBye() + extraRuns);
            default -> { }
        }

        String striker = innings.getStrikerName() != null ? innings.getStrikerName() : "Striker";
        String nonStriker = innings.getNonStrikerName() != null ? innings.getNonStrikerName() : "Non-Striker";
        String bowler = innings.getCurrentBowlerName() != null ? innings.getCurrentBowlerName() : "Bowler";

        String nextStriker = striker;
        String nextNonStriker = nonStriker;
        String nextBowler = bowler;

        if (isWicket && nextWickets < 10 && req.nextBatterName() != null && !req.nextBatterName().isBlank()) {
            nextStriker = req.nextBatterName().trim();
        }

        int runningRuns = ("WD".equals(extraType) || "NB".equals(extraType))
                ? Math.max(0, req.runsScored() - 1)
                : req.runsScored();

        if (!isWicket && runningRuns % 2 == 1) {
            String tmp = nextStriker;
            nextStriker = nextNonStriker;
            nextNonStriker = tmp;
        }

        if (isOverComplete) {
            String tmp = nextStriker;
            nextStriker = nextNonStriker;
            nextNonStriker = tmp;
            if (req.nextBowlerName() != null && !req.nextBowlerName().isBlank()) {
                nextBowler = req.nextBowlerName().trim();
            }
        }

        innings.setStrikerName(nextStriker);
        innings.setNonStrikerName(nextNonStriker);
        innings.setCurrentBowlerName(nextBowler);

        // Evaluate innings completion & match result
        Integer maxOvers = innings.getMaxOvers();
        Integer maxBalls = maxOvers != null ? maxOvers * 6 : null;
        Integer target = innings.getTargetRuns();
        boolean hitTarget = target != null && nextTotalRuns >= target;
        boolean allOut = nextWickets >= 10;
        boolean oversFinished = maxBalls != null && nextLegalBalls >= maxBalls;
        boolean completed = hitTarget || allOut || oversFinished;

        innings.setCompleted(completed);
        if (target != null) {
            int firstInnings = innings.getFirstInningsScore() != null ? innings.getFirstInningsScore() : target - 1;
            if (hitTarget) {
                int wicketsRemaining = 10 - nextWickets;
                innings.setResultNote(innings.getBattingTeamCode() + " won by " + wicketsRemaining + " wicket" + (wicketsRemaining == 1 ? "" : "s"));
                match.setStatus("RESULT");
            } else if (allOut || oversFinished) {
                if (nextTotalRuns == firstInnings) {
                    innings.setResultNote("Match Tied — Scores level at " + firstInnings);
                } else {
                    int margin = Math.max(1, firstInnings - nextTotalRuns);
                    innings.setResultNote("Opponent won by " + margin + " run" + (margin == 1 ? "" : "s"));
                }
                match.setStatus("RESULT");
            } else {
                int runsNeeded = Math.max(0, target - nextTotalRuns);
                int ballsLeft = maxBalls != null ? Math.max(0, maxBalls - nextLegalBalls) : 0;
                innings.setResultNote(innings.getBattingTeamCode() + " need " + runsNeeded + " runs in " + ballsLeft + " balls");
            }
        } else if (completed) {
            innings.setResultNote("Innings complete at " + nextTotalRuns + "/" + nextWickets);
        }

        inningsRepository.save(innings);
        matchRepository.save(match);

        String oversDisplay = formatOvers(nextLegalBalls);
        BallDeliveryEntity entity = new BallDeliveryEntity();
        entity.setMatchId(matchId);
        entity.setSequenceNumber(nextSequence);
        entity.setInningsNumber(innings.getInningsNumber());
        entity.setOverNumber(deliveryOver);
        entity.setBallNumber(deliveryBall);
        entity.setOutcome(outcome);
        entity.setRunsScored(req.runsScored());
        entity.setBatRuns(batRuns);
        entity.setExtraType(extraType);
        entity.setExtraRuns(extraRuns);
        entity.setLegalDelivery(isLegalDelivery);
        entity.setWicket(isWicket);
        entity.setStrikerName(striker);
        entity.setNonStrikerName(nonStriker);
        entity.setBowlerName(bowler);
        entity.setTotalScoreRuns(nextTotalRuns);
        entity.setTotalScoreWickets(nextWickets);
        entity.setOversDisplay(oversDisplay);
        entity.setCommentary(req.commentary().trim());
        entity.setDeliveryTimestamp(req.deliveryTimestamp() != null ? req.deliveryTimestamp() : Instant.now());
        entity.setExternalBallKey(externalBallKey);

        BallDeliveryEntity saved = ballDeliveryRepository.saveAndFlush(entity);
        if (isOverComplete) {
            predictionService.scoreCompletedOver(matchId, innings.getInningsNumber(), nextLegalBalls / 6);
        }
        return toDto(saved, nextLegalBalls, innings.isCompleted(), innings.getResultNote());
    }

    public static String formatOvers(int legalBalls) {
        return (legalBalls / 6) + "." + (legalBalls % 6);
    }

    public static String calcRunRate(int runs, int legalBalls) {
        if (legalBalls <= 0) return "0.00";
        return String.format(Locale.US, "%.2f", (runs * 6.0) / legalBalls);
    }

    public static BallDeliveryDto toDto(
            BallDeliveryEntity e,
            int legalBallsAtDelivery,
            boolean inningsCompleted,
            String resultNote
    ) {
        return new BallDeliveryDto(
                e.getMatchId(),
                e.getSequenceNumber(),
                e.getInningsNumber(),
                e.getOverNumber(),
                e.getBallNumber(),
                e.getOverNumber() + "." + e.getBallNumber(),
                e.getOutcome(),
                e.getRunsScored(),
                e.getBatRuns(),
                e.getExtraType(),
                e.getExtraRuns(),
                e.isLegalDelivery(),
                e.isWicket(),
                e.getStrikerName(),
                e.getNonStrikerName(),
                e.getBowlerName(),
                e.getTotalScoreRuns(),
                e.getTotalScoreWickets(),
                e.getOversDisplay(),
                calcRunRate(e.getTotalScoreRuns(), legalBallsAtDelivery),
                inningsCompleted,
                resultNote,
                e.getCommentary(),
                e.getDeliveryTimestamp()
        );
    }
}
