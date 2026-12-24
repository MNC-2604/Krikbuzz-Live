package com.krikbuzz.live.controller;

import com.krikbuzz.live.provider.CricketProviderDtos.ProviderStatusDto;
import com.krikbuzz.live.provider.CricketProviderDtos.ProviderSyncResultDto;
import com.krikbuzz.live.provider.CricketProviderSyncService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@RestController
@RequestMapping("/api/provider")
public class ProviderController {

    private final CricketProviderSyncService syncService;
    private final String configuredSyncSecret;

    public ProviderController(
            CricketProviderSyncService syncService,
            @Value("${app.cricket-provider.cricapi.sync-secret:}") String configuredSyncSecret
    ) {
        this.syncService = syncService;
        this.configuredSyncSecret = configuredSyncSecret != null ? configuredSyncSecret.trim() : "";
    }

    @GetMapping("/status")
    public ResponseEntity<ProviderStatusDto> status() {
        return ResponseEntity.ok(syncService.getStatus());
    }

    @PostMapping("/sync")
    public ResponseEntity<ProviderSyncResultDto> sync(
            @RequestParam(name = "includeDetails", defaultValue = "false") boolean includeDetails,
            @RequestParam(name = "maxDetailMatches", defaultValue = "1") int maxDetailMatches,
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

        return ResponseEntity.ok(syncService.syncNow(includeDetails, Math.max(0, Math.min(5, maxDetailMatches))));
    }
}
