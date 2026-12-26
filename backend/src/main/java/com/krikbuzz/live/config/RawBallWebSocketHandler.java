package com.krikbuzz.live.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.live.dto.MatchDtos.BallDeliveryDto;
import com.krikbuzz.live.service.MatchService;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Raw JSON WebSocket endpoint at /ws?matchId=demo&since=seq.
 * Replays missed deliveries in ascending sequence order on connect, then pushes
 * live deliveries with type="ball" and strictly increasing integer seq.
 */
@Component
public class RawBallWebSocketHandler extends TextWebSocketHandler {

    private final MatchService matchService;
    private final ObjectMapper objectMapper;
    private final Map<String, Set<WebSocketSession>> matchSessions = new ConcurrentHashMap<>();
    private final Map<String, AtomicLong> sessionLastSeq = new ConcurrentHashMap<>();

    public RawBallWebSocketHandler(MatchService matchService, ObjectMapper objectMapper) {
        this.matchService = matchService;
        this.objectMapper = objectMapper;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        Map<String, String> params = parseQueryParams(session.getUri());
        String matchId = params.getOrDefault("matchId", "demo");
        long since = parseLong(params.get("since"), 0L);

        session.getAttributes().put("matchId", matchId);
        AtomicLong lastSeq = new AtomicLong(since);
        sessionLastSeq.put(session.getId(), lastSeq);
        matchSessions.computeIfAbsent(matchId, k -> ConcurrentHashMap.newKeySet()).add(session);

        try {
            List<BallDeliveryDto> missed = matchService.getBallsSince(matchId, since);
            for (BallDeliveryDto dto : missed) {
                sendBallToSession(session, dto, lastSeq);
            }
        } catch (Exception ignored) {
            // If match does not exist yet, keep session open for future broadcasts
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        Object matchIdObj = session.getAttributes().get("matchId");
        if (matchIdObj instanceof String matchId) {
            Set<WebSocketSession> sessions = matchSessions.get(matchId);
            if (sessions != null) {
                sessions.remove(session);
            }
        }
        sessionLastSeq.remove(session.getId());
    }

    public void broadcastDelivery(BallDeliveryDto dto) {
        Set<WebSocketSession> sessions = matchSessions.get(dto.matchId());
        if (sessions == null || sessions.isEmpty()) {
            return;
        }
        String payload;
        try {
            payload = objectMapper.writeValueAsString(toBallPayload(dto));
        } catch (Exception e) {
            return;
        }
        TextMessage msg = new TextMessage(payload);
        for (WebSocketSession session : sessions) {
            if (!session.isOpen()) {
                sessions.remove(session);
                sessionLastSeq.remove(session.getId());
                continue;
            }
            AtomicLong lastSeq = sessionLastSeq.get(session.getId());
            if (lastSeq != null && dto.sequenceNumber() <= lastSeq.get()) {
                continue;
            }
            try {
                synchronized (session) {
                    if (session.isOpen()) {
                        session.sendMessage(msg);
                        if (lastSeq != null) {
                            lastSeq.accumulateAndGet(dto.sequenceNumber(), Math::max);
                        }
                    }
                }
            } catch (Exception e) {
                sessions.remove(session);
                sessionLastSeq.remove(session.getId());
            }
        }
    }

    private void sendBallToSession(WebSocketSession session, BallDeliveryDto dto, AtomicLong lastSeq) throws Exception {
        if (dto.sequenceNumber() <= lastSeq.get()) {
            return;
        }
        String payload = objectMapper.writeValueAsString(toBallPayload(dto));
        synchronized (session) {
            if (session.isOpen()) {
                session.sendMessage(new TextMessage(payload));
                lastSeq.accumulateAndGet(dto.sequenceNumber(), Math::max);
            }
        }
    }

    private Map<String, Object> toBallPayload(BallDeliveryDto dto) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("type", "ball");
        m.put("seq", dto.sequenceNumber());
        m.put("sequenceNumber", dto.sequenceNumber());
        m.put("matchId", dto.matchId());
        m.put("innings", dto.inningsNumber());
        m.put("over", dto.overNumber());
        m.put("ball", dto.ballNumber());
        m.put("overBall", dto.overBall());
        m.put("outcome", dto.outcome());
        m.put("runs", dto.runsScored());
        m.put("wicket", dto.wicket());
        m.put("totalRuns", dto.totalScoreRuns());
        m.put("totalWickets", dto.totalScoreWickets());
        m.put("overs", dto.oversDisplay());
        m.put("runRate", dto.runRate());
        m.put("commentary", dto.commentary());
        m.put("timestamp", dto.deliveryTimestamp() != null ? dto.deliveryTimestamp().toString() : null);
        return m;
    }

    private static Map<String, String> parseQueryParams(URI uri) {
        Map<String, String> map = new LinkedHashMap<>();
        if (uri == null || uri.getRawQuery() == null) {
            return map;
        }
        for (String pair : uri.getRawQuery().split("&")) {
            int idx = pair.indexOf('=');
            if (idx > 0) {
                String k = URLDecoder.decode(pair.substring(0, idx), StandardCharsets.UTF_8);
                String v = URLDecoder.decode(pair.substring(idx + 1), StandardCharsets.UTF_8);
                map.put(k, v);
            }
        }
        return map;
    }

    private static long parseLong(String raw, long fallback) {
        if (raw == null || raw.isBlank()) return fallback;
        try {
            return Long.parseLong(raw.trim());
        } catch (NumberFormatException e) {
            return fallback;
        }
    }
}
