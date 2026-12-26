package com.krikbuzz.live.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.UUID;

public final class PredictionDtos {

    private PredictionDtos() {}

    public record SubmitPredictionRequest(
            @JsonAlias("innings")
            @NotNull(message = "Innings number is required")
            @Min(1)
            Integer inningsNumber,

            @JsonAlias("over")
            @NotNull(message = "Over number is required")
            @Min(1)
            Integer overNumber,

            @NotBlank(message = "Prediction bucket is required (0-5, 6-10, 11+)")
            String bucket
    ) {}

    public record PredictionResponseDto(
            UUID id,
            String matchId,
            int inningsNumber,
            int overNumber,
            String bucket,
            boolean scored,
            Integer actualRuns,
            int pointsAwarded,
            Instant createdAt
    ) {}

    public record LeaderboardEntryDto(
            int rank,
            UUID userId,
            String username,
            int points,
            int correctPredictions,
            int totalPredictions
    ) {}
}
