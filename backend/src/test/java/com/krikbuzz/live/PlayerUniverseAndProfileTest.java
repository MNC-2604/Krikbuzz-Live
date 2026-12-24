package com.krikbuzz.live;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.live.entity.MatchEntity;
import com.krikbuzz.live.entity.PlayerEntity;
import com.krikbuzz.live.entity.PlayerFormatStatEntity;
import com.krikbuzz.live.entity.ProviderScorecardEntryEntity;
import com.krikbuzz.live.provider.CricApiProviderAdapter;
import com.krikbuzz.live.provider.CricketProviderDtos.ExternalPlayerInfoDto;
import com.krikbuzz.live.repository.MatchRepository;
import com.krikbuzz.live.repository.PlayerFormatStatRepository;
import com.krikbuzz.live.repository.PlayerMatchPerformanceRepository;
import com.krikbuzz.live.repository.PlayerRepository;
import com.krikbuzz.live.repository.ProviderScorecardEntryRepository;
import com.krikbuzz.live.service.CricsheetIngestionService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PlayerUniverseAndProfileTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private PlayerRepository playerRepository;

    @Autowired
    private PlayerFormatStatRepository statRepository;

    @Autowired
    private MatchRepository matchRepository;

    @Autowired
    private ProviderScorecardEntryRepository scorecardEntryRepository;

    @Autowired
    private PlayerMatchPerformanceRepository performanceRepository;

    @Autowired
    private CricsheetIngestionService cricsheetIngestionService;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void playerDirectoryAndProfileReturnFormatStatsMatchHistoryAndHonestAvailability() throws Exception {
        String pid = "cricapi-test-player-1";
        String mid = "cricapi-test-match-p1";

        try {
            PlayerEntity player = new PlayerEntity();
            player.setId(pid);
            player.setExternalProvider("CRICAPI");
            player.setExternalPlayerId("test-player-1");
            player.setName("Virat Kohli");
            player.setCountry("India");
            player.setRole("Batter");
            player.setBattingStyle("Right Handed Bat");
            player.setBowlingStyle("Right-arm medium");
            player.setDataState("LIVE");
            player.setLastSyncedAt(Instant.now());
            playerRepository.save(player);

            PlayerFormatStatEntity odiBat = new PlayerFormatStatEntity();
            odiBat.setPlayerId(pid);
            odiBat.setFormat("ODI");
            odiBat.setStatGroup("BATTING");
            odiBat.setMatches(295);
            odiBat.setInnings(283);
            odiBat.setRuns(13906);
            odiBat.setAverage("58.18");
            odiBat.setStrikeRate("93.54");
            odiBat.setHighestScore("183");
            odiBat.setFifties(72);
            odiBat.setHundreds(50);
            odiBat.setFours(1302);
            odiBat.setSixes(152);
            statRepository.save(odiBat);

            MatchEntity match = new MatchEntity();
            match.setId(mid);
            match.setSeries("IND vs AUS ODI");
            match.setFormat("ODI");
            match.setCategory("International");
            match.setStatus("RESULT");
            match.setTeamACode("IND");
            match.setTeamAName("India");
            match.setTeamBCode("AUS");
            match.setTeamBName("Australia");
            match.setStartTime(Instant.parse("2026-12-20T09:00:00Z"));
            match.setProviderMessage("India won by 6 wickets");
            matchRepository.save(match);

            ProviderScorecardEntryEntity sc = new ProviderScorecardEntryEntity();
            sc.setMatchId(mid);
            sc.setInningsNumber(1);
            sc.setEntryType("BATTER");
            sc.setPlayerName("Virat Kohli");
            sc.setRuns(84);
            sc.setBalls(76);
            sc.setFours(8);
            sc.setSixes(1);
            sc.setStrikeRate("110.5");
            sc.setSortOrder(0);
            scorecardEntryRepository.save(sc);

            // Filter by country and format
            mockMvc.perform(get("/api/players?search=Virat&country=India&format=ODI"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[0].id").value(pid))
                    .andExpect(jsonPath("$[0].totalRuns").value(13906));

            // Full profile with format stats + derived scorecard match history + honest unavailable flags
            mockMvc.perform(get("/api/players/" + pid))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.name").value("Virat Kohli"))
                    .andExpect(jsonPath("$.formatStats[0].format").value("ODI"))
                    .andExpect(jsonPath("$.formatStats[0].runs").value(13906))
                    .andExpect(jsonPath("$.matchHistory[0].matchId").value(mid))
                    .andExpect(jsonPath("$.matchHistory[0].opponent").value("IND vs AUS"))
                    .andExpect(jsonPath("$.availability.formatStatsAvailable").value(true))
                    .andExpect(jsonPath("$.availability.syncedMatchAppearances").value(1))
                    .andExpect(jsonPath("$.availability.awardsAvailable").value(false));
        } finally {
            scorecardEntryRepository.deleteByMatchId(mid);
            matchRepository.deleteById(mid);
            statRepository.deleteByPlayerId(pid);
            playerRepository.deleteById(pid);
        }
    }

    @Test
    void missingPlayerReturnsNotFound() throws Exception {
        mockMvc.perform(get("/api/players/nonexistent-player-xyz"))
                .andExpect(status().isNotFound());
    }

    @Test
    void cricApiPlayerInfoParsesFormatStatsSafely() {
        String playerInfoJson = """
                {
                  "status": "success",
                  "data": {
                    "id": "p-999",
                    "name": "Sample Real Player",
                    "country": "India",
                    "role": "Batsman",
                    "battingStyle": "Right Handed Bat",
                    "bowlingStyle": "Right-arm offbreak",
                    "playerImg": "https://example.com/p.png",
                    "stats": [
                      { "fn": "batting", "matchtype": "test", "stat": "m", "value": "115" },
                      { "fn": "batting", "matchtype": "test", "stat": "runs", "value": "9000" },
                      { "fn": "batting", "matchtype": "ipl", "stat": "runs", "value": "8004" }
                    ]
                  }
                }
                """;

        CricApiProviderAdapter adapter = new CricApiProviderAdapter(
                (url, timeout) -> new CricApiProviderAdapter.HttpResult(200, playerInfoJson),
                objectMapper,
                true,
                "dummy-key",
                "https://api.cricapi.com/v1",
                3000,
                100
        );

        Optional<ExternalPlayerInfoDto> res = adapter.fetchPlayerInfo("p-999");
        assertThat(res).isPresent();
        assertThat(res.get().formatStats()).hasSize(2);
        assertThat(res.get().formatStats().get(0).format()).isEqualTo("TEST");
        assertThat(res.get().formatStats().get(0).runs()).isEqualTo(9000);
        assertThat(res.get().formatStats().get(1).format()).isEqualTo("IPL");
    }

    @Test
    void cricsheetIngestionNormalizesIdentityAggregatesStatsAndPopulatesCareerHistory() throws Exception {
        String sampleMatchJson = """
                {
                  "info": {
                    "dates": ["2025-03-22"],
                    "match_type": "T20",
                    "event": { "name": "Indian Premier League" },
                    "teams": ["Royal Challengers Bengaluru", "Chennai Super Kings"],
                    "outcome": { "winner": "Royal Challengers Bengaluru", "by": { "runs": 12 } },
                    "player_of_match": ["V Kohli"],
                    "players": {
                      "Royal Challengers Bengaluru": ["V Kohli"],
                      "Chennai Super Kings": ["RA Jadeja"]
                    },
                    "registry": {
                      "people": {
                        "V Kohli": "ba607b88",
                        "RA Jadeja": "012345ab"
                      }
                    }
                  },
                  "innings": [
                    {
                      "team": "Royal Challengers Bengaluru",
                      "overs": [
                        {
                          "over": 0,
                          "deliveries": [
                            { "batter": "V Kohli", "bowler": "RA Jadeja", "runs": { "batter": 6, "extras": 0, "total": 6 } },
                            { "batter": "V Kohli", "bowler": "RA Jadeja", "runs": { "batter": 4, "extras": 0, "total": 4 } }
                          ]
                        }
                      ]
                    }
                  ]
                }
                """;

        try {
            var res = cricsheetIngestionService.importMatchJsonBatch(
                    java.util.List.of(java.util.Map.entry("cs-match-99", sampleMatchJson)),
                    "T20I"
            );
            assertThat(res.matchesImported()).isEqualTo(1);
            assertThat(res.performancesInserted()).isEqualTo(2);

            mockMvc.perform(get("/api/players/cs-ba607b88"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.name").value("V Kohli"))
                    .andExpect(jsonPath("$.dataSource").value("CRICSHEET"))
                    .andExpect(jsonPath("$.playerOfMatchAwards").value(1))
                    .andExpect(jsonPath("$.teamsRepresented[0].team").value("Royal Challengers Bengaluru"))
                    .andExpect(jsonPath("$.formatStats[0].format").value("IPL"))
                    .andExpect(jsonPath("$.formatStats[0].runs").value(10))
                    .andExpect(jsonPath("$.matchHistory[0].matchId").value("cs-match-99"));

            mockMvc.perform(post("/api/players/cs-ba607b88/ai-intelligence"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.playerName").value("V Kohli"))
                    .andExpect(jsonPath("$.aiGenerated").value(false))
                    .andExpect(jsonPath("$.source").value("rule-based-fallback"))
                    .andExpect(jsonPath("$.contextUsed").isArray());
        } finally {
            performanceRepository.deleteByPlayerId("cs-ba607b88");
            performanceRepository.deleteByPlayerId("cs-012345ab");
            statRepository.deleteByPlayerId("cs-ba607b88");
            statRepository.deleteByPlayerId("cs-012345ab");
            playerRepository.deleteById("cs-ba607b88");
            playerRepository.deleteById("cs-012345ab");
        }
    }

    @Test
    void internationalPlayersEndpointFiltersAndPaginates() throws Exception {
        String ausId = "cs-intl-aus-1";
        String engId = "cs-intl-eng-1";
        try {
            PlayerEntity aus = new PlayerEntity();
            aus.setId(ausId);
            aus.setName("SPD Smith");
            aus.setFullName("Steve Smith");
            aus.setCountry("Australia");
            aus.setRole("Batter");
            aus.setInternational(true);
            aus.setGender("Men");
            aus.setActiveStatus("RECENTLY_ACTIVE");
            aus.setCachedFormats("TEST,ODI,T20I");
            aus.setCachedTotalMatches(320);
            aus.setCachedTotalRuns(16500);
            aus.setDataSource("CRICSHEET");
            aus.setDataState("LIVE");
            playerRepository.save(aus);

            PlayerEntity eng = new PlayerEntity();
            eng.setId(engId);
            eng.setName("JE Root");
            eng.setFullName("Joe Root");
            eng.setCountry("England");
            eng.setRole("Batter");
            eng.setInternational(true);
            eng.setGender("Men");
            eng.setActiveStatus("HISTORICAL");
            eng.setCachedFormats("TEST,ODI");
            eng.setCachedTotalMatches(310);
            eng.setCachedTotalRuns(18000);
            eng.setDataSource("CRICSHEET");
            eng.setDataState("LIVE");
            playerRepository.save(eng);

            mockMvc.perform(get("/api/players/international?country=Australia&format=TEST&status=RECENTLY_ACTIVE&gender=Men&page=0&size=12"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.totalCount").value(1))
                    .andExpect(jsonPath("$.items[0].id").value(ausId))
                    .andExpect(jsonPath("$.items[0].country").value("Australia"))
                    .andExpect(jsonPath("$.countries[0].country").exists());

            mockMvc.perform(get("/api/players/international?search=Joe Root"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.items[0].id").value(engId));

            mockMvc.perform(post("/api/players/international/sync"))
                    .andExpect(status().isUnauthorized());
        } finally {
            playerRepository.deleteById(ausId);
            playerRepository.deleteById(engId);
        }
    }
}
