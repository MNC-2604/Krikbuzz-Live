package com.krikbuzz.live.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.List;

public final class MatchDtos {

    private MatchDtos() {}

    public record MatchSummaryDto(
            String id,
            String series,
            String format,
            String category,
            String status,
            String teamACode,
            String teamAName,
            String teamBCode,
            String teamBName,
            String venue,
            Instant startTime,
            List<InningsSummaryDto> innings,
            String dataState,
            Instant lastSyncedAt,
            String providerMessage
    ) {}

    public record InningsSummaryDto(
            int inningsNumber,
            String battingTeamCode,
            int totalRuns,
            int wickets,
            String overs,
            String runRate,
            Integer targetRuns,
            boolean completed,
            String resultNote
    ) {}

    public record BatterScorecardLine(
            String name,
            int runs,
            int balls,
            int fours,
            int sixes,
            String strikeRate
    ) {}

    public record BowlerScorecardLine(
            String name,
            String overs,
            int runs,
            int wickets,
            String economy
    ) {}

    public record ExtrasBreakdownDto(
            int wide,
            int noBall,
            int bye,
            int legBye,
            int total
    ) {}

    public record InningsScorecardDto(
            int inningsNumber,
            String battingTeamCode,
            int totalRuns,
            int wickets,
            String overs,
            String runRate,
            Integer targetRuns,
            boolean completed,
            String resultNote,
            ExtrasBreakdownDto extras,
            List<BatterScorecardLine> batters,
            List<BowlerScorecardLine> bowlers
    ) {}

    public record MatchScorecardDto(
            String matchId,
            String series,
            String status,
            List<InningsScorecardDto> innings
    ) {}

    public record RecordDeliveryRequest(
            @NotNull(message = "Innings number is required")
            @Min(1)
            Integer inningsNumber,

            Long sequenceNumber,

            @NotBlank(message = "Outcome is required")
            String outcome,

            @Min(0)
            int runsScored,

            Integer batRuns,

            String extraType,

            Integer extraRuns,

            boolean wicket,

            String nextBatterName,

            String nextBowlerName,

            @NotBlank(message = "Commentary is required")
            String commentary,

            Instant deliveryTimestamp
    ) {}

    public record BallDeliveryDto(
            String matchId,
            long sequenceNumber,
            int inningsNumber,
            int overNumber,
            int ballNumber,
            String overBall,
            String outcome,
            int runsScored,
            int batRuns,
            String extraType,
            int extraRuns,
            boolean legalDelivery,
            boolean wicket,
            String strikerName,
            String nonStrikerName,
            String bowlerName,
            int totalScoreRuns,
            int totalScoreWickets,
            String oversDisplay,
            String runRate,
            boolean inningsCompleted,
            String resultNote,
            String commentary,
            Instant deliveryTimestamp
    ) {}
}
