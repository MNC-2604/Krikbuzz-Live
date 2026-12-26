package com.krikbuzz.live.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class HealthController {

    private final JdbcTemplate jdbcTemplate;

    @Value("${spring.profiles.active:dev}")
    private String activeProfile;

    @Value("${spring.datasource.url:}")
    private String datasourceUrl;

    public HealthController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> health() {
        boolean dbConfigured = datasourceUrl != null && !datasourceUrl.isBlank();
        boolean dbConnected = false;
        if (dbConfigured) {
            try {
                Integer one = jdbcTemplate.queryForObject("SELECT 1", Integer.class);
                dbConnected = Integer.valueOf(1).equals(one);
            } catch (Exception ignored) {
                dbConnected = false;
            }
        }
        return ResponseEntity.ok(Map.of(
                "status", "ok",
                "service", "krikbuzz-live-backend",
                "profile", activeProfile,
                "timestamp", Instant.now().toString(),
                "websocketEndpoint", "/ws-cricket",
                "databaseConfigured", dbConfigured && dbConnected,
                "databaseConnected", dbConnected
        ));
    }
}
