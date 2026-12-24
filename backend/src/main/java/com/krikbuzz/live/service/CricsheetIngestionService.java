package com.krikbuzz.live.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.live.entity.PlayerEntity;
import com.krikbuzz.live.entity.PlayerFormatStatEntity;
import com.krikbuzz.live.entity.PlayerMatchPerformanceEntity;
import com.krikbuzz.live.repository.PlayerFormatStatRepository;
import com.krikbuzz.live.repository.PlayerMatchPerformanceRepository;
import com.krikbuzz.live.repository.PlayerRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@Service
public class CricsheetIngestionService {

    private static final Logger log = LoggerFactory.getLogger(CricsheetIngestionService.class);

    public record CricsheetImportResult(
            int matchesImported,
            int playersUpdated,
            int performancesInserted,
            String source,
            String attribution
    ) {}

    private final ObjectMapper objectMapper;
    private final PlayerRepository playerRepository;
    private final PlayerFormatStatRepository statRepository;
    private final PlayerMatchPerformanceRepository performanceRepository;

    public CricsheetIngestionService(
            ObjectMapper objectMapper,
            PlayerRepository playerRepository,
            PlayerFormatStatRepository statRepository,
            PlayerMatchPerformanceRepository performanceRepository
    ) {
        this.objectMapper = objectMapper;
        this.playerRepository = playerRepository;
        this.statRepository = statRepository;
        this.performanceRepository = performanceRepository;
    }

    @Transactional
    public CricsheetImportResult importFromOfficialZips(int maxMatchesPerFormat) {
        int limit = Math.max(1, Math.min(20, maxMatchesPerFormat));
        List<String> zips = List.of(
                "https://cricsheet.org/downloads/recently_played_7_json.zip"
        );

        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();

        int totalMatches = 0;
        int totalPerfs = 0;
        Set<String> touchedPlayers = new LinkedHashSet<>();

        for (String url : zips) {
            try {
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(url))
                        .timeout(Duration.ofSeconds(30))
                        .GET()
                        .build();
                HttpResponse<InputStream> resp = client.send(req, HttpResponse.BodyHandlers.ofInputStream());
                if (resp.statusCode() != 200) {
                    log.warn("Cricsheet download {} returned HTTP {}", url, resp.statusCode());
                    continue;
                }

                // Keep a sliding window of the latest `limit` JSON files in the zip
                ArrayDeque<Map.Entry<String, byte[]>> recentEntries = new ArrayDeque<>(limit + 1);
                try (ZipInputStream zis = new ZipInputStream(resp.body())) {
                    ZipEntry entry;
                    while ((entry = zis.getNextEntry()) != null) {
                        if (entry.isDirectory() || !entry.getName().endsWith(".json")) continue;
                        ByteArrayOutputStream baos = new ByteArrayOutputStream();
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = zis.read(buf)) > 0) {
                            baos.write(buf, 0, n);
                        }
                        if (recentEntries.size() >= limit) {
                            recentEntries.removeFirst();
                        }
                        recentEntries.addLast(Map.entry(entry.getName(), baos.toByteArray()));
                    }
                }

                String defaultFormat = url.contains("tests_") ? "TEST"
                        : url.contains("odis_") ? "ODI"
                        : url.contains("ipl_") ? "IPL" : "T20I";

                for (Map.Entry<String, byte[]> item : recentEntries) {
                    String extMatchId = item.getKey().replace(".json", "");
                    String json = new String(item.getValue(), StandardCharsets.UTF_8);
                    ImportMatchOutcome out = ingestSingleMatchJson(extMatchId, json, defaultFormat, touchedPlayers);
                    if (out.imported) {
                        totalMatches++;
                        totalPerfs += out.performancesInserted;
                    }
                }
            } catch (Exception ex) {
                log.warn("Failed Cricsheet zip import from {}: {}", url, ex.getMessage());
            }
        }

        for (String playerId : touchedPlayers) {
            recomputePlayerFormatStats(playerId);
        }

        return new CricsheetImportResult(
                totalMatches,
                touchedPlayers.size(),
                totalPerfs,
                "CRICSHEET",
                "Data sourced from Cricsheet (cricsheet.org) under ODC-By"
        );
    }

    @Transactional
    public CricsheetImportResult importMatchJsonBatch(List<Map.Entry<String, String>> matchesJson, String defaultFormat) {
        int totalMatches = 0;
        int totalPerfs = 0;
        Set<String> touchedPlayers = new LinkedHashSet<>();

        for (Map.Entry<String, String> item : matchesJson) {
            ImportMatchOutcome out = ingestSingleMatchJson(item.getKey(), item.getValue(), defaultFormat, touchedPlayers);
            if (out.imported) {
                totalMatches++;
                totalPerfs += out.performancesInserted;
            }
        }
        for (String playerId : touchedPlayers) {
            recomputePlayerFormatStats(playerId);
        }
        return new CricsheetImportResult(
                totalMatches,
                touchedPlayers.size(),
                totalPerfs,
                "CRICSHEET",
                "Data sourced from Cricsheet (cricsheet.org) under ODC-By"
        );
    }

    private ImportMatchOutcome ingestSingleMatchJson(
            String extMatchId,
            String rawJson,
            String fallbackFormat,
            Set<String> touchedPlayers
    ) {
        try {
            JsonNode root = objectMapper.readTree(rawJson);
            JsonNode info = root.path("info");
            if (info.isMissingNode()) return new ImportMatchOutcome(false, 0);

            String matchDate = info.path("dates").isArray() && info.path("dates").size() > 0
                    ? info.path("dates").get(0).asText("2025-01-01")
                    : "2025-01-01";
            String tournament = info.path("event").path("name").asText(info.path("match_type").asText("Cricket Match"));
            String rawType = info.path("match_type").asText("").toUpperCase(Locale.ROOT);
            String format = switch (rawType) {
                case "TEST" -> "TEST";
                case "ODI" -> "ODI";
                case "T20" -> tournament.toLowerCase(Locale.ROOT).contains("indian premier league") ? "IPL" : fallbackFormat;
                default -> fallbackFormat;
            };

            List<String> teams = new ArrayList<>();
            for (JsonNode t : info.path("teams")) {
                teams.add(t.asText());
            }
            if (teams.size() < 2) return new ImportMatchOutcome(false, 0);

            String resultText = buildOutcomeText(info.path("outcome"));
            Set<String> pomNames = new HashSet<>();
            for (JsonNode pom : info.path("player_of_match")) {
                pomNames.add(pom.asText());
            }

            Map<String, String> registryPeople = new HashMap<>();
            JsonNode reg = info.path("registry").path("people");
            if (reg.isObject()) {
                Iterator<Map.Entry<String, JsonNode>> fields = reg.fields();
                while (fields.hasNext()) {
                    Map.Entry<String, JsonNode> f = fields.next();
                    registryPeople.put(f.getKey(), f.getValue().asText());
                }
            }

            // Map playerName -> teamPlayedFor
            Map<String, String> playerTeamMap = new LinkedHashMap<>();
            JsonNode playersObj = info.path("players");
            if (playersObj.isObject()) {
                Iterator<Map.Entry<String, JsonNode>> fields = playersObj.fields();
                while (fields.hasNext()) {
                    Map.Entry<String, JsonNode> f = fields.next();
                    String teamName = f.getKey();
                    for (JsonNode pn : f.getValue()) {
                        playerTeamMap.put(pn.asText(), teamName);
                    }
                }
            }

            // Accumulate per-player match stats
            Map<String, PlayerMatchAcc> accMap = new LinkedHashMap<>();
            for (String pName : playerTeamMap.keySet()) {
                accMap.put(pName, new PlayerMatchAcc(pName));
            }

            for (JsonNode inn : root.path("innings")) {
                Set<String> battedInInn = new HashSet<>();
                Set<String> outInInn = new HashSet<>();

                for (JsonNode over : inn.path("overs")) {
                    for (JsonNode del : over.path("deliveries")) {
                        String batter = del.path("batter").asText("");
                        String bowler = del.path("bowler").asText("");
                        int batRuns = del.path("runs").path("batter").asInt(0);
                        int totalRuns = del.path("runs").path("total").asInt(0);
                        JsonNode extras = del.path("extras");
                        boolean isWide = extras.has("wides");
                        boolean isNoBall = extras.has("noballs");
                        boolean isBye = extras.has("byes") || extras.has("legbyes");

                        if (!batter.isBlank()) {
                            PlayerMatchAcc ba = accMap.computeIfAbsent(batter, PlayerMatchAcc::new);
                            battedInInn.add(batter);
                            ba.runsScored += batRuns;
                            if (!isWide) ba.ballsFaced += 1;
                            if (batRuns == 4) ba.fours += 1;
                            if (batRuns == 6) ba.sixes += 1;
                        }

                        if (!bowler.isBlank()) {
                            PlayerMatchAcc bwa = accMap.computeIfAbsent(bowler, PlayerMatchAcc::new);
                            if (!isWide && !isNoBall) bwa.bowlBalls += 1;
                            if (!isBye) bwa.runsConceded += totalRuns;
                        }

                        for (JsonNode w : del.path("wickets")) {
                            String kind = w.path("kind").asText("").toLowerCase(Locale.ROOT);
                            String outPlayer = w.path("player_out").asText("");
                            if (!outPlayer.isBlank()) outInInn.add(outPlayer);
                            boolean bowlerCredit = !kind.contains("run out") && !kind.contains("retired") && !kind.contains("obstructing");
                            if (bowlerCredit && !bowler.isBlank()) {
                                accMap.computeIfAbsent(bowler, PlayerMatchAcc::new).wicketsTaken += 1;
                            }
                            for (JsonNode fld : w.path("fielders")) {
                                String fn = fld.path("name").asText("");
                                if (fn.isBlank()) continue;
                                PlayerMatchAcc fa = accMap.computeIfAbsent(fn, PlayerMatchAcc::new);
                                if (kind.contains("caught")) fa.catches += 1;
                                else if (kind.contains("stumped")) fa.stumpings += 1;
                                else if (kind.contains("run out")) fa.runOuts += 1;
                            }
                        }
                    }
                }

                for (String b : battedInInn) {
                    PlayerMatchAcc ba = accMap.get(b);
                    if (ba != null) {
                        ba.batInnings += 1;
                        if (!outInInn.contains(b)) {
                            ba.notOut = true;
                        }
                    }
                }
            }

            int inserted = 0;
            Instant now = Instant.now();
            for (PlayerMatchAcc acc : accMap.values()) {
                String csId = registryPeople.get(acc.name);
                if (csId == null || csId.isBlank()) continue;
                String teamPlayed = playerTeamMap.getOrDefault(acc.name, teams.get(0));
                String opponent = teams.get(0).equals(teamPlayed) ? teams.get(1) : teams.get(0);

                PlayerEntity player = resolveOrCreatePlayer(csId, acc.name, teamPlayed, format, now);
                if (performanceRepository.existsByPlayerIdAndExternalMatchId(player.getId(), extMatchId)) {
                    continue;
                }

                PlayerMatchPerformanceEntity perf = new PlayerMatchPerformanceEntity();
                perf.setPlayerId(player.getId());
                perf.setExternalMatchId(extMatchId);
                perf.setMatchDate(matchDate);
                perf.setFormat(format);
                perf.setTournament(truncate(tournament, 200));
                perf.setTeamPlayedFor(truncate(teamPlayed, 100));
                perf.setOpponent(truncate(opponent, 100));
                perf.setResultText(truncate(resultText, 250));
                perf.setPlayerOfMatch(pomNames.contains(acc.name));
                perf.setBatInnings(acc.batInnings);
                perf.setRunsScored(acc.runsScored);
                perf.setBallsFaced(acc.ballsFaced);
                perf.setFours(acc.fours);
                perf.setSixes(acc.sixes);
                perf.setNotOut(acc.notOut);
                perf.setBowlBalls(acc.bowlBalls);
                perf.setRunsConceded(acc.runsConceded);
                perf.setWicketsTaken(acc.wicketsTaken);
                perf.setCatches(acc.catches);
                perf.setStumpings(acc.stumpings);
                perf.setRunOuts(acc.runOuts);
                performanceRepository.save(perf);

                touchedPlayers.add(player.getId());
                inserted++;
            }

            return new ImportMatchOutcome(true, inserted);
        } catch (Exception ex) {
            log.debug("Skipped Cricsheet match {}: {}", extMatchId, ex.getMessage());
            return new ImportMatchOutcome(false, 0);
        }
    }

    private PlayerEntity resolveOrCreatePlayer(
            String cricsheetId,
            String name,
            String teamName,
            String format,
            Instant now
    ) {
        Optional<PlayerEntity> byCs = playerRepository.findByCricsheetId(cricsheetId);
        if (byCs.isPresent()) {
            PlayerEntity p = byCs.get();
            p.setCurrentTeam(truncate(teamName, 100));
            return playerRepository.save(p);
        }

        Optional<PlayerEntity> byName = playerRepository.findFirstByNameIgnoreCase(name);
        if (byName.isPresent()) {
            PlayerEntity p = byName.get();
            p.setCricsheetId(cricsheetId);
            if ("CRICAPI".equals(p.getDataSource())) {
                p.setDataSource("HYBRID");
            }
            p.setDataState("LIVE");
            p.setCurrentTeam(truncate(teamName, 100));
            return playerRepository.save(p);
        }

        PlayerEntity entity = new PlayerEntity();
        entity.setId("cs-" + cricsheetId);
        entity.setCricsheetId(cricsheetId);
        entity.setDataSource("CRICSHEET");
        entity.setName(truncate(name, 120));
        entity.setCountry("IPL".equals(format) ? "Cricket League" : truncate(teamName, 80));
        entity.setCurrentTeam(truncate(teamName, 100));
        entity.setDataState("LIVE");
        entity.setLastSyncedAt(now);
        return playerRepository.save(entity);
    }

    private void recomputePlayerFormatStats(String playerId) {
        List<PlayerMatchPerformanceEntity> perfs = performanceRepository.findByPlayerIdOrderByMatchDateDesc(playerId);
        if (perfs.isEmpty()) return;

        Map<String, List<PlayerMatchPerformanceEntity>> byFormat = new LinkedHashMap<>();
        for (PlayerMatchPerformanceEntity p : perfs) {
            byFormat.computeIfAbsent(p.getFormat(), k -> new ArrayList<>()).add(p);
        }

        statRepository.deleteByPlayerId(playerId);

        for (Map.Entry<String, List<PlayerMatchPerformanceEntity>> entry : byFormat.entrySet()) {
            String format = entry.getKey();
            List<PlayerMatchPerformanceEntity> list = entry.getValue();

            int matches = list.size();
            int batInn = 0, runs = 0, balls = 0, fours = 0, sixes = 0, notOuts = 0, fifties = 0, hundreds = 0, hs = 0;
            boolean hsNotOut = false;

            int bowlInn = 0, bowlBalls = 0, bowlRuns = 0, wkts = 0, fourW = 0, fiveW = 0, bestW = -1, bestR = 999;
            int catches = 0, stumpings = 0, runOuts = 0;

            for (PlayerMatchPerformanceEntity p : list) {
                if (p.getBatInnings() > 0) {
                    batInn += p.getBatInnings();
                    runs += p.getRunsScored();
                    balls += p.getBallsFaced();
                    fours += p.getFours();
                    sixes += p.getSixes();
                    if (p.isNotOut()) notOuts++;
                    if (p.getRunsScored() >= 100) hundreds++;
                    else if (p.getRunsScored() >= 50) fifties++;
                    if (p.getRunsScored() > hs || (p.getRunsScored() == hs && p.isNotOut())) {
                        hs = p.getRunsScored();
                        hsNotOut = p.isNotOut();
                    }
                }
                if (p.getBowlBalls() > 0) {
                    bowlInn++;
                    bowlBalls += p.getBowlBalls();
                    bowlRuns += p.getRunsConceded();
                    wkts += p.getWicketsTaken();
                    if (p.getWicketsTaken() >= 5) fiveW++;
                    else if (p.getWicketsTaken() >= 4) fourW++;
                    if (p.getWicketsTaken() > bestW || (p.getWicketsTaken() == bestW && p.getRunsConceded() < bestR)) {
                        bestW = p.getWicketsTaken();
                        bestR = p.getRunsConceded();
                    }
                }
                catches += p.getCatches();
                stumpings += p.getStumpings();
                runOuts += p.getRunOuts();
            }

            if (batInn > 0) {
                int dismissals = Math.max(1, batInn - notOuts);
                String avg = (batInn == notOuts) ? String.format(Locale.US, "%.2f", (double) runs) : String.format(Locale.US, "%.2f", (double) runs / dismissals);
                String sr = balls > 0 ? String.format(Locale.US, "%.2f", (runs * 100.0) / balls) : "0.00";
                PlayerFormatStatEntity bat = new PlayerFormatStatEntity();
                bat.setPlayerId(playerId);
                bat.setFormat(format);
                bat.setStatGroup("BATTING");
                bat.setMatches(matches);
                bat.setInnings(batInn);
                bat.setRuns(runs);
                bat.setAverage(avg);
                bat.setStrikeRate(sr);
                bat.setHighestScore(hs + (hsNotOut ? "*" : ""));
                bat.setFifties(fifties);
                bat.setHundreds(hundreds);
                bat.setFours(fours);
                bat.setSixes(sixes);
                bat.setCatches(catches);
                bat.setStumpings(stumpings);
                bat.setRunOuts(runOuts);
                statRepository.save(bat);
            }

            if (bowlInn > 0) {
                String overs = (bowlBalls / 6) + "." + (bowlBalls % 6);
                String econ = bowlBalls > 0 ? String.format(Locale.US, "%.2f", (bowlRuns * 6.0) / bowlBalls) : "0.00";
                String bAvg = wkts > 0 ? String.format(Locale.US, "%.2f", (double) bowlRuns / wkts) : "—";
                String bSr = wkts > 0 ? String.format(Locale.US, "%.1f", (double) bowlBalls / wkts) : "—";
                PlayerFormatStatEntity bowl = new PlayerFormatStatEntity();
                bowl.setPlayerId(playerId);
                bowl.setFormat(format);
                bowl.setStatGroup("BOWLING");
                bowl.setMatches(matches);
                bowl.setInnings(bowlInn);
                bowl.setOvers(overs);
                bowl.setRuns(bowlRuns);
                bowl.setWickets(wkts);
                bowl.setAverage(bAvg);
                bowl.setEconomy(econ);
                bowl.setBowlingStrikeRate(bSr);
                bowl.setBestFigures(bestW >= 0 ? bestW + "/" + bestR : "—");
                bowl.setFourWickets(fourW);
                bowl.setFiveWickets(fiveW);
                statRepository.save(bowl);
            }
        }
    }

    private static String buildOutcomeText(JsonNode outcome) {
        if (outcome == null || outcome.isMissingNode()) return "Completed";
        if (outcome.has("winner")) {
            String winner = outcome.path("winner").asText();
            JsonNode by = outcome.path("by");
            if (by.has("runs")) return winner + " won by " + by.get("runs").asInt() + " runs";
            if (by.has("wickets")) return winner + " won by " + by.get("wickets").asInt() + " wickets";
            return winner + " won";
        }
        return outcome.path("result").asText("Completed");
    }

    private static String truncate(String val, int maxLen) {
        if (val == null) return null;
        return val.length() <= maxLen ? val : val.substring(0, maxLen);
    }

    private static final class PlayerMatchAcc {
        final String name;
        int batInnings, runsScored, ballsFaced, fours, sixes;
        boolean notOut;
        int bowlBalls, runsConceded, wicketsTaken;
        int catches, stumpings, runOuts;

        PlayerMatchAcc(String name) {
            this.name = name;
        }
    }

    private record ImportMatchOutcome(boolean imported, int performancesInserted) {}
}
