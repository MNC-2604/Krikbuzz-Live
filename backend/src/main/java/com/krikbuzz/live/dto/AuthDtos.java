package com.krikbuzz.live.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public final class AuthDtos {

    private AuthDtos() {}

    public record SignupRequest(
            @JsonAlias("name")
            @NotBlank(message = "Username or name is required")
            @Size(min = 2, max = 60, message = "Username must be between 2 and 60 characters")
            String username,

            @NotBlank(message = "Email is required")
            @Email(message = "Email must be valid")
            @Size(max = 150)
            String email,

            @NotBlank(message = "Password is required")
            @Size(min = 8, max = 100, message = "Password must be at least 8 characters")
            String password
    ) {}

    public record LoginRequest(
            @NotBlank(message = "Email is required")
            @Email(message = "Email must be valid")
            String email,

            @NotBlank(message = "Password is required")
            String password
    ) {}

    public record UserProfileDto(
            UUID id,
            String username,
            String email,
            String role
    ) {}

    public record AuthResponse(
            String token,
            String tokenType,
            UserProfileDto user
    ) {}
}
