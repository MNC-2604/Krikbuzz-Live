package com.krikbuzz.live.controller;

import com.krikbuzz.live.dto.ChatDtos.ChatMessageResponseDto;
import com.krikbuzz.live.dto.ChatDtos.SendChatMessageRequest;
import com.krikbuzz.live.service.FanChatService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
public class FanChatController {

    private final FanChatService fanChatService;
    private final SimpMessagingTemplate messagingTemplate;

    public FanChatController(FanChatService fanChatService, SimpMessagingTemplate messagingTemplate) {
        this.fanChatService = fanChatService;
        this.messagingTemplate = messagingTemplate;
    }

    @GetMapping("/matches/{matchId}/chat")
    public ResponseEntity<List<ChatMessageResponseDto>> getMatchChat(@PathVariable String matchId) {
        return ResponseEntity.ok(fanChatService.getMatchChat(matchId));
    }

    @PostMapping("/matches/{matchId}/chat")
    @PreAuthorize("hasRole('FAN')")
    public ResponseEntity<ChatMessageResponseDto> sendMatchChat(
            @PathVariable String matchId,
            @Valid @RequestBody SendChatMessageRequest request,
            Authentication authentication
    ) {
        // Persists and moderates BEFORE broadcasting to WebSocket
        ChatMessageResponseDto saved = fanChatService.sendMessage(authentication.getName(), matchId, request);
        messagingTemplate.convertAndSend("/topic/matches/" + matchId + "/chat", saved);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @GetMapping("/chat/my-messages")
    public ResponseEntity<List<ChatMessageResponseDto>> getMyMessages(Authentication authentication) {
        return ResponseEntity.ok(fanChatService.getMyMessages(authentication.getName()));
    }
}
