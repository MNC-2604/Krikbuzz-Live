package com.krikbuzz.live;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.live.dto.ChatDtos.ChatMessageResponseDto;
import com.krikbuzz.live.entity.MatchEntity;
import com.krikbuzz.live.entity.UserEntity;
import com.krikbuzz.live.repository.ChatMessageRepository;
import com.krikbuzz.live.repository.MatchRepository;
import com.krikbuzz.live.repository.UserRepository;
import com.krikbuzz.live.security.JwtService;
import com.krikbuzz.live.service.ChatModerationService;
import com.krikbuzz.live.service.ChatRateLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.MediaType;
import org.springframework.messaging.converter.MappingJackson2MessageConverter;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;

import java.lang.reflect.Type;
import java.time.Instant;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ActiveProfiles("test")
class FanChatAndModerationTest {

    @LocalServerPort
    private int port;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private MatchRepository matchRepository;

    @Autowired
    private ChatMessageRepository chatMessageRepository;

    @Autowired
    private ChatRateLimiter rateLimiter;

    @Autowired
    private ChatModerationService moderationService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private ObjectMapper objectMapper;

    private String fanToken;
    private String adminToken;

    @BeforeEach
    void setup() {
        chatMessageRepository.deleteAll();
        matchRepository.deleteAll();
        userRepository.deleteAll();
        rateLimiter.resetAll();

        fanToken = createUserAndToken("dheeraj_fan", "fan@example.com", "FAN");
        adminToken = createUserAndToken("mod_admin", "admin@krikbuzz.live", "ADMIN");

        MatchEntity match = new MatchEntity();
        match.setId("m-chat");
        match.setSeries("Chat Test T20I");
        match.setFormat("T20I");
        match.setCategory("International");
        match.setStatus("LIVE");
        match.setTeamACode("IND");
        match.setTeamAName("India");
        match.setTeamBCode("AUS");
        match.setTeamBName("Australia");
        match.setVenue("MCG");
        match.setStartTime(Instant.now());
        matchRepository.save(match);
    }

    private String createUserAndToken(String username, String email, String role) {
        UserEntity u = new UserEntity();
        u.setUsername(username);
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode("Password123!"));
        u.setRole(role);
        userRepository.save(u);
        return jwtService.generateToken(email, role);
    }

    @Test
    void successfulSubmissionPersistenceSanitizationAndWebSocketBroadcast() throws Exception {
        WebSocketStompClient stompClient = new WebSocketStompClient(new StandardWebSocketClient());
        MappingJackson2MessageConverter converter = new MappingJackson2MessageConverter();
        converter.setObjectMapper(objectMapper);
        stompClient.setMessageConverter(converter);

        StompSession session = stompClient
                .connectAsync("ws://localhost:" + port + "/ws-cricket", new StompSessionHandlerAdapter() {})
                .get(5, TimeUnit.SECONDS);

        CompletableFuture<ChatMessageResponseDto> wsFuture = new CompletableFuture<>();
        session.subscribe("/topic/matches/m-chat/chat", new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return ChatMessageResponseDto.class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                wsFuture.complete((ChatMessageResponseDto) payload);
            }
        });

        // Attempted username impersonation in body is ignored; <script> is sanitized; fallback clearly labelled
        mockMvc.perform(post("/api/matches/m-chat/chat")
                        .header("Authorization", "Bearer " + fanToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"impersonated","message":"What a <b>six</b> by Dheeraj!"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username").value("dheeraj_fan"))
                .andExpect(jsonPath("$.message").value("What a &lt;b&gt;six&lt;/b&gt; by Dheeraj!"))
                .andExpect(jsonPath("$.moderationSource").value("rule-based-fallback"));

        ChatMessageResponseDto wsMsg = wsFuture.get(5, TimeUnit.SECONDS);
        assertThat(wsMsg.username()).isEqualTo("dheeraj_fan");
        assertThat(wsMsg.matchId()).isEqualTo("m-chat");
        assertThat(wsMsg.moderationSource()).isEqualTo("rule-based-fallback");

        // History & my-messages endpoints
        mockMvc.perform(get("/api/matches/m-chat/chat"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].username").value("dheeraj_fan"));

        mockMvc.perform(get("/api/chat/my-messages")
                        .header("Authorization", "Bearer " + fanToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        session.disconnect();
    }

    @Test
    void abusiveAndSpamMessagesRejectedWith422AndNeverPersisted() throws Exception {
        // Abusive message -> 422
        mockMvc.perform(post("/api/matches/m-chat/chat")
                        .header("Authorization", "Bearer " + fanToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"You are a complete idiot and loser"}
                                """))
                .andExpect(status().isUnprocessableEntity());

        // URL spam -> 422
        mockMvc.perform(post("/api/matches/m-chat/chat")
                        .header("Authorization", "Bearer " + fanToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"Free coins at https://spam-site.example.com now!"}
                                """))
                .andExpect(status().isUnprocessableEntity());

        // Repeated character spam -> 422
        mockMvc.perform(post("/api/matches/m-chat/chat")
                        .header("Authorization", "Bearer " + fanToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"SPAMMMMMMMM"}
                                """))
                .andExpect(status().isUnprocessableEntity());

        // Verify none were persisted
        assertThat(chatMessageRepository.count()).isZero();
    }

    @Test
    void rateLimitEnforcesMax5MessagesIn10Seconds() throws Exception {
        for (int i = 1; i <= 5; i++) {
            mockMvc.perform(post("/api/matches/m-chat/chat")
                            .header("Authorization", "Bearer " + fanToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"message\":\"Cheer #" + i + " go India!\"}"))
                    .andExpect(status().isCreated());
        }

        // 6th message within 10s -> 429 Too Many Requests
        mockMvc.perform(post("/api/matches/m-chat/chat")
                        .header("Authorization", "Bearer " + fanToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"Cheer #6 should be rate limited"}
                                """))
                .andExpect(status().isTooManyRequests());

        assertThat(chatMessageRepository.count()).isEqualTo(5);
    }

    @Test
    void authorizationAndAiUnavailableFallbackVerified() throws Exception {
        // Unauthenticated -> 401
        mockMvc.perform(post("/api/matches/m-chat/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"Hello"}
                                """))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/chat/my-messages"))
                .andExpect(status().isUnauthorized());

        // ADMIN cannot post fan chat (only FAN role permitted) -> 403
        mockMvc.perform(post("/api/matches/m-chat/chat")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"Admin message"}
                                """))
                .andExpect(status().isForbidden());

        // Direct check of AI unavailable fallback metadata
        ChatModerationService.ModerationDecision decision = moderationService.moderate("Great bowling spell!");
        assertThat(decision.allowed()).isTrue();
        assertThat(decision.aiProviderUsed()).isFalse();
        assertThat(decision.source()).isEqualTo("rule-based-fallback");
    }
}
