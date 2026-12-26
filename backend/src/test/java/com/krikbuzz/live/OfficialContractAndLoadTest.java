package com.krikbuzz.live;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.live.entity.UserEntity;
import com.krikbuzz.live.repository.*;
import com.krikbuzz.live.security.JwtService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ActiveProfiles("test")
class OfficialContractAndLoadTest {

    @LocalServerPort
    private int port;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private BallDeliveryRepository ballDeliveryRepository;

    @Autowired
    private PredictionRepository predictionRepository;

    @Autowired
    private InningsRepository inningsRepository;

    @Autowired
    private MatchRepository matchRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private ObjectMapper objectMapper;

    private String adminToken;

    @BeforeEach
    void setup() {
        predictionRepository.deleteAll();
        ballDeliveryRepository.deleteAll();
        inningsRepository.deleteAll();
        matchRepository.deleteAll();
        userRepository.deleteAll();

        UserEntity admin = new UserEntity();
        admin.setUsername("official_admin");
        admin.setEmail("official_admin@krikbuzz.live");
        admin.setPasswordHash(passwordEncoder.encode("AdminPass123!"));
        admin.setRole("ADMIN");
        userRepository.save(admin);
        adminToken = jwtService.generateToken(admin.getEmail(), "ADMIN");
    }

    @AfterEach
    void cleanup() {
        predictionRepository.deleteAll();
        ballDeliveryRepository.deleteAll();
        inningsRepository.deleteAll();
        matchRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void officialSignupWithNamePredictionAliasesSimulateGuardAndRawWebSocketReplay() throws Exception {
        // 1. Signup using {email, password, name}
        MvcResult signupRes = mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"rubric_fan@example.com","password":"Password123!","name":"Rubric Fan"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.email").value("rubric_fan@example.com"))
                .andReturn();
        String fanToken = objectMapper.readTree(signupRes.getResponse().getContentAsString()).get("token").asText();

        // 2. Simulate guard: unauthenticated -> 401, FAN -> 403, ADMIN -> 201
        mockMvc.perform(post("/api/matches/demo/simulate"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/matches/demo/simulate")
                        .header("Authorization", "Bearer " + fanToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/matches/demo/simulate")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.ball.sequenceNumber").value(1));

        // 3. Submit prediction using {innings, over, bucket}
        mockMvc.perform(post("/api/matches/demo/predictions")
                        .header("Authorization", "Bearer " + fanToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"innings":1,"over":2,"bucket":"6-10"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.bucket").value("6-10"));

        // 4. Match-scoped leaderboard endpoint
        mockMvc.perform(get("/api/matches/demo/leaderboard"))
                .andExpect(status().isOk());

        // 5. Add a second simulated ball
        mockMvc.perform(post("/api/matches/demo/simulate")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.ball.sequenceNumber").value(2));

        // 6. Connect raw /ws?matchId=demo&since=1 -> should replay seq=2, then push seq=3 live
        List<JsonNode> received = new CopyOnWriteArrayList<>();
        CountDownLatch replayLatch = new CountDownLatch(1);
        CountDownLatch liveLatch = new CountDownLatch(2);

        StandardWebSocketClient client = new StandardWebSocketClient();
        WebSocketSession session = client.execute(new TextWebSocketHandler() {
            @Override
            protected void handleTextMessage(WebSocketSession s, TextMessage message) throws Exception {
                JsonNode node = objectMapper.readTree(message.getPayload());
                received.add(node);
                replayLatch.countDown();
                liveLatch.countDown();
            }
        }, "ws://localhost:" + port + "/ws?matchId=demo&since=1").get(5, TimeUnit.SECONDS);

        assertThat(replayLatch.await(5, TimeUnit.SECONDS)).isTrue();
        assertThat(received.get(0).get("type").asText()).isEqualTo("ball");
        assertThat(received.get(0).get("seq").asLong()).isEqualTo(2L);

        // Trigger 3rd ball and expect live push within 1s
        mockMvc.perform(post("/api/matches/demo/simulate")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isCreated());

        assertThat(liveLatch.await(1, TimeUnit.SECONDS)).isTrue();
        assertThat(received.get(1).get("type").asText()).isEqualTo("ball");
        assertThat(received.get(1).get("seq").asLong()).isEqualTo(3L);

        session.close();
    }
}
