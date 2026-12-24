package com.krikbuzz.live.controller;

import com.krikbuzz.live.dto.PredictionDtos.PredictionResponseDto;
import com.krikbuzz.live.dto.PredictionDtos.SubmitPredictionRequest;
import com.krikbuzz.live.service.PredictionService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/matches/{matchId}")
public class PredictionController {

    private final PredictionService predictionService;

    public PredictionController(PredictionService predictionService) {
        this.predictionService = predictionService;
    }

    @PostMapping("/predictions")
    public ResponseEntity<PredictionResponseDto> submitPrediction(
            @PathVariable String matchId,
            @Valid @RequestBody SubmitPredictionRequest request,
            Authentication authentication
    ) {
        PredictionResponseDto created = predictionService.submitPrediction(
                authentication.getName(),
                matchId,
                request
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/predictions")
    public ResponseEntity<List<PredictionResponseDto>> getMatchPredictions(@PathVariable String matchId) {
        return ResponseEntity.ok(predictionService.getMatchPredictions(matchId));
    }

    @GetMapping("/my-prediction")
    public ResponseEntity<List<PredictionResponseDto>> getMyPrediction(
            @PathVariable String matchId,
            Authentication authentication
    ) {
        return ResponseEntity.ok(predictionService.getMyPredictions(authentication.getName(), matchId));
    }
}
