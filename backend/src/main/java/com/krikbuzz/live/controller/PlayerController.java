package com.krikbuzz.live.controller;

import com.krikbuzz.live.dto.PlayerDtos.CountryCacheDto;
import com.krikbuzz.live.dto.PlayerDtos.InternationalPlayerPageDto;
import com.krikbuzz.live.dto.PlayerDtos.PlayerProfileDetailDto;
import com.krikbuzz.live.dto.PlayerDtos.PlayerSummaryDto;
import com.krikbuzz.live.service.AiPlayerIntelligenceService;
import com.krikbuzz.live.service.AiPlayerIntelligenceService.PlayerAiIntelligenceResponse;
import com.krikbuzz.live.service.CricsheetIngestionService;
import com.krikbuzz.live.service.CricsheetIngestionService.CricsheetImportResult;
import com.krikbuzz.live.service.GlobalPlayerSyncService;
import com.krikbuzz.live.service.GlobalPlayerSyncService.GlobalSyncResult;
import com.krikbuzz.live.service.PlayerService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

@RestController
@RequestMapping("/api")
public class PlayerController {

    private final PlayerService playerService;
    private final CricsheetIngestionService cricsheetIngestionService;
    private final AiPlayerIntelligenceService aiPlayerIntelligenceService;
    private final GlobalPlayerSyncService globalPlayerSyncService;
    private final String configuredSyncSecret;

    public PlayerController(
            PlayerService playerService,
            CricsheetIngestionService cricsheetIngestionService,
            AiPlayerIntelligenceService aiPlayerIntelligenceService,
            GlobalPlayerSyncService globalPlayerSyncService,
            @Value("${app.cricket-provider.cricapi.sync-secret:}") String configuredSyncSecret
    ) {
        this.playerService = playerService;
        this.cricsheetIngestionService = cricsheetIngestionService;
        this.aiPlayerIntelligenceService = aiPlayerIntelligenceService;
        this.globalPlayerSyncService = globalPlayerSyncService;
        this.configuredSyncSecret = configuredSyncSecret != null ? configuredSyncSecret.trim() : "";
    }

    @GetMapping("/players/international")
    public ResponseEntity<InternationalPlayerPageDto> listInternationalPlayers(
            @RequestParam(name = "search", required = false) String search,
            @RequestParam(name = "country", required = false) String country,
            @RequestParam(name = "format", required = false) String format,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "gender", required = false) String gender,
            @RequestParam(name = "role", required = false) String role,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "24") int size
    ) {
        return ResponseEntity.ok(
                playerService.listInternationalPlayers(search, country, format, status, gender, role, page, size)
        );
    }

    @PostMapping("/players/international/sync")
    public ResponseEntity<GlobalSyncResult> syncInternationalPlayers(
            @RequestParam(name = "country", defaultValue = "ALL") String country,
            @RequestParam(name = "limit", defaultValue = "15") int limit,
            @RequestHeader(value = "X-Sync-Secret", required = false) String syncSecret,
            Authentication authentication
    ) {
        boolean isAdmin = authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        boolean validSecret = !configuredSyncSecret.isBlank()
                && syncSecret != null
                && MessageDigest.isEqual(
                        configuredSyncSecret.getBytes(StandardCharsets.UTF_8),
                        syncSecret.trim().getBytes(StandardCharsets.UTF_8));
        if (!isAdmin && !validSecret) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin role or valid X-Sync-Secret required");
        }
        return ResponseEntity.ok(globalPlayerSyncService.syncCountryFromWikidata(country, limit));
    }

    @GetMapping("/players")
    public ResponseEntity<List<PlayerSummaryDto>> listPlayers(
            @RequestParam(name = "search", required = false) String search,
            @RequestParam(name = "country", required = false) String country,
            @RequestParam(name = "role", required = false) String role,
            @RequestParam(name = "format", required = false) String format,
            @RequestParam(name = "sync", defaultValue = "false") boolean sync
    ) {
        return ResponseEntity.ok(playerService.listPlayers(search, country, role, format, sync));
    }

    @GetMapping("/players/{playerId}")
    public ResponseEntity<PlayerProfileDetailDto> getPlayerProfile(
            @PathVariable String playerId,
            @RequestParam(name = "refresh", defaultValue = "false") boolean refresh
    ) {
        return ResponseEntity.ok(playerService.getPlayerProfile(playerId, refresh));
    }

    @PostMapping("/players/{playerId}/ai-intelligence")
    public ResponseEntity<PlayerAiIntelligenceResponse> analyzePlayer(@PathVariable String playerId) {
        return ResponseEntity.ok(aiPlayerIntelligenceService.analyzePlayer(playerId));
    }

    @PostMapping("/players/import-cricsheet")
    public ResponseEntity<CricsheetImportResult> importCricsheet(
            @RequestParam(name = "maxPerFormat", defaultValue = "10") int maxPerFormat,
            @RequestHeader(name = "X-Sync-Secret", required = false) String syncSecretHeader,
            Authentication authentication
    ) {
        boolean isAdmin = authentication != null
                && authentication.isAuthenticated()
                && authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));

        boolean validSecret = !configuredSyncSecret.isBlank()
                && syncSecretHeader != null
                && MessageDigest.isEqual(
                        configuredSyncSecret.getBytes(StandardCharsets.UTF_8),
                        syncSecretHeader.trim().getBytes(StandardCharsets.UTF_8)
                );

        if (!isAdmin && !validSecret) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Admin role or valid X-Sync-Secret required");
        }

        return ResponseEntity.ok(cricsheetIngestionService.importFromOfficialZips(maxPerFormat));
    }

    @GetMapping("/countries")
    public ResponseEntity<List<CountryCacheDto>> listCountries(
            @RequestParam(name = "sync", defaultValue = "false") boolean sync
    ) {
        return ResponseEntity.ok(playerService.listCountries(sync));
    }
}
