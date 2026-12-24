package com.krikbuzz.live.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class ChatRateLimiter {

    public static final int MAX_MESSAGES_PER_WINDOW = 5;
    public static final Duration WINDOW = Duration.ofSeconds(10);

    private final Map<String, Deque<Instant>> userWindows = new ConcurrentHashMap<>();

    public void checkAndRecord(String userKey) {
        checkAndRecord(userKey, Instant.now());
    }

    public void checkAndRecord(String userKey, Instant now) {
        Deque<Instant> timestamps = userWindows.computeIfAbsent(userKey, k -> new ArrayDeque<>());
        synchronized (timestamps) {
            Instant cutoff = now.minus(WINDOW);
            while (!timestamps.isEmpty() && timestamps.peekFirst().isBefore(cutoff)) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= MAX_MESSAGES_PER_WINDOW) {
                throw new ResponseStatusException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "Rate limit exceeded: maximum 5 messages per 10 seconds"
                );
            }
            timestamps.addLast(now);
        }
    }

    public void resetAll() {
        userWindows.clear();
    }
}
