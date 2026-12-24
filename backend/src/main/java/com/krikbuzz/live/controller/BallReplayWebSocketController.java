package com.krikbuzz.live.controller;

import com.krikbuzz.live.dto.MatchDtos.BallDeliveryDto;
import com.krikbuzz.live.service.MatchService;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.util.List;

@Controller
public class BallReplayWebSocketController {

    private final MatchService matchService;
    private final SimpMessagingTemplate messagingTemplate;

    public BallReplayWebSocketController(
            MatchService matchService,
            SimpMessagingTemplate messagingTemplate
    ) {
        this.matchService = matchService;
        this.messagingTemplate = messagingTemplate;
    }

    public record ReplayRequest(long sinceSequence) {}

    @MessageMapping("/matches/{matchId}/replay")
    public void replayMissedDeliveries(
            @DestinationVariable String matchId,
            @Payload(required = false) ReplayRequest request
    ) {
        long since = request != null ? request.sinceSequence() : 0L;
        List<BallDeliveryDto> missed = matchService.getBallsSince(matchId, since);
        messagingTemplate.convertAndSend("/topic/matches/" + matchId + "/replay", missed);
    }
}
