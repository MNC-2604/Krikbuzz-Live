package com.krikbuzz.live.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class RawWebSocketConfig implements WebSocketConfigurer {

    private final RawBallWebSocketHandler rawBallWebSocketHandler;

    public RawWebSocketConfig(RawBallWebSocketHandler rawBallWebSocketHandler) {
        this.rawBallWebSocketHandler = rawBallWebSocketHandler;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(rawBallWebSocketHandler, "/ws")
                .setAllowedOriginPatterns("*");
    }
}
