package com.krikbuzz.live.service;

import com.krikbuzz.live.dto.ChatDtos.ChatMessageResponseDto;
import com.krikbuzz.live.dto.ChatDtos.SendChatMessageRequest;
import com.krikbuzz.live.entity.ChatMessageEntity;
import com.krikbuzz.live.entity.UserEntity;
import com.krikbuzz.live.repository.ChatMessageRepository;
import com.krikbuzz.live.repository.MatchRepository;
import com.krikbuzz.live.repository.UserRepository;
import com.krikbuzz.live.service.ChatModerationService.ModerationDecision;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class FanChatService {

    private final ChatMessageRepository chatMessageRepository;
    private final MatchRepository matchRepository;
    private final UserRepository userRepository;
    private final ChatModerationService moderationService;
    private final ChatRateLimiter rateLimiter;

    public FanChatService(
            ChatMessageRepository chatMessageRepository,
            MatchRepository matchRepository,
            UserRepository userRepository,
            ChatModerationService moderationService,
            ChatRateLimiter rateLimiter
    ) {
        this.chatMessageRepository = chatMessageRepository;
        this.matchRepository = matchRepository;
        this.userRepository = userRepository;
        this.moderationService = moderationService;
        this.rateLimiter = rateLimiter;
    }

    @Transactional(readOnly = true)
    public List<ChatMessageResponseDto> getMatchChat(String matchId) {
        if (!matchRepository.existsById(matchId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        }
        return chatMessageRepository.findByMatchIdOrderByCreatedAtAsc(matchId)
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ChatMessageResponseDto> getMyMessages(String userEmail) {
        UserEntity user = userRepository.findByEmail(userEmail.trim().toLowerCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
        return chatMessageRepository.findByUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public ChatMessageResponseDto sendMessage(String userEmail, String matchId, SendChatMessageRequest req) {
        if (!matchRepository.existsById(matchId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        }

        UserEntity user = userRepository.findByEmail(userEmail.trim().toLowerCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));

        if (!"FAN".equalsIgnoreCase(user.getRole())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only authenticated FAN users can send chat messages");
        }

        String sanitized = sanitize(req.message());
        if (sanitized.isBlank() || sanitized.length() > 500) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid message length");
        }

        // Enforce 5 messages / 10 seconds rate limit server-side before moderation/persistence
        rateLimiter.checkAndRecord(user.getId().toString());

        // Moderate message: reject blocked messages with 422; never persist or broadcast
        ModerationDecision decision = moderationService.moderate(sanitized);
        if (!decision.allowed()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, decision.reason());
        }

        ChatMessageEntity entity = new ChatMessageEntity();
        entity.setMatchId(matchId);
        entity.setUserId(user.getId());
        entity.setUsername(user.getUsername());
        entity.setMessage(sanitized);
        entity.setModerationSource(decision.source());

        ChatMessageEntity saved = chatMessageRepository.saveAndFlush(entity);
        return toDto(saved);
    }

    private String sanitize(String raw) {
        if (raw == null) return "";
        return raw
                .replaceAll("[\\p{Cntrl}&&[^\r\n\t]]", "")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .trim();
    }

    private ChatMessageResponseDto toDto(ChatMessageEntity e) {
        return new ChatMessageResponseDto(
                e.getId(),
                e.getMatchId(),
                e.getUsername(),
                e.getMessage(),
                e.getCreatedAt(),
                e.getModerationSource()
        );
    }
}
