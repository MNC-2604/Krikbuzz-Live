package com.krikbuzz.live.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public final class ChatDtos {

    private ChatDtos() {}

    public record SendChatMessageRequest(
            @NotBlank(message = "Message cannot be blank")
            @Size(min = 1, max = 500, message = "Message must be between 1 and 500 characters")
            String message
    ) {}

    public record ChatMessageResponseDto(
            UUID id,
            String matchId,
            String username,
            String message,
            Instant timestamp,
            String moderationSource
    ) {}
}
