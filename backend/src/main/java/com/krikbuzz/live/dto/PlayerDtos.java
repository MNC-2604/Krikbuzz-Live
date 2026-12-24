package com.krikbuzz.live.dto;

import java.time.Instant;
import java.util.List;

public final class PlayerDtos {

    private PlayerDtos() {}

    public record PlayerSummaryDto(
            String id,
            String name,
            String country,
            String currentTeam,
            String role,
            String battingStyle,
            String bowlingStyle,
            String playerImg,
            String dataState,
            List<String> availableFormats,
            Integer totalMatches,
            Integer totalRuns,
            Integer totalWickets,
            Instant lastSyncedAt
    ) {}

    public record FormatStatDto(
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

    public record PlayerMatchAppearanceDto(
            String matchId,
            String opponent,
            String date,
            String tournament,
            String format,
            String result,
            int inningsNumber,
            String entryType,
            String performance
    ) {}

    public record PlayerTeamStintDto(
            String team,
            String firstMatchDate,
            String lastMatchDate,
            int matchesPlayed
    ) {}

    public record PlayerDataAvailabilityDto(
            boolean bioVerified,
            boolean formatStatsAvailable,
            int syncedMatchAppearances,
            boolean debutsAvailable,
            boolean teamsTimelineAvailable,
            boolean awardsAvailable,
            boolean headToHeadAvailable,
            String note
    ) {}

    public record PlayerProfileDetailDto(
            String id,
            String name,
            String fullName,
            String country,
            String nationality,
            String currentTeam,
            String role,
            String battingStyle,
            String bowlingStyle,
            String dateOfBirth,
            Integer age,
            String placeOfBirth,
            String height,
            String playerImg,
            String intlDebut,
            String domesticDebut,
            String testDebutDate,
            String odiDebutDate,
            String t20iDebutDate,
            List<String> awards,
            String biographySource,
            String dataState,
            String dataSource,
            Instant lastSyncedAt,
            List<FormatStatDto> formatStats,
            List<PlayerMatchAppearanceDto> matchHistory,
            List<PlayerTeamStintDto> teamsRepresented,
            int playerOfMatchAwards,
            PlayerDataAvailabilityDto availability
    ) {}

    public record CountryCacheDto(
            String id,
            String name,
            String flagUrl,
            Instant lastSyncedAt
    ) {}

    public record CountryCountDto(
            String country,
            long playerCount
    ) {}

    public record InternationalPlayerItemDto(
            String id,
            String name,
            String fullName,
            String country,
            String gender,
            String activeStatus,
            String role,
            String battingStyle,
            String bowlingStyle,
            String playerImg,
            String dataState,
            String biographySource,
            List<String> availableFormats,
            int totalMatches,
            int totalRuns,
            int totalWickets,
            String lastIntlMatchDate
    ) {}

    public record InternationalCoverageDto(
            long totalInternationalPlayers,
            long totalCountries,
            long menCount,
            long womenCount,
            long recentlyActiveCount,
            long historicalCount,
            long exhibitionOnlyCount,
            long testCount,
            long odiCount,
            long t20iCount,
            long bioVerifiedCount,
            long withPhotosCount,
            long withStatsCount
    ) {}

    public record InternationalPlayerPageDto(
            List<InternationalPlayerItemDto> items,
            long totalCount,
            int page,
            int size,
            int totalPages,
            List<CountryCountDto> countries,
            InternationalCoverageDto coverage,
            String sourceAttribution
    ) {}
}
