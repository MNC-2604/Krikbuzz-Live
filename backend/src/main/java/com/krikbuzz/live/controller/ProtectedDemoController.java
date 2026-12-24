package com.krikbuzz.live.controller;

import com.krikbuzz.live.dto.AuthDtos.UserProfileDto;
import com.krikbuzz.live.service.AuthService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class ProtectedDemoController {

    private final AuthService authService;

    public ProtectedDemoController(AuthService authService) {
        this.authService = authService;
    }

    @GetMapping("/users/me")
    public ResponseEntity<UserProfileDto> currentUser(Authentication authentication) {
        return ResponseEntity.ok(authService.getProfileByEmail(authentication.getName()));
    }

    @GetMapping("/admin/status")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, String>> adminStatus(Authentication authentication) {
        return ResponseEntity.ok(Map.of(
                "status", "ADMIN_ACCESS_GRANTED",
                "admin", authentication.getName()
        ));
    }
}
