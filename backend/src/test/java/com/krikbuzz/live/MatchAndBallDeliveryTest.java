package com.krikbuzz.live;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.live.dto.MatchDtos.BallDeliveryDto;
import com.krikbuzz.live.entity.InningsEntity;
import com.krikbuzz.live.entity.MatchEntity;
import com.krikbuzz.live.repository.BallDeliveryRepository;
import com.krikbuzz.live.repository.InningsRepository;
import com.krikbuzz.live.repository.MatchRepository;
import com.krikbuzz.live.security.JwtService;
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
class MatchAndBallDeliveryTest {

    @LocalServerPort
    private int port;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private MatchRepository matchRepository;

    @Autowired
    private InningsRepository inningsRepository;

    @Autowired
    private BallDeliveryRepository ballDeliveryRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private ObjectMapper objectMapper;

    private String adminToken;

    @BeforeEach
    void setup() {
        ballDeliveryRepository.deleteAll();
        inningsRepository.deleteAll();
        matchRepository.deleteAll();
        adminToken = jwtService.generateToken("scorer@krikbuzz.live", "ADMIN");
    }

    private InningsEntity seedMatchWithInnings(
            String matchId,
            int totalRuns,
            int wickets,
            int legalBalls,
            Integer maxOvers,
            Integer targetRuns,
            Integer firstInningsScore
    ) {
        MatchEntity match = new MatchEntity();
        match.setId(matchId);
        match.setSeries("Border-Gavaskar T20I Series");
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
        inn.setTotalRuns(totalRuns);
        inn.setWickets(wickets);
        inn.setLegalBalls(legalBalls);
        inn.setMaxOvers(maxOvers);
        inn.setTargetRuns(targetRuns);
        inn.setFirstInningsScore(firstInningsScore);
        inn.setStrikerName("Dheeraj Varma");
        inn.setNonStrikerName("H. Pandya");
        inn.setCurrentBowlerName("M. Starc");
        inn.setCompleted(false);
        return inningsRepository.save(inn);
    }

    @Test
    void scoringRulesExtrasStrikeRotationOverCompletionAndRestApis() throws Exception {
        seedMatchWithInnings("m-scoring", 180, 3, 112, 20, 218, 217); // 18.4 overs

        // 1. Wide: does not increment legal balls (stays 18.4), adds +1 wide extra
        mockMvc.perform(post("/api/matches/m-scoring/deliveries")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":2,"outcome":"WD","runsScored":1,"commentary":"Wide down leg"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.sequenceNumber").value(1))
                .andExpect(jsonPath("$.legalDelivery").value(false))
                .andExpect(jsonPath("$.oversDisplay").value("18.4"))
                .andExpect(jsonPath("$.totalScoreRuns").value(181));

        // 2. No-Ball + 1 bat run: does not increment legal balls (stays 18.4), rotates strike
        mockMvc.perform(post("/api/matches/m-scoring/deliveries")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":2,"outcome":"NB","runsScored":2,"batRuns":1,"commentary":"No ball single"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.sequenceNumber").value(2))
                .andExpect(jsonPath("$.legalDelivery").value(false))
                .andExpect(jsonPath("$.oversDisplay").value("18.4"))
                .andExpect(jsonPath("$.totalScoreRuns").value(183));

        // 3. Leg-Bye (1 run): legal ball (18.5), does not credit batter/bowler runs
        mockMvc.perform(post("/api/matches/m-scoring/deliveries")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":2,"outcome":"LB","runsScored":1,"commentary":"Leg bye single"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.sequenceNumber").value(3))
                .andExpect(jsonPath("$.legalDelivery").value(true))
                .andExpect(jsonPath("$.oversDisplay").value("18.5"))
                .andExpect(jsonPath("$.totalScoreRuns").value(184));

        // 4. Legal 4 runs on 18.6 -> completes over (19.0) & rotates bowler
        mockMvc.perform(post("/api/matches/m-scoring/deliveries")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":2,"outcome":"4","runsScored":4,"nextBowlerName":"P. Cummins","commentary":"Four to end over"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.sequenceNumber").value(4))
                .andExpect(jsonPath("$.oversDisplay").value("19.0"))
                .andExpect(jsonPath("$.totalScoreRuns").value(188));

        // 5. Duplicate sequence prevention -> 409 Conflict
        mockMvc.perform(post("/api/matches/m-scoring/deliveries")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":2,"sequenceNumber":4,"outcome":"1","runsScored":1,"commentary":"Duplicate"}
                                """))
                .andExpect(status().isConflict());

        // 6. Verify GET /api/matches, /{id}, /scorecard, /balls?since=2
        mockMvc.perform(get("/api/matches"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value("m-scoring"));

        mockMvc.perform(get("/api/matches/m-scoring"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.innings[0].totalRuns").value(188))
                .andExpect(jsonPath("$.innings[0].overs").value("19.0"));

        mockMvc.perform(get("/api/matches/m-scoring/scorecard"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.innings[0].extras.wide").value(1))
                .andExpect(jsonPath("$.innings[0].extras.noBall").value(1))
                .andExpect(jsonPath("$.innings[0].extras.legBye").value(1))
                .andExpect(jsonPath("$.innings[0].extras.total").value(3));

        mockMvc.perform(get("/api/matches/m-scoring/balls?since=2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].sequenceNumber").value(3))
                .andExpect(jsonPath("$[1].sequenceNumber").value(4));
    }

    @Test
    void inningsCompletionChaseOneRunDefeatTieAndAllOut() throws Exception {
        // Successful chase
        seedMatchWithInnings("m-chase", 214, 4, 117, 20, 218, 217);
        mockMvc.perform(post("/api/matches/m-chase/deliveries")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":2,"outcome":"4","runsScored":4,"commentary":"Winning four!"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.inningsCompleted").value(true))
                .andExpect(jsonPath("$.resultNote").value("IND won by 6 wickets"));

        // Further delivery rejected with 409 Conflict
        mockMvc.perform(post("/api/matches/m-chase/deliveries")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":2,"outcome":"1","runsScored":1,"commentary":"After match"}
                                """))
                .andExpect(status().isConflict());

        // One-run defeat (216 vs 217)
        seedMatchWithInnings("m-one-run", 215, 6, 119, 20, 218, 217);
        mockMvc.perform(post("/api/matches/m-one-run/deliveries")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":2,"outcome":"1","runsScored":1,"commentary":"Single off last ball"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.inningsCompleted").value(true))
                .andExpect(jsonPath("$.resultNote").value("Opponent won by 1 run"));

        // Tie (217 vs 217)
        seedMatchWithInnings("m-tie", 216, 6, 119, 20, 218, 217);
        mockMvc.perform(post("/api/matches/m-tie/deliveries")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":2,"outcome":"1","runsScored":1,"commentary":"Scores level!"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.inningsCompleted").value(true))
                .andExpect(jsonPath("$.resultNote").value("Match Tied — Scores level at 217"));

        // All-out (10 wickets)
        seedMatchWithInnings("m-allout", 150, 9, 90, 20, 218, 217);
        mockMvc.perform(post("/api/matches/m-allout/deliveries")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":2,"outcome":"W","runsScored":0,"wicket":true,"commentary":"All out!"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.totalScoreWickets").value(10))
                .andExpect(jsonPath("$.inningsCompleted").value(true))
                .andExpect(jsonPath("$.resultNote").value("Opponent won by 67 runs"));
    }

    @Test
    void webSocketBroadcastsPersistedDelivery() throws Exception {
        seedMatchWithInnings("m-ws", 190, 4, 110, 20, 218, 217);

        WebSocketStompClient stompClient = new WebSocketStompClient(new StandardWebSocketClient());
        MappingJackson2MessageConverter converter = new MappingJackson2MessageConverter();
        converter.setObjectMapper(objectMapper);
        stompClient.setMessageConverter(converter);

        StompSession session = stompClient
                .connectAsync("ws://localhost:" + port + "/ws-cricket", new StompSessionHandlerAdapter() {})
                .get(5, TimeUnit.SECONDS);

        CompletableFuture<BallDeliveryDto> receivedFuture = new CompletableFuture<>();
        session.subscribe("/topic/matches/m-ws/deliveries", new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return BallDeliveryDto.class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                receivedFuture.complete((BallDeliveryDto) payload);
            }
        });

        mockMvc.perform(post("/api/matches/m-ws/deliveries")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"inningsNumber":2,"outcome":"6","runsScored":6,"commentary":"Maximum over mid-wicket!"}
                                """))
                .andExpect(status().isCreated());

        BallDeliveryDto wsPayload = receivedFuture.get(5, TimeUnit.SECONDS);
        assertThat(wsPayload.matchId()).isEqualTo("m-ws");
        assertThat(wsPayload.sequenceNumber()).isEqualTo(1L);
        assertThat(wsPayload.totalScoreRuns()).isEqualTo(196);
        assertThat(wsPayload.outcome()).isEqualTo("6");

        session.disconnect();
    }
}
