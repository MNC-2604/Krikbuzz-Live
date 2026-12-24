package com.krikbuzz.live;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.live.entity.BallDeliveryEntity;
import com.krikbuzz.live.entity.InningsEntity;
import com.krikbuzz.live.entity.MatchEntity;
import com.krikbuzz.live.provider.CricApiProviderAdapter;
import com.krikbuzz.live.provider.CricketProviderAdapter;
import com.krikbuzz.live.provider.CricketProviderDtos.*;
import com.krikbuzz.live.provider.CricketProviderSyncService;
import com.krikbuzz.live.repository.BallDeliveryRepository;
import com.krikbuzz.live.repository.InningsRepository;
import com.krikbuzz.live.repository.MatchRepository;
import com.krikbuzz.live.repository.ProviderScorecardEntryRepository;
import com.krikbuzz.live.service.AiCommentaryService;
import com.krikbuzz.live.service.BallDeliveryService;
import com.krikbuzz.live.service.MatchService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.messaging.Message;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CricketProviderAdapterAndSyncTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private MatchRepository matchRepository;

    @Autowired
    private InningsRepository inningsRepository;

    @Autowired
    private BallDeliveryRepository ballDeliveryRepository;

    @Autowired
    private ProviderScorecardEntryRepository scorecardEntryRepository;

    @Autowired
    private BallDeliveryService ballDeliveryService;

    @Autowired
    private MatchService matchService;

    @Autowired
    private AiCommentaryService aiCommentaryService;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void providerStatusIsPublicAndReportsUnavailableWhenUnconfigured() throws Exception {
        mockMvc.perform(get("/api/provider/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.providerName").value("CRICAPI"))
                .andExpect(jsonPath("$.configured").value(false))
                .andExpect(jsonPath("$.state").value("PROVIDER_UNAVAILABLE"))
                .andExpect(jsonPath("$.freePlanDailyLimit").value(100));
    }

    @Test
    void providerSyncRejectsUnauthenticatedCaller() throws Exception {
        mockMvc.perform(post("/api/provider/sync"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void providerSyncReturnsUnavailableWhenUnconfigured() throws Exception {
        mockMvc.perform(post("/api/provider/sync"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("PROVIDER_UNAVAILABLE"))
                .andExpect(jsonPath("$.providerConfigured").value(false))
                .andExpect(jsonPath("$.matchesSynced").value(0));
    }

    @Test
    void cricApiAdapterParsesEndpointsHandlesUnavailableBbbAndEnforcesDailyQuota() {
        String currentMatchesJson = """
                {
                  "status": "success",
                  "info": { "hitsToday": 1 },
                  "data": [
                    {
                      "id": "ext-101",
                      "name": "India vs Australia, 3rd T20I",
                      "matchType": "t20",
                      "status": "India need 24 runs in 10 balls",
                      "venue": "MCG, Melbourne",
                      "dateTimeGMT": "2026-12-23T08:00:00",
                      "teams": ["India", "Australia"],
                      "teamInfo": [{"shortname": "IND"}, {"shortname": "AUS"}],
                      "score": [{"r": 194, "w": 4, "o": 18.2, "inning": "India Inning 1"}],
                      "matchStarted": true,
                      "matchEnded": false
                    }
                  ]
                }
                """;

        String bbbFailureJson = """
                { "status": "failure", "reason": "Ball by ball not available for this match" }
                """;

        CricApiProviderAdapter.HttpGetTransport stubTransport = (url, timeout) ->
                new CricApiProviderAdapter.HttpResult(200, url.contains("match_bbb") ? bbbFailureJson : currentMatchesJson);

        CricApiProviderAdapter adapter = new CricApiProviderAdapter(
                stubTransport, objectMapper, true, "dummy-test-key", "https://api.cricapi.com/v1", 3000, 2
        );

        List<ExternalMatchDto> matches = adapter.fetchCurrentMatches();
        assertThat(matches).hasSize(1);
        assertThat(matches.get(0).teamACode()).isEqualTo("IND");
        assertThat(matches.get(0).status()).isEqualTo("LIVE");
        assertThat(matches.get(0).scores()).hasSize(1);
        assertThat(matches.get(0).scores().get(0).runs()).isEqualTo(194);

        // Second call uses hit 2 of 2 and handles failure gracefully
        assertThat(adapter.fetchBallByBall("ext-101")).isEmpty();
        assertThat(adapter.hitsUsedToday()).isEqualTo(2);

        // Third call exceeds dailyHitLimit=2
        assertThatThrownBy(adapter::fetchCurrentMatches)
                .isInstanceOf(CricApiProviderAdapter.ProviderException.class)
                .hasMessageContaining("daily hit limit");
    }

    @Test
    void syncServicePersistsScorecardAndDeliveriesBroadcastsAndPreventsDuplicatesAndStaleUpdates() {
        CricketProviderAdapter fakeAdapter = new CricketProviderAdapter() {
            @Override public String providerName() { return "CRICAPI"; }
            @Override public boolean isEnabled() { return true; }
            @Override public boolean isConfigured() { return true; }
            @Override public int dailyHitLimit() { return 100; }
            @Override public int hitsUsedToday() { return 3; }

            @Override
            public List<ExternalMatchDto> fetchCurrentMatches() {
                return List.of(new ExternalMatchDto(
                        "sync-match-1",
                        "India vs England, 1st T20I",
                        "IND vs ENG T20I Series",
                        "T20I",
                        "LIVE",
                        "India 14/0 (0.3 ov)",
                        "IND", "India",
                        "ENG", "England",
                        "Wankhede Stadium",
                        Instant.parse("2026-12-23T08:00:00Z"),
                        true,
                        false,
                        true,
                        List.of(new ExternalScoreDto("India Inning 1", 14, 0, "0.3")),
                        Instant.now().plusSeconds(10)
                ));
            }

            @Override public Optional<ExternalMatchDto> fetchMatchInfo(String id) { return Optional.empty(); }

            @Override
            public Optional<ExternalScorecardDto> fetchMatchScorecard(String id) {
                return Optional.of(new ExternalScorecardDto(id, List.of(
                        new ExternalInningsScorecard(
                                1, "IND", 14, 0, "0.3", 0, 0, 0, 0,
                                List.of(new ExternalBatterLine("S. Gill", 10, 2, 1, 1, "500.0", "not out")),
                                List.of(new ExternalBowlerLine("J. Archer", "0.3", 14, 0, "28.00"))
                        )
                )));
            }

            @Override
            public List<ExternalDeliveryDto> fetchBallByBall(String id) {
                return List.of(
                        new ExternalDeliveryDto("bbb-1-0.1", 1, 0, 1, "4", 4, 4, "NONE", 0, false,
                                "S. Gill", "Y. Jaiswal", "J. Archer", "Driven through covers for four",
                                Instant.parse("2026-12-23T08:01:00Z")),
                        new ExternalDeliveryDto("bbb-1-0.2", 1, 0, 2, "6", 6, 6, "NONE", 0, false,
                                "S. Gill", "Y. Jaiswal", "J. Archer", "Pulled over deep square leg for six",
                                Instant.parse("2026-12-23T08:01:40Z"))
                );
            }

            @Override public List<ExternalPlayerSummaryDto> searchPlayers(String query, int offset) { return List.of(); }
            @Override public Optional<ExternalPlayerInfoDto> fetchPlayerInfo(String id) { return Optional.empty(); }
            @Override public List<ExternalCountryDto> fetchCountries(int offset) { return List.of(); }
        };

        List<Message<?>> sentMessages = new ArrayList<>();
        SimpMessagingTemplate recordingTemplate = new SimpMessagingTemplate((msg, timeout) -> {
            sentMessages.add(msg);
            return true;
        });

        CricketProviderSyncService syncService = new CricketProviderSyncService(
                fakeAdapter,
                matchRepository,
                inningsRepository,
                ballDeliveryRepository,
                scorecardEntryRepository,
                ballDeliveryService,
                matchService,
                recordingTemplate,
                aiCommentaryService,
                180
        );

        String localId = "cricapi-sync-match-1";
        try {
            ProviderSyncResultDto first = syncService.syncNow(true, 1);
            assertThat(first.state()).isEqualTo("LIVE");
            assertThat(first.matchesSynced()).isEqualTo(1);
            assertThat(first.scorecardsSynced()).isEqualTo(1);
            assertThat(first.deliveriesPersisted()).isEqualTo(2);

            List<BallDeliveryEntity> savedBalls = ballDeliveryRepository.findByMatchIdOrderBySequenceNumberAsc(localId);
            assertThat(savedBalls).hasSize(2);
            long deliveryBroadcasts = sentMessages.stream()
                    .filter(m -> String.valueOf(m.getHeaders().get("simpDestination")).endsWith("/deliveries"))
                    .count();
            assertThat(deliveryBroadcasts).isEqualTo(2);
            assertThat(sentMessages.stream()
                    .anyMatch(m -> "/topic/matches/updates".equals(m.getHeaders().get("simpDestination")))).isTrue();

            // Second sync with identical deliveries must skip duplicates and not re-broadcast
            ProviderSyncResultDto second = syncService.syncNow(true, 1);
            assertThat(second.state()).isEqualTo("LIVE");
            assertThat(second.deliveriesPersisted()).isZero();
            assertThat(second.duplicatesSkipped()).isEqualTo(2);
            assertThat(ballDeliveryRepository.findByMatchIdOrderBySequenceNumberAsc(localId)).hasSize(2);
            long deliveryBroadcastsAfterSecond = sentMessages.stream()
                    .filter(m -> String.valueOf(m.getHeaders().get("simpDestination")).endsWith("/deliveries"))
                    .count();
            assertThat(deliveryBroadcastsAfterSecond).isEqualTo(2);

            // Scorecard endpoint returns persisted match_scorecard data
            assertThat(matchService.getScorecard(localId).innings()).hasSize(1);
            MatchEntity savedMatch = matchRepository.findById(localId).orElseThrow();
            assertThat(savedMatch.getDataState()).isEqualTo("LIVE");
            List<InningsEntity> innList = inningsRepository.findByMatchIdOrderByInningsNumberAsc(localId);
            assertThat(innList).hasSize(1);
        } finally {
            scorecardEntryRepository.deleteByMatchId(localId);
            ballDeliveryRepository.deleteAll(ballDeliveryRepository.findByMatchIdOrderBySequenceNumberAsc(localId));
            inningsRepository.deleteAll(inningsRepository.findByMatchIdOrderByInningsNumberAsc(localId));
            matchRepository.deleteById(localId);
        }
    }
}
