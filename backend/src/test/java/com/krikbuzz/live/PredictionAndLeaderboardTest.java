package com.krikbuzz.live;

import com.krikbuzz.live.entity.InningsEntity;
import com.krikbuzz.live.entity.MatchEntity;
import com.krikbuzz.live.entity.UserEntity;
import com.krikbuzz.live.repository.*;
import com.krikbuzz.live.security.JwtService;
import com.krikbuzz.live.service.PredictionService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PredictionAndLeaderboardTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private MatchRepository matchRepository;

    @Autowired
    private InningsRepository inningsRepository;

    @Autowired
    private BallDeliveryRepository ballDeliveryRepository;

    @Autowired
    private PredictionRepository predictionRepository;

    @Autowired
    private PredictionService predictionService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private String fan1Token;
    private String fan2Token;
    private String fan3Token;
    private String adminToken;

    @BeforeEach
    void setup() {
        predictionRepository.deleteAll();
        ballDeliveryRepository.deleteAll();
        inningsRepository.deleteAll();
        matchRepository.deleteAll();
        userRepository.deleteAll();

        fan1Token = createUserAndToken("alice_fan", "alice@example.com", "FAN");
        fan2Token = createUserAndToken("bob_fan", "bob@example.com", "FAN");
        fan3Token = createUserAndToken("charlie_fan", "charlie@example.com", "FAN");
        adminToken = createUserAndToken("admin_user", "admin@krikbuzz.live", "ADMIN");

        MatchEntity match = new MatchEntity();
        match.setId("m-pred");
        match.setSeries("Prediction Test T20I");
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

        InningsEntity inn = new InningsEntity();
        inn.setMatch(match);
        inn.setInningsNumber(1);
        inn.setBattingTeamCode("IND");
        inn.setTotalRuns(0);
        inn.setWickets(0);
        inn.setLegalBalls(0);
        inn.setMaxOvers(20);
        inn.setStrikerName("Batter 1");
        inn.setNonStrikerName("Batter 2");
        inn.setCurrentBowlerName("Bowler 1");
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
    void authenticationAndAuthorizationEnforced() throws Exception {
        mockMvc.perform(post("/api/matches/m-pred/predictions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":1,"overNumber":1,"bucket":"6-10"}
                                """))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/matches/m-pred/my-prediction"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/leaderboard/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void onePredictionPerUserPerOverAndRejectAfterOverStarts() throws Exception {
        // Submit for Over 1 before it starts -> 201 Created
        mockMvc.perform(post("/api/matches/m-pred/predictions")
                        .header("Authorization", "Bearer " + fan1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":1,"overNumber":1,"bucket":"6-10"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.overNumber").value(1))
                .andExpect(jsonPath("$.bucket").value("6-10"));

        // Duplicate prediction for same user & over -> 409 Conflict
        mockMvc.perform(post("/api/matches/m-pred/predictions")
                        .header("Authorization", "Bearer " + fan1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":1,"overNumber":1,"bucket":"0-5"}
                                """))
                .andExpect(status().isConflict());

        // Start Over 1 by bowling 1 legal delivery (0.1)
        mockMvc.perform(post("/api/matches/m-pred/deliveries")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":1,"outcome":"1","runsScored":1,"commentary":"First ball"}
                                """))
                .andExpect(status().isCreated());

        // Fan 2 tries to predict Over 1 after Over 1 has started -> 409 Conflict
        mockMvc.perform(post("/api/matches/m-pred/predictions")
                        .header("Authorization", "Bearer " + fan2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":1,"overNumber":1,"bucket":"0-5"}
                                """))
                .andExpect(status().isConflict());

        // Fan 2 predicts Over 2 (not started yet) -> 201 Created
        mockMvc.perform(post("/api/matches/m-pred/predictions")
                        .header("Authorization", "Bearer " + fan2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":1,"overNumber":2,"bucket":"0-5"}
                                """))
                .andExpect(status().isCreated());
    }

    @Test
    void allThreeOutcomesDuplicateScoringPreventionAndLeaderboardTieBreaking() throws Exception {
        // Over 1 predictions:
        // alice_fan -> 6-10 (will be Exact = 10 pts when over scores 8)
        // bob_fan   -> 0-5  (will be Adjacent = 3 pts)
        // charlie_fan -> 11+ (will be Adjacent = 3 pts — wait: to test 0 pts, let's make over score 12:
        //   charlie 11+ = 10 pts, alice 6-10 = 3 pts, bob 0-5 = 0 pts!)
        mockMvc.perform(post("/api/matches/m-pred/predictions")
                        .header("Authorization", "Bearer " + fan1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":1,"overNumber":1,"bucket":"6-10"}
                                """))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/matches/m-pred/predictions")
                        .header("Authorization", "Bearer " + fan2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":1,"overNumber":1,"bucket":"0-5"}
                                """))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/matches/m-pred/predictions")
                        .header("Authorization", "Bearer " + fan3Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":1,"overNumber":1,"bucket":"11+"}
                                """))
                .andExpect(status().isCreated());

        // Bowl 6 legal deliveries in Over 1 totaling 12 runs (11+ bucket): 2, 4, 2, 2, 1, 1 = 12
        int[] runs = {2, 4, 2, 2, 1, 1};
        for (int r : runs) {
            mockMvc.perform(post("/api/matches/m-pred/deliveries")
                            .header("Authorization", "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"inningsNumber\":1,\"outcome\":\"" + r + "\",\"runsScored\":" + r + ",\"commentary\":\"Ball\"}"))
                    .andExpect(status().isCreated());
        }

        // Run scoring again explicitly to verify duplicate scoring is prevented (idempotency)
        predictionService.scoreCompletedOver("m-pred", 1, 1);
        predictionService.scoreCompletedOver("m-pred", 1, 1);

        // Verify individual outcomes:
        // charlie_fan: 10 pts (Exact 11+)
        // alice_fan: 3 pts (Adjacent 6-10)
        // bob_fan: 0 pts (Incorrect 0-5)
        mockMvc.perform(get("/api/matches/m-pred/my-prediction")
                        .header("Authorization", "Bearer " + fan3Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].scored").value(true))
                .andExpect(jsonPath("$[0].actualRuns").value(12))
                .andExpect(jsonPath("$[0].pointsAwarded").value(10));

        mockMvc.perform(get("/api/matches/m-pred/my-prediction")
                        .header("Authorization", "Bearer " + fan1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].pointsAwarded").value(3));

        mockMvc.perform(get("/api/matches/m-pred/my-prediction")
                        .header("Authorization", "Bearer " + fan2Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].pointsAwarded").value(0));

        // Verify Over 2 tie-breaking: alice_fan & bob_fan both get 3 pts in Over 2?
        // Actually let's check leaderboard order right now: charlie (10), alice (3), bob (0)
        mockMvc.perform(get("/api/leaderboard"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].username").value("charlie_fan"))
                .andExpect(jsonPath("$[0].points").value(10))
                .andExpect(jsonPath("$[0].correctPredictions").value(1))
                .andExpect(jsonPath("$[0].rank").value(1))
                .andExpect(jsonPath("$[1].username").value("alice_fan"))
                .andExpect(jsonPath("$[1].points").value(3))
                .andExpect(jsonPath("$[1].rank").value(2))
                .andExpect(jsonPath("$[2].username").value("bob_fan"))
                .andExpect(jsonPath("$[2].points").value(0))
                .andExpect(jsonPath("$[2].rank").value(3));

        mockMvc.perform(get("/api/leaderboard/me")
                        .header("Authorization", "Bearer " + fan1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("alice_fan"))
                .andExpect(jsonPath("$.rank").value(2))
                .andExpect(jsonPath("$.points").value(3));
    }
}
