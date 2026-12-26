package com.krikbuzz.live.service;

import com.krikbuzz.live.dto.PredictionDtos.LeaderboardEntryDto;
import com.krikbuzz.live.dto.PredictionDtos.PredictionResponseDto;
import com.krikbuzz.live.dto.PredictionDtos.SubmitPredictionRequest;
import com.krikbuzz.live.entity.BallDeliveryEntity;
import com.krikbuzz.live.entity.InningsEntity;
import com.krikbuzz.live.entity.PredictionEntity;
import com.krikbuzz.live.entity.UserEntity;
import com.krikbuzz.live.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@Service
public class PredictionService {

    private static final List<String> VALID_BUCKETS = List.of("0-5", "6-10", "11+");

    private final PredictionRepository predictionRepository;
    private final UserRepository userRepository;
    private final MatchRepository matchRepository;
    private final InningsRepository inningsRepository;
    private final BallDeliveryRepository ballDeliveryRepository;

    public PredictionService(
            PredictionRepository predictionRepository,
            UserRepository userRepository,
            MatchRepository matchRepository,
            InningsRepository inningsRepository,
            BallDeliveryRepository ballDeliveryRepository
    ) {
        this.predictionRepository = predictionRepository;
        this.userRepository = userRepository;
        this.matchRepository = matchRepository;
        this.inningsRepository = inningsRepository;
        this.ballDeliveryRepository = ballDeliveryRepository;
    }

    @Transactional
    public PredictionResponseDto submitPrediction(String userEmail, String matchId, SubmitPredictionRequest req) {
        String bucket = normalizeBucket(req.bucket());
        UserEntity user = userRepository.findByEmail(userEmail.trim().toLowerCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));

        if (!matchRepository.existsById(matchId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        }

        InningsEntity innings = inningsRepository.findByMatchIdOrderByInningsNumberAsc(matchId).stream()
                .filter(i -> i.getInningsNumber() == req.inningsNumber())
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Innings not found"));

        if (innings.isCompleted()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Innings is already completed");
        }

        // Derive current over from persisted legal deliveries (for "demo" loop resets, use current innings legalBalls)
        int persistedLegalBalls = (int) ballDeliveryRepository.findByMatchIdOrderBySequenceNumberAsc(matchId).stream()
                .filter(d -> d.getInningsNumber() == req.inningsNumber() && d.isLegalDelivery())
                .count();
        int legalBalls = DemoMatchSimulatorService.DEMO_MATCH_ID.equals(matchId)
                ? innings.getLegalBalls()
                : Math.max(persistedLegalBalls, innings.getLegalBalls());

        int minimumAllowedOver = (legalBalls / 6) + (legalBalls % 6 == 0 ? 1 : 2);
        if (req.overNumber() < minimumAllowedOver) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Over " + req.overNumber() + " has already started or completed"
            );
        }

        if (innings.getMaxOvers() != null && req.overNumber() > innings.getMaxOvers()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Over exceeds match maximum overs");
        }

        if (predictionRepository.existsByUserIdAndMatchIdAndInningsNumberAndOverNumber(
                user.getId(), matchId, req.inningsNumber(), req.overNumber())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You already submitted a prediction for this over");
        }

        PredictionEntity entity = new PredictionEntity();
        entity.setUserId(user.getId());
        entity.setMatchId(matchId);
        entity.setInningsNumber(req.inningsNumber());
        entity.setOverNumber(req.overNumber());
        entity.setPredictedBucket(bucket);
        entity.setPointsAwarded(0);
        entity.setScored(false);

        return toDto(predictionRepository.saveAndFlush(entity));
    }

    @Transactional(readOnly = true)
    public List<PredictionResponseDto> getMatchPredictions(String matchId) {
        if (!matchRepository.existsById(matchId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        }
        return predictionRepository
                .findByMatchIdOrderByInningsNumberAscOverNumberAscCreatedAtAsc(matchId)
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PredictionResponseDto> getMyPredictions(String userEmail, String matchId) {
        UserEntity user = userRepository.findByEmail(userEmail.trim().toLowerCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
        if (!matchRepository.existsById(matchId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        }
        return predictionRepository
                .findByMatchIdAndUserIdOrderByInningsNumberAscOverNumberAsc(matchId, user.getId())
                .stream()
                .map(this::toDto)
                .toList();
    }

    /**
     * Scores all unscored predictions for a completed 1-indexed over.
     * Idempotent: only processes predictions where scored = false.
     */
    @Transactional
    public void scoreCompletedOver(String matchId, int inningsNumber, int completedOverOneBased) {
        if (completedOverOneBased < 1) return;

        List<BallDeliveryEntity> deliveries = ballDeliveryRepository.findByMatchIdOrderBySequenceNumberAsc(matchId).stream()
                .filter(d -> d.getInningsNumber() == inningsNumber)
                .toList();

        int zeroBasedOver = completedOverOneBased - 1;
        long legalInThatOver = deliveries.stream()
                .filter(d -> d.getOverNumber() == zeroBasedOver && d.isLegalDelivery())
                .count();

        // Only score after the over is actually complete (6 legal deliveries in that over)
        if (legalInThatOver < 6) {
            return;
        }

        int actualOverRuns = deliveries.stream()
                .filter(d -> d.getOverNumber() == zeroBasedOver)
                .mapToInt(BallDeliveryEntity::getRunsScored)
                .sum();

        int actualBucketIdx = bucketIndexForRuns(actualOverRuns);

        List<PredictionEntity> unscored = predictionRepository
                .findByMatchIdAndInningsNumberAndOverNumberAndScoredFalse(matchId, inningsNumber, completedOverOneBased);

        for (PredictionEntity pred : unscored) {
            int predIdx = VALID_BUCKETS.indexOf(pred.getPredictedBucket());
            int diff = Math.abs(predIdx - actualBucketIdx);
            int pts = diff == 0 ? 10 : diff == 1 ? 3 : 0;

            pred.setActualRuns(actualOverRuns);
            pred.setPointsAwarded(pts);
            pred.setScored(true);
        }

        if (!unscored.isEmpty()) {
            predictionRepository.saveAll(unscored);
        }
    }

    @Transactional(readOnly = true)
    public List<LeaderboardEntryDto> getLeaderboard() {
        List<PredictionEntity> allPredictions = predictionRepository.findAll();
        Map<UUID, UserEntity> usersById = new HashMap<>();
        for (UserEntity u : userRepository.findAll()) {
            usersById.put(u.getId(), u);
        }

        Map<UUID, int[]> statsByUser = new HashMap<>();
        for (PredictionEntity p : allPredictions) {
            int[] acc = statsByUser.computeIfAbsent(p.getUserId(), k -> new int[3]);
            acc[0] += p.getPointsAwarded();
            if (p.isScored() && p.getPointsAwarded() == 10) {
                acc[1] += 1;
            }
            acc[2] += 1;
        }

        record RawEntry(UUID userId, String username, int points, int correct, int total) {}

        List<RawEntry> sorted = statsByUser.entrySet().stream()
                .map(e -> {
                    UserEntity u = usersById.get(e.getKey());
                    String username = u != null ? u.getUsername() : "unknown";
                    int[] s = e.getValue();
                    return new RawEntry(e.getKey(), username, s[0], s[1], s[2]);
                })
                .sorted(Comparator
                        .comparingInt(RawEntry::points).reversed()
                        .thenComparing(Comparator.comparingInt(RawEntry::correct).reversed())
                        .thenComparing(RawEntry::username, String.CASE_INSENSITIVE_ORDER)
                        .thenComparing(RawEntry::userId))
                .toList();

        List<LeaderboardEntryDto> result = new ArrayList<>();
        for (int i = 0; i < sorted.size(); i++) {
            RawEntry r = sorted.get(i);
            result.add(new LeaderboardEntryDto(i + 1, r.userId(), r.username(), r.points(), r.correct(), r.total()));
        }
        return result;
    }

    @Transactional(readOnly = true)
    public LeaderboardEntryDto getMyLeaderboardEntry(String userEmail) {
        UserEntity user = userRepository.findByEmail(userEmail.trim().toLowerCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));

        return getLeaderboard().stream()
                .filter(e -> e.userId().equals(user.getId()))
                .findFirst()
                .orElse(new LeaderboardEntryDto(0, user.getId(), user.getUsername(), 0, 0, 0));
    }

    private String normalizeBucket(String raw) {
        String trimmed = raw.trim();
        if (!VALID_BUCKETS.contains(trimmed)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bucket must be one of: 0-5, 6-10, 11+");
        }
        return trimmed;
    }

    private int bucketIndexForRuns(int runs) {
        if (runs <= 5) return 0;
        if (runs <= 10) return 1;
        return 2;
    }

    private PredictionResponseDto toDto(PredictionEntity p) {
        return new PredictionResponseDto(
                p.getId(),
                p.getMatchId(),
                p.getInningsNumber(),
                p.getOverNumber(),
                p.getPredictedBucket(),
                p.isScored(),
                p.getActualRuns(),
                p.getPointsAwarded(),
                p.getCreatedAt()
        );
    }
}
