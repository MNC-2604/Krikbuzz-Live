package com.krikbuzz.live.controller;

import com.krikbuzz.live.dto.AiDtos.AiCommentaryDto;
import com.krikbuzz.live.dto.AiDtos.AskMatchRequest;
import com.krikbuzz.live.dto.AiDtos.AskMatchResponse;
import com.krikbuzz.live.service.AiCommentaryService;
import com.krikbuzz.live.service.AskMatchService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/matches/{matchId}")
public class AiController {

    private final AiCommentaryService aiCommentaryService;
    private final AskMatchService askMatchService;

    public AiController(AiCommentaryService aiCommentaryService, AskMatchService askMatchService) {
        this.aiCommentaryService = aiCommentaryService;
        this.askMatchService = askMatchService;
    }

    @GetMapping("/commentary")
    public ResponseEntity<List<AiCommentaryDto>> getMatchCommentary(@PathVariable String matchId) {
        return ResponseEntity.ok(aiCommentaryService.getMatchCommentary(matchId));
    }

    @PostMapping("/ask")
    public ResponseEntity<AskMatchResponse> askMatch(
            @PathVariable String matchId,
            @Valid @RequestBody AskMatchRequest request,
            Authentication authentication
    ) {
        return ResponseEntity.ok(askMatchService.askMatch(authentication.getName(), matchId, request));
    }
}
