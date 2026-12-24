package com.krikbuzz.live;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.live.dto.AiDtos.AiCommentaryDto;
import com.krikbuzz.live.entity.InningsEntity;
import com.krikbuzz.live.entity.MatchEntity;
import com.krikbuzz.live.entity.UserEntity;
import com.krikbuzz.live.repository.*;
import com.krikbuzz.live.security.JwtService;
import com.krikbuzz.live.service.ChatRateLimiter;
import com.krikbuzz.live.service.GeminiClientService;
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
class AiCommentaryAndAskMatchTest {

    @LocalServerPort
    private int port;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AiCommentaryRepository commentaryRepository;

    @Autowired
    private BallDeliveryRepository ballDeliveryRepository;

    @Autowired
    private InningsRepository inningsRepository;

    @Autowired
    private MatchRepository matchRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ChatRateLimiter rateLimiter;

    @Autowired
    private GeminiClientService geminiClientService;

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
        commentaryRepository.deleteAll();
        ballDeliveryRepository.deleteAll();
        inningsRepository.deleteAll();
        matchRepository.deleteAll();
        userRepository.deleteAll();
        rateLimiter.resetAll();

        fanToken = createUserAndToken("ask_fan", "askfan@example.com", "FAN");
        adminToken = createUserAndToken("ai_admin", "aiadmin@krikbuzz.live", "ADMIN");

        MatchEntity match = new MatchEntity();
        match.setId("m-ai");
        match.setSeries("AI Commentary T20I");
        match.setFormat("T20I");
        match.setCategory("International");
        match.setStatus("LIVE");
        match.setTeamACode("IND");
        match.setTeamAName("India");
        match.setTeamBCode("AUS");
        match.setTeamBName("Australia");
        match.setVenue("MCG, Melbourne");
        match.setStartTime(Instant.now());
        matchRepository.save(match);

        InningsEntity inn = new InningsEntity();
        inn.setMatch(match);
        inn.setInningsNumber(2);
        inn.setBattingTeamCode("IND");
        inn.setTotalRuns(188);
        inn.setWickets(4);
        inn.setLegalBalls(110); // 18.2 overs
        inn.setMaxOvers(20);
        inn.setTargetRuns(218);
        inn.setFirstInningsScore(217);
        inn.setStrikerName("Dheeraj Varma");
        inn.setNonStrikerName("R. Jadeja");
        inn.setCurrentBowlerName("M. Starc");
        inn.setCompleted(false);
        inningsRepository.save(inn);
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
    void asyncCommentaryPersistsBroadcastsAndReflectsActualDeliveryData() throws Exception {
        assertThat(geminiClientService.isConfiguredAndEnabled()).isFalse();

        WebSocketStompClient stompClient = new WebSocketStompClient(new StandardWebSocketClient());
        MappingJackson2MessageConverter converter = new MappingJackson2MessageConverter();
        converter.setObjectMapper(objectMapper);
        stompClient.setMessageConverter(converter);

        StompSession session = stompClient
                .connectAsync("ws://localhost:" + port + "/ws-cricket", new StompSessionHandlerAdapter() {})
                .get(5, TimeUnit.SECONDS);

        CompletableFuture<AiCommentaryDto> commentaryFuture = new CompletableFuture<>();
        session.subscribe("/topic/matches/m-ai/commentary", new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return AiCommentaryDto.class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                commentaryFuture.complete((AiCommentaryDto) payload);
            }
        });

        mockMvc.perform(post("/api/matches/m-ai/deliveries")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":2,"outcome":"6","runsScored":6,"commentary":"Six over fine leg!"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.totalScoreRuns").value(194));

        AiCommentaryDto wsComm = commentaryFuture.get(5, TimeUnit.SECONDS);
        assertThat(wsComm.matchId()).isEqualTo("m-ai");
        assertThat(wsComm.sequenceNumber()).isEqualTo(1L);
        assertThat(wsComm.overBall()).isEqualTo("18.3");
        assertThat(wsComm.aiGenerated()).isFalse();
        assertThat(wsComm.source()).isEqualTo("rule-based-fallback");
        assertThat(wsComm.commentary())
                .contains("Dheeraj Varma")
                .contains("M. Starc")
                .contains("194/4");

        // Retrieve stored commentary via REST
        mockMvc.perform(get("/api/matches/m-ai/commentary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].overBall").value("18.3"))
                .andExpect(jsonPath("$[0].source").value("rule-based-fallback"));

        session.disconnect();
    }

    @Test
    void askMatchGroundedAnswerUnknownInfoRejectionAndSecurity() throws Exception {
        // Record 1 delivery so batter/bowler/scorecard context exists
        mockMvc.perform(post("/api/matches/m-ai/deliveries")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":2,"outcome":"4","runsScored":4,"commentary":"Crisp four"}
                                """))
                .andExpect(status().isCreated());

        // 1. Unauthenticated -> 401
        mockMvc.perform(post("/api/matches/m-ai/ask")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"question":"What is the score?"}
                                """))
                .andExpect(status().isUnauthorized());

        // 2. Grounded score question -> 200 with contextUsed and fallback source
        mockMvc.perform(post("/api/matches/m-ai/ask")
                        .header("Authorization", "Bearer " + fanToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"question":"What is the current score and run rate?"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.informationAvailable").value(true))
                .andExpect(jsonPath("$.aiGenerated").value(false))
                .andExpect(jsonPath("$.source").value("rule-based-fallback"))
                .andExpect(jsonPath("$.answer").value(org.hamcrest.Matchers.containsString("192/4")))
                .andExpect(jsonPath("$.contextUsed").isArray())
                .andExpect(jsonPath("$.contextUsed").isNotEmpty());

        // 3. Unknown information (toss/weather) -> never fabricated
        mockMvc.perform(post("/api/matches/m-ai/ask")
                        .header("Authorization", "Bearer " + fanToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"question":"What was the toss decision and weather?"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.informationAvailable").value(false))
                .andExpect(jsonPath("$.answer").value("The requested information is not available in the persisted match data."));

        // 4. Nonexistent match -> 404
        mockMvc.perform(post("/api/matches/no-such-match/ask")
                        .header("Authorization", "Bearer " + fanToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"question":"Score?"}
                                """))
                .andExpect(status().isNotFound());
    }
}
