package com.krikbuzz.live.controller;

import com.krikbuzz.live.dto.MatchDtos.BallDeliveryDto;
import com.krikbuzz.live.dto.MatchDtos.MatchScorecardDto;
import com.krikbuzz.live.dto.MatchDtos.MatchSummaryDto;
import com.krikbuzz.live.dto.MatchDtos.RecordDeliveryRequest;
import com.krikbuzz.live.service.AiCommentaryService;
import com.krikbuzz.live.service.BallDeliveryService;
import com.krikbuzz.live.service.MatchService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/matches")
public class MatchController {

    private final MatchService matchService;
    private final BallDeliveryService ballDeliveryService;
    private final SimpMessagingTemplate messagingTemplate;
    private final AiCommentaryService aiCommentaryService;

    public MatchController(
            MatchService matchService,
            BallDeliveryService ballDeliveryService,
            SimpMessagingTemplate messagingTemplate,
            AiCommentaryService aiCommentaryService
    ) {
        this.matchService = matchService;
        this.ballDeliveryService = ballDeliveryService;
        this.messagingTemplate = messagingTemplate;
        this.aiCommentaryService = aiCommentaryService;
    }

    @GetMapping
    public ResponseEntity<List<MatchSummaryDto>> listMatches(
            @RequestParam(name = "status", required = false) String status
    ) {
        return ResponseEntity.ok(matchService.listMatches(status));
    }

    @GetMapping("/{matchId}")
    public ResponseEntity<MatchSummaryDto> getMatch(@PathVariable String matchId) {
        return ResponseEntity.ok(matchService.getMatch(matchId));
    }

    @GetMapping("/{matchId}/scorecard")
    public ResponseEntity<MatchScorecardDto> getScorecard(@PathVariable String matchId) {
        return ResponseEntity.ok(matchService.getScorecard(matchId));
    }

    @GetMapping("/{matchId}/balls")
    public ResponseEntity<List<BallDeliveryDto>> getBallsSince(
            @PathVariable String matchId,
            @RequestParam(name = "since", defaultValue = "0") long since
    ) {
        return ResponseEntity.ok(matchService.getBallsSince(matchId, since));
    }

    @PostMapping("/{matchId}/deliveries")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<BallDeliveryDto> recordDelivery(
            @PathVariable String matchId,
            @Valid @RequestBody RecordDeliveryRequest request
    ) {
        // Persist in @Transactional service BEFORE broadcasting over WebSocket
        BallDeliveryDto persisted = ballDeliveryService.recordDelivery(matchId, request);
        messagingTemplate.convertAndSend("/topic/matches/" + matchId + "/deliveries", persisted);
        // Generate & broadcast AI commentary asynchronously so ball broadcast is never delayed
        aiCommentaryService.generateAndBroadcastCommentaryAsync(persisted);
        return ResponseEntity.status(HttpStatus.CREATED).body(persisted);
    }
}
