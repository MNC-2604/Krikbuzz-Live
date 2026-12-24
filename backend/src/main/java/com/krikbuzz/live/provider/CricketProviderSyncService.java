package com.krikbuzz.live.provider;

import com.krikbuzz.live.dto.MatchDtos.BallDeliveryDto;
import com.krikbuzz.live.dto.MatchDtos.MatchSummaryDto;
import com.krikbuzz.live.dto.MatchDtos.RecordDeliveryRequest;
import com.krikbuzz.live.entity.InningsEntity;
import com.krikbuzz.live.entity.MatchEntity;
import com.krikbuzz.live.entity.ProviderScorecardEntryEntity;
import com.krikbuzz.live.provider.CricketProviderDtos.*;
import com.krikbuzz.live.repository.BallDeliveryRepository;
import com.krikbuzz.live.repository.InningsRepository;
import com.krikbuzz.live.repository.MatchRepository;
import com.krikbuzz.live.repository.ProviderScorecardEntryRepository;
import com.krikbuzz.live.service.AiCommentaryService;
import com.krikbuzz.live.service.BallDeliveryService;
import com.krikbuzz.live.service.MatchService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Service
public class CricketProviderSyncService {

    private static final Logger log = LoggerFactory.getLogger(CricketProviderSyncService.class);

    private final CricketProviderAdapter providerAdapter;
    private final MatchRepository matchRepository;
    private final InningsRepository inningsRepository;
    private final BallDeliveryRepository ballDeliveryRepository;
    private final ProviderScorecardEntryRepository scorecardEntryRepository;
    private final BallDeliveryService ballDeliveryService;
    private final MatchService matchService;
    private final SimpMessagingTemplate messagingTemplate;
    private final AiCommentaryService aiCommentaryService;
    private final long delayedThresholdSeconds;

    private volatile Instant lastSyncAt;
    private volatile Instant lastSuccessAt;
    private volatile String lastError;

    public CricketProviderSyncService(
            CricketProviderAdapter providerAdapter,
            MatchRepository matchRepository,
            InningsRepository inningsRepository,
            BallDeliveryRepository ballDeliveryRepository,
            ProviderScorecardEntryRepository scorecardEntryRepository,
            BallDeliveryService ballDeliveryService,
            MatchService matchService,
            SimpMessagingTemplate messagingTemplate,
            AiCommentaryService aiCommentaryService,
            @Value("${app.cricket-provider.cricapi.delayed-threshold-seconds:180}") long delayedThresholdSeconds
    ) {
        this.providerAdapter = providerAdapter;
        this.matchRepository = matchRepository;
        this.inningsRepository = inningsRepository;
        this.ballDeliveryRepository = ballDeliveryRepository;
        this.scorecardEntryRepository = scorecardEntryRepository;
        this.ballDeliveryService = ballDeliveryService;
        this.matchService = matchService;
        this.messagingTemplate = messagingTemplate;
        this.aiCommentaryService = aiCommentaryService;
        this.delayedThresholdSeconds = Math.max(30, delayedThresholdSeconds);
    }

    public ProviderStatusDto getStatus() {
        ProviderDataState state = computeCurrentState();
        int limit = providerAdapter.dailyHitLimit();
        int used = providerAdapter.hitsUsedToday();
        return new ProviderStatusDto(
                providerAdapter.providerName(),
                providerAdapter.isConfigured(),
                providerAdapter.isEnabled(),
                state.name(),
                limit,
                used,
                Math.max(0, limit - used),
                lastSyncAt,
                lastSuccessAt,
                lastError,
                false // Free plan supports match_bbb only for select matches; scorecard/currentMatches always available
        );
    }

    @Transactional
    public ProviderSyncResultDto syncNow(boolean includeDetails, int maxDetailMatches) {
        Instant now = Instant.now();
        lastSyncAt = now;

        if (!providerAdapter.isConfigured()) {
            lastError = "CRICAPI_API_KEY not configured or CRICAPI_ENABLED is false";
            markProviderMatchesState(ProviderDataState.PROVIDER_UNAVAILABLE, lastError);
            return new ProviderSyncResultDto(
                    ProviderDataState.PROVIDER_UNAVAILABLE.name(),
                    false,
                    0,
                    0,
                    0,
                    0,
                    0,
                    providerAdapter.hitsUsedToday(),
                    lastError,
                    now
            );
        }

        int matchesSynced = 0;
        int scorecardsSynced = 0;
        int deliveriesPersisted = 0;
        int staleSkipped = 0;
        int duplicatesSkipped = 0;

        try {
            List<ExternalMatchDto> externalMatches = providerAdapter.fetchCurrentMatches();
            for (ExternalMatchDto ext : externalMatches) {
                SyncOutcome matchOutcome = upsertMatchAndScores(ext, now);
                if (matchOutcome.updated) {
                    matchesSynced++;
                    String localMatchId = toLocalMatchId(ext.externalId());
                    try {
                        MatchSummaryDto summary = matchService.getMatch(localMatchId);
                        messagingTemplate.convertAndSend("/topic/matches/updates", summary);
                        messagingTemplate.convertAndSend("/topic/matches/" + localMatchId + "/score", summary);
                    } catch (Exception ignored) {}
                } else {
                    staleSkipped++;
                }
            }

            if (includeDetails && maxDetailMatches > 0) {
                int detailCount = 0;
                for (ExternalMatchDto ext : externalMatches) {
                    if (detailCount >= maxDetailMatches) break;
                    String matchId = toLocalMatchId(ext.externalId());
                    boolean isLive = "LIVE".equals(ext.status());
                    boolean needsInitialScorecard = "RESULT".equals(ext.status()) && !scorecardEntryRepository.existsByMatchId(matchId);
                    if (!isLive && !needsInitialScorecard) continue;

                    // match_scorecard costs ~10 hits on CricAPI free plan; guard budget before calling
                    if (providerAdapter.hitsUsedToday() + 10 > providerAdapter.dailyHitLimit()) break;

                    Optional<ExternalScorecardDto> scOpt = providerAdapter.fetchMatchScorecard(ext.externalId());
                    if (scOpt.isPresent()) {
                        persistScorecard(matchId, scOpt.get());
                        scorecardsSynced++;
                    }

                    if (ext.bbbEnabled() && providerAdapter.hitsUsedToday() + 1 <= providerAdapter.dailyHitLimit()) {
                        List<ExternalDeliveryDto> deliveries = providerAdapter.fetchBallByBall(ext.externalId());
                        for (ExternalDeliveryDto d : deliveries) {
                            if (ballDeliveryRepository.existsByMatchIdAndExternalBallKey(matchId, d.externalBallKey())) {
                                duplicatesSkipped++;
                                continue;
                            }
                            try {
                                BallDeliveryDto persisted = ballDeliveryService.recordDelivery(
                                        matchId,
                                        new RecordDeliveryRequest(
                                                d.inningsNumber(),
                                                null,
                                                d.outcome(),
                                                d.runsScored(),
                                                d.batRuns(),
                                                d.extraType(),
                                                d.extraRuns(),
                                                d.wicket(),
                                                d.strikerName(),
                                                d.bowlerName(),
                                                d.commentary(),
                                                d.deliveryTimestamp()
                                        ),
                                        d.externalBallKey()
                                );
                                messagingTemplate.convertAndSend("/topic/matches/" + matchId + "/deliveries", persisted);
                                aiCommentaryService.generateAndBroadcastCommentaryAsync(persisted);
                                deliveriesPersisted++;
                            } catch (Exception ex) {
                                log.debug("Skipped delivery {} for {}: {}", d.externalBallKey(), matchId, ex.getMessage());
                                staleSkipped++;
                            }
                        }
                    }
                    detailCount++;
                }
            }

            lastSuccessAt = now;
            lastError = null;
            return new ProviderSyncResultDto(
                    ProviderDataState.LIVE.name(),
                    true,
                    matchesSynced,
                    scorecardsSynced,
                    deliveriesPersisted,
                    staleSkipped,
                    duplicatesSkipped,
                    providerAdapter.hitsUsedToday(),
                    "Synced " + matchesSynced + " match(es) from CricAPI",
                    now
            );
        } catch (Exception ex) {
            lastError = ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName();
            markProviderMatchesState(ProviderDataState.PROVIDER_UNAVAILABLE, lastError);
            return new ProviderSyncResultDto(
                    ProviderDataState.PROVIDER_UNAVAILABLE.name(),
                    true,
                    matchesSynced,
                    scorecardsSynced,
                    deliveriesPersisted,
                    staleSkipped,
                    duplicatesSkipped,
                    providerAdapter.hitsUsedToday(),
                    lastError,
                    now
            );
        }
    }

    private SyncOutcome upsertMatchAndScores(ExternalMatchDto ext, Instant syncTime) {
        String matchId = toLocalMatchId(ext.externalId());
        MatchEntity match = matchRepository
                .findByExternalProviderAndExternalMatchId(providerAdapter.providerName(), ext.externalId())
                .orElseGet(() -> matchRepository.findById(matchId).orElseGet(MatchEntity::new));

        if (match.getLastSyncedAt() != null && ext.providerUpdatedAt() != null
                && match.getLastSyncedAt().isAfter(ext.providerUpdatedAt())) {
            return new SyncOutcome(false);
        }

        match.setId(matchId);
        match.setExternalProvider(providerAdapter.providerName());
        match.setExternalMatchId(ext.externalId());
        match.setSeries(truncate(ext.series(), 200));
        match.setFormat(truncate(ext.format(), 20));
        match.setCategory("International");
        match.setStatus(ext.status());
        match.setTeamACode(truncate(ext.teamACode(), 120));
        match.setTeamAName(truncate(ext.teamAName(), 120));
        match.setTeamBCode(truncate(ext.teamBCode(), 120));
        match.setTeamBName(truncate(ext.teamBName(), 120));
        match.setVenue(truncate(ext.venue(), 160));
        match.setStartTime(ext.startTime());
        match.setDataState(ProviderDataState.LIVE.name());
        match.setLastSyncedAt(syncTime);
        match.setProviderMessage(truncate(ext.statusText(), 250));
        matchRepository.save(match);

        List<InningsEntity> existingInnings = inningsRepository.findByMatchIdOrderByInningsNumberAsc(matchId);
        int innNum = 1;
        for (ExternalScoreDto score : ext.scores()) {
            int finalInnNum = innNum;
            InningsEntity inn = existingInnings.stream()
                    .filter(i -> i.getInningsNumber() == finalInnNum)
                    .findFirst()
                    .orElseGet(InningsEntity::new);

            int incomingBalls = parseOversToLegalBalls(score.overs());
            if (inn.getId() != null && (inn.getLegalBalls() > incomingBalls || inn.getTotalRuns() > score.runs() || inn.getWickets() > score.wickets())) {
                // Prevent stale regression
                innNum++;
                continue;
            }

            inn.setMatch(match);
            inn.setInningsNumber(innNum);
            inn.setBattingTeamCode(truncate(extractCodeFromInning(score.inningLabel(), innNum == 1 ? ext.teamACode() : ext.teamBCode()), 30));
            inn.setTotalRuns(score.runs());
            inn.setWickets(score.wickets());
            inn.setLegalBalls(incomingBalls);
            inn.setCompleted("RESULT".equals(ext.status()));
            inn.setResultNote(truncate(ext.statusText(), 250));
            inningsRepository.save(inn);
            innNum++;
        }

        return new SyncOutcome(true);
    }

    private void persistScorecard(String matchId, ExternalScorecardDto scorecard) {
        for (ExternalInningsScorecard inn : scorecard.innings()) {
            scorecardEntryRepository.deleteByMatchIdAndInningsNumber(matchId, inn.inningsNumber());
            int order = 0;
            for (ExternalBatterLine b : inn.batters()) {
                ProviderScorecardEntryEntity e = new ProviderScorecardEntryEntity();
                e.setMatchId(matchId);
                e.setInningsNumber(inn.inningsNumber());
                e.setEntryType("BATTER");
                e.setPlayerName(truncate(b.name(), 80));
                e.setRuns(b.runs());
                e.setBalls(b.balls());
                e.setFours(b.fours());
                e.setSixes(b.sixes());
                e.setStrikeRate(truncate(b.strikeRate(), 16));
                e.setDismissal(truncate(b.dismissal(), 120));
                e.setSortOrder(order++);
                scorecardEntryRepository.save(e);
            }
            for (ExternalBowlerLine bw : inn.bowlers()) {
                ProviderScorecardEntryEntity e = new ProviderScorecardEntryEntity();
                e.setMatchId(matchId);
                e.setInningsNumber(inn.inningsNumber());
                e.setEntryType("BOWLER");
                e.setPlayerName(truncate(bw.name(), 80));
                e.setOvers(truncate(bw.overs(), 16));
                e.setRuns(bw.runs());
                e.setWickets(bw.wickets());
                e.setEconomy(truncate(bw.economy(), 16));
                e.setSortOrder(order++);
                scorecardEntryRepository.save(e);
            }
        }
    }

    private void markProviderMatchesState(ProviderDataState state, String message) {
        List<MatchEntity> syncedMatches = matchRepository.findByExternalProvider(providerAdapter.providerName());
        for (MatchEntity m : syncedMatches) {
            m.setDataState(state.name());
            m.setProviderMessage(truncate(message, 250));
            matchRepository.save(m);
        }
    }

    private ProviderDataState computeCurrentState() {
        if (!providerAdapter.isConfigured()) {
            return ProviderDataState.PROVIDER_UNAVAILABLE;
        }
        if (lastError != null && lastSuccessAt == null) {
            return ProviderDataState.PROVIDER_UNAVAILABLE;
        }
        if (lastSuccessAt != null) {
            long ageSeconds = Duration.between(lastSuccessAt, Instant.now()).getSeconds();
            if (ageSeconds > delayedThresholdSeconds) {
                return ProviderDataState.DELAYED;
            }
            return ProviderDataState.LIVE;
        }
        return ProviderDataState.DEMO;
    }

    private static String toLocalMatchId(String externalId) {
        return "cricapi-" + externalId;
    }

    private static int parseOversToLegalBalls(String overs) {
        if (overs == null || overs.isBlank()) return 0;
        String[] parts = overs.trim().split("\\.");
        try {
            int o = Integer.parseInt(parts[0]);
            int b = parts.length > 1 ? Integer.parseInt(parts[1]) : 0;
            return Math.max(0, o * 6 + Math.min(5, Math.max(0, b)));
        } catch (NumberFormatException ex) {
            return 0;
        }
    }

    private static String extractCodeFromInning(String label, String fallback) {
        if (label == null || label.isBlank()) return fallback;
        String clean = label.replaceAll("Inning\\s*\\d*", "").trim();
        if (clean.isEmpty()) return fallback;
        String[] words = clean.split("\\s+");
        if (words.length >= 2) {
            return ("" + words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
        }
        return clean.substring(0, Math.min(3, clean.length())).toUpperCase();
    }

    private static String truncate(String val, int maxLen) {
        if (val == null) return null;
        return val.length() <= maxLen ? val : val.substring(0, maxLen);
    }

    private record SyncOutcome(boolean updated) {}
}
