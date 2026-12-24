package com.krikbuzz.live;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.live.entity.UserEntity;
import com.krikbuzz.live.repository.UserRepository;
import com.krikbuzz.live.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private ObjectMapper objectMapper;

    @BeforeEach
    void cleanDb() {
        userRepository.deleteAll();
    }

    @Test
    void signupSuccessAssignsFanRoleHashesPasswordAndHidesHash() throws Exception {
        // Attempt to self-assign ADMIN in payload; server must ignore and assign FAN
        String payload = """
                {
                  "username": "cricket_fan_1",
                  "email": "FanOne@Example.com",
                  "password": "StrongPassword123!",
                  "role": "ADMIN"
                }
                """;

        MvcResult result = mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.user.username").value("cricket_fan_1"))
                .andExpect(jsonPath("$.user.email").value("fanone@example.com"))
                .andExpect(jsonPath("$.user.role").value("FAN"))
                .andExpect(jsonPath("$.user.passwordHash").doesNotExist())
                .andReturn();

        String body = result.getResponse().getContentAsString();
        assertThat(body).doesNotContain("StrongPassword123!");

        UserEntity saved = userRepository.findByEmail("fanone@example.com").orElseThrow();
        assertThat(saved.getRole()).isEqualTo("FAN");
        assertThat(saved.getPasswordHash()).isNotEqualTo("StrongPassword123!");
        assertThat(passwordEncoder.matches("StrongPassword123!", saved.getPasswordHash())).isTrue();
    }

    @Test
    void duplicateEmailIsRejectedWithConflict() throws Exception {
        String first = """
                {"username": "user_one", "email": "dup@example.com", "password": "Password123!"}
                """;
        String second = """
                {"username": "user_two", "email": "DUP@example.com", "password": "Password123!"}
                """;

        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(first))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(second))
                .andExpect(status().isConflict());
    }

    @Test
    void loginSuccessAndInvalidPasswordRejection() throws Exception {
        String signup = """
                {"username": "virat_fan", "email": "virat@example.com", "password": "ValidPassword123"}
                """;
        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(signup))
                .andExpect(status().isCreated());

        // Valid login
        String validLogin = """
                {"email": "virat@example.com", "password": "ValidPassword123"}
                """;
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validLogin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.email").value("virat@example.com"))
                .andExpect(jsonPath("$.user.role").value("FAN"))
                .andExpect(jsonPath("$.user.passwordHash").doesNotExist());

        // Invalid password -> 401
        String invalidLogin = """
                {"email": "virat@example.com", "password": "WrongPassword999"}
                """;
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidLogin))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void jwtAuthenticationAndRoleEnforcementForFanVsAdmin() throws Exception {
        // 1. Protected route without JWT -> 401
        mockMvc.perform(get("/api/users/me"))
                .andExpect(status().isUnauthorized());

        // 2. Signup FAN user & get JWT
        String signup = """
                {"username": "fan_auth", "email": "fanauth@example.com", "password": "Password123!"}
                """;
        MvcResult signupRes = mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(signup))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode json = objectMapper.readTree(signupRes.getResponse().getContentAsString());
        String fanToken = json.get("token").asText();

        // 3. Valid FAN JWT accesses /api/users/me -> 200
        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + fanToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("fanauth@example.com"))
                .andExpect(jsonPath("$.role").value("FAN"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        // 4. FAN JWT cannot access ADMIN-only endpoint -> 403 Forbidden
        mockMvc.perform(get("/api/admin/status")
                        .header("Authorization", "Bearer " + fanToken))
                .andExpect(status().isForbidden());

        // 5. ADMIN JWT can access ADMIN-only endpoint -> 200 OK
        String adminToken = jwtService.generateToken("admin@krikbuzz.live", "ADMIN");
        mockMvc.perform(get("/api/admin/status")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ADMIN_ACCESS_GRANTED"));
    }
}
