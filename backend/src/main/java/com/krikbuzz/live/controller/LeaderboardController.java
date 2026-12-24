package com.krikbuzz.live.controller;

import com.krikbuzz.live.dto.PredictionDtos.LeaderboardEntryDto;
import com.krikbuzz.live.service.PredictionService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/leaderboard")
public class LeaderboardController {

    private final PredictionService predictionService;

    public LeaderboardController(PredictionService predictionService) {
        this.predictionService = predictionService;
    }

    @GetMapping
    public ResponseEntity<List<LeaderboardEntryDto>> getLeaderboard() {
        return ResponseEntity.ok(predictionService.getLeaderboard());
    }

    @GetMapping("/me")
    public ResponseEntity<LeaderboardEntryDto> getMyLeaderboard(Authentication authentication) {
        return ResponseEntity.ok(predictionService.getMyLeaderboardEntry(authentication.getName()));
    }
}
