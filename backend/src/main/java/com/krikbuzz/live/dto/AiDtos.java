package com.krikbuzz.live.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AiDtos {

    private AiDtos() {}

    public record AiCommentaryDto(
            UUID id,
            String matchId,
            long sequenceNumber,
            String overBall,
            String commentary,
            boolean aiGenerated,
            String source,
            Instant createdAt
    ) {}

    public record AskMatchRequest(
            @NotBlank(message = "Question is required")
            @Size(min = 2, max = 400, message = "Question must be between 2 and 400 characters")
            String question
    ) {}

    public record AskMatchResponse(
            String matchId,
            String question,
            String answer,
            boolean aiGenerated,
            String source,
            boolean informationAvailable,
            List<String> contextUsed
    ) {}
}
