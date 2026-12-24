package com.krikbuzz.live.provider;

import java.time.Instant;
import java.util.List;

public final class CricketProviderDtos {

    private CricketProviderDtos() {}

    public record ProviderStatusDto(
            String providerName,
            boolean configured,
            boolean enabled,
            String state,
            int freePlanDailyLimit,
            int hitsUsedToday,
            int remainingHitsToday,
            Instant lastSyncAt,
            Instant lastSuccessAt,
            String lastError,
            boolean ballByBallAvailableOnPlan
    ) {}

    public record ProviderSyncResultDto(
            String state,
            boolean providerConfigured,
            int matchesSynced,
            int scorecardsSynced,
            int deliveriesPersisted,
            int staleSkipped,
            int duplicatesSkipped,
            int hitsUsedToday,
            String message,
            Instant syncedAt
    ) {}

    public record ExternalScoreDto(
            String inningLabel,
            int runs,
            int wickets,
            String overs
    ) {}

    public record ExternalMatchDto(
            String externalId,
            String name,
            String series,
            String format,
            String status,
            String statusText,
            String teamACode,
            String teamAName,
            String teamBCode,
            String teamBName,
            String venue,
            Instant startTime,
            boolean matchStarted,
            boolean matchEnded,
            boolean bbbEnabled,
            List<ExternalScoreDto> scores,
            Instant providerUpdatedAt
    ) {}

    public record ExternalBatterLine(
            String name,
            int runs,
            int balls,
            int fours,
            int sixes,
            String strikeRate,
            String dismissal
    ) {}

    public record ExternalBowlerLine(
            String name,
            String overs,
            int runs,
            int wickets,
            String economy
    ) {}

    public record ExternalInningsScorecard(
            int inningsNumber,
            String battingTeamCode,
            int totalRuns,
            int wickets,
            String overs,
            int extrasWide,
            int extrasNoBall,
            int extrasBye,
            int extrasLegBye,
            List<ExternalBatterLine> batters,
            List<ExternalBowlerLine> bowlers
    ) {}

    public record ExternalScorecardDto(
            String externalMatchId,
            List<ExternalInningsScorecard> innings
    ) {}

    public record ExternalDeliveryDto(
            String externalBallKey,
            int inningsNumber,
            int overNumber,
            int ballNumber,
            String outcome,
            int runsScored,
            int batRuns,
            String extraType,
            int extraRuns,
            boolean wicket,
            String strikerName,
            String nonStrikerName,
            String bowlerName,
            String commentary,
            Instant deliveryTimestamp
    ) {}

    public record ExternalPlayerSummaryDto(
            String externalId,
            String name,
            String country
    ) {}

    public record ExternalPlayerFormatStatDto(
            String format,
            String statGroup,
            Integer matches,
            Integer innings,
            Integer runs,
            String average,
            String strikeRate,
            String highestScore,
            Integer fifties,
            Integer hundreds,
            Integer fours,
            Integer sixes,
            String overs,
            Integer wickets,
            String economy,
            String bowlingStrikeRate,
            String bestFigures,
            Integer fourWickets,
            Integer fiveWickets,
            Integer catches,
            Integer stumpings,
            Integer runOuts
    ) {}

    public record ExternalPlayerInfoDto(
            String externalId,
            String name,
            String country,
            String role,
            String battingStyle,
            String bowlingStyle,
            String dateOfBirth,
            String placeOfBirth,
            String playerImg,
            List<ExternalPlayerFormatStatDto> formatStats
    ) {}

    public record ExternalCountryDto(
            String id,
            String name,
            String flagUrl
    ) {}
}
