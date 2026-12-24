package com.krikbuzz.live.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@Service
public class CricsheetBulkImporter {

    private static final Logger log = LoggerFactory.getLogger(CricsheetBulkImporter.class);
    private static final int BATCH_SIZE = 500;

    public record PeopleImportResult(int totalRowsRead, int playersInserted, int aliasesInserted) {}

    public record ArchiveImportResult(
            String archiveName,
            String status,
            int matchesProcessed,
            int matchesSkipped,
            int matchesFailed,
            int performancesInserted,
            String message
    ) {}

    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;

    public CricsheetBulkImporter(JdbcTemplate jdbcTemplate, ObjectMapper objectMapper) {
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
    }

    public PeopleImportResult importPeopleCsvFromUrl(String csvUrl) {
        try {
            HttpClient client = HttpClient.newBuilder()
                    .connectTimeout(Duration.ofSeconds(15))
                    .followRedirects(HttpClient.Redirect.NORMAL)
                    .build();
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(csvUrl))
                    .timeout(Duration.ofSeconds(30))
                    .GET()
                    .build();
            HttpResponse<InputStream> resp = client.send(req, HttpResponse.BodyHandlers.ofInputStream());
            if (resp.statusCode() != 200) {
                throw new IllegalStateException("people.csv HTTP " + resp.statusCode());
            }
            return importPeopleCsvStream(resp.body());
        } catch (Exception ex) {
            throw new RuntimeException("Failed to import people.csv: " + ex.getMessage(), ex);
        }
    }

    public PeopleImportResult importPeopleCsvStream(InputStream in) throws Exception {
        Set<String> existingPlayerIds = new HashSet<>(
                jdbcTemplate.queryForList("SELECT id FROM players", String.class)
        );
        Set<String> existingAliases = new HashSet<>(
                jdbcTemplate.queryForList("SELECT player_id || '|' || alias_name FROM player_aliases", String.class)
        );

        List<Object[]> playerBatch = new ArrayList<>(BATCH_SIZE);
        List<Object[]> aliasBatch = new ArrayList<>(BATCH_SIZE);
        int totalRows = 0;
        int insertedPlayers = 0;
        int insertedAliases = 0;
        Timestamp nowTs = Timestamp.from(Instant.now());

        try (BufferedReader br = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
            String headerLine = br.readLine();
            if (headerLine == null) return new PeopleImportResult(0, 0, 0);
            String[] headers = parseCsvLine(headerLine);
            Map<String, Integer> colIdx = new HashMap<>();
            for (int i = 0; i < headers.length; i++) {
                colIdx.put(headers[i].trim(), i);
            }
            int idIdx = colIdx.getOrDefault("identifier", 0);
            int nameIdx = colIdx.getOrDefault("name", 1);
            int uniqIdx = colIdx.getOrDefault("unique_name", 2);
            int cricinfoIdx = colIdx.getOrDefault("key_cricinfo", -1);
            int cricbuzzIdx = colIdx.getOrDefault("key_cricbuzz", -1);

            String line;
            while ((line = br.readLine()) != null) {
                if (line.isBlank()) continue;
                totalRows++;
                String[] cols = parseCsvLine(line);
                if (cols.length <= Math.max(idIdx, nameIdx)) continue;

                String identifier = cols[idIdx].trim();
                String name = cols[nameIdx].trim();
                if (identifier.isBlank() || name.isBlank()) continue;

                String uniqueName = (uniqIdx >= 0 && uniqIdx < cols.length && !cols[uniqIdx].isBlank())
                        ? cols[uniqIdx].trim()
                        : name;
                String keyCricinfo = (cricinfoIdx >= 0 && cricinfoIdx < cols.length && !cols[cricinfoIdx].isBlank())
                        ? cols[cricinfoIdx].trim()
                        : null;
                String keyCricbuzz = (cricbuzzIdx >= 0 && cricbuzzIdx < cols.length && !cols[cricbuzzIdx].isBlank())
                        ? cols[cricbuzzIdx].trim()
                        : null;

                String playerId = "cs-" + identifier;
                if (existingPlayerIds.add(playerId)) {
                    playerBatch.add(new Object[]{
                            playerId,
                            identifier,
                            truncate(name, 120),
                            truncate(uniqueName, 120),
                            truncate(keyCricinfo, 40),
                            truncate(keyCricbuzz, 40),
                            "Registered",
                            "LIVE",
                            "CRICSHEET",
                            nowTs
                    });
                    insertedPlayers++;
                }

                if (!uniqueName.equalsIgnoreCase(name)) {
                    String ak = playerId + "|" + truncate(uniqueName, 120);
                    if (existingAliases.add(ak)) {
                        aliasBatch.add(new Object[]{playerId, truncate(uniqueName, 120)});
                        insertedAliases++;
                    }
                }

                if (playerBatch.size() >= BATCH_SIZE) {
                    flushPlayers(playerBatch);
                }
                if (aliasBatch.size() >= BATCH_SIZE) {
                    flushAliases(aliasBatch);
                }
            }
        }

        if (!playerBatch.isEmpty()) flushPlayers(playerBatch);
        if (!aliasBatch.isEmpty()) flushAliases(aliasBatch);
        return new PeopleImportResult(totalRows, insertedPlayers, insertedAliases);
    }

    public ArchiveImportResult importArchiveFromUrl(String archiveName, boolean force, int maxMatches) {
        if (!force) {
            List<String> statuses = jdbcTemplate.queryForList(
                    "SELECT status FROM cricsheet_import_runs WHERE archive_name = ?",
                    String.class,
                    archiveName
            );
            if (!statuses.isEmpty() && "COMPLETED".equals(statuses.get(0))) {
                return new ArchiveImportResult(archiveName, "SKIPPED_ALREADY_COMPLETED", 0, 0, 0, 0, "Already completed");
            }
        }

        upsertImportRun(archiveName, "IN_PROGRESS", 0, 0, 0, 0, null);
        String url = "https://cricsheet.org/downloads/" + archiveName;

        try {
            HttpClient client = HttpClient.newBuilder()
                    .connectTimeout(Duration.ofSeconds(15))
                    .followRedirects(HttpClient.Redirect.NORMAL)
                    .build();
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(120))
                    .GET()
                    .build();
            HttpResponse<InputStream> resp = client.send(req, HttpResponse.BodyHandlers.ofInputStream());
            if (resp.statusCode() != 200) {
                String msg = "HTTP " + resp.statusCode() + " downloading " + archiveName;
                upsertImportRun(archiveName, "FAILED", 0, 0, 0, 0, msg);
                return new ArchiveImportResult(archiveName, "FAILED", 0, 0, 0, 0, msg);
            }
            return importArchiveZipStream(archiveName, resp.body(), maxMatches);
        } catch (Exception ex) {
            String msg = truncate(ex.getMessage(), 280);
            upsertImportRun(archiveName, "FAILED", 0, 0, 0, 0, msg);
            return new ArchiveImportResult(archiveName, "FAILED", 0, 0, 0, 0, msg);
        }
    }

    public ArchiveImportResult importArchiveZipStream(String archiveName, InputStream zipStream, int maxMatches) throws Exception {
        Set<String> existingMatches = new HashSet<>(
                jdbcTemplate.queryForList("SELECT id FROM historical_matches", String.class)
        );
        existingMatches.addAll(
                jdbcTemplate.queryForList("SELECT DISTINCT external_match_id FROM player_match_performances", String.class)
        );
        Set<String> existingPlayers = new HashSet<>(
                jdbcTemplate.queryForList("SELECT id FROM players", String.class)
        );

        List<Object[]> newPlayerBatch = new ArrayList<>(BATCH_SIZE);
        List<Object[]> matchBatch = new ArrayList<>(BATCH_SIZE);
        List<Object[]> perfBatch = new ArrayList<>(BATCH_SIZE);
        Map<String, String> playerCountryUpdates = new LinkedHashMap<>();

        int processed = 0;
        int skipped = 0;
        int failed = 0;
        int perfsInserted = 0;
        Timestamp nowTs = Timestamp.from(Instant.now());

        try (ZipInputStream zis = new ZipInputStream(zipStream)) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                if (entry.isDirectory() || !entry.getName().endsWith(".json")) continue;
                if (maxMatches > 0 && processed >= maxMatches) break;

                String matchId = entry.getName().replace(".json", "");
                if (!existingMatches.add(matchId)) {
                    skipped++;
                    continue;
                }

                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = zis.read(buf)) > 0) {
                    baos.write(buf, 0, n);
                }

                try {
                    ParsedMatch pm = parseMatchJson(matchId, baos.toString(StandardCharsets.UTF_8), archiveName);
                    if (pm == null) {
                        failed++;
                        continue;
                    }
                    matchBatch.add(pm.matchRow);
                    for (ParsedPlayerPerf pp : pm.performances) {
                        if (existingPlayers.add(pp.playerId)) {
                            newPlayerBatch.add(new Object[]{
                                    pp.playerId,
                                    pp.cricsheetId,
                                    truncate(pp.playerName, 120),
                                    truncate(pp.playerName, 120),
                                    null,
                                    null,
                                    truncate(pp.countryGuess, 80),
                                    "LIVE",
                                    "CRICSHEET",
                                    nowTs
                            });
                        } else if (pp.isInternational) {
                            playerCountryUpdates.putIfAbsent(pp.playerId, truncate(pp.countryGuess, 80));
                        }
                        perfBatch.add(pp.perfRow);
                        perfsInserted++;
                    }
                    processed++;

                    if (newPlayerBatch.size() >= BATCH_SIZE) flushPlayers(newPlayerBatch);
                    if (matchBatch.size() >= BATCH_SIZE) flushMatches(matchBatch);
                    if (perfBatch.size() >= BATCH_SIZE) flushPerformances(perfBatch);
                } catch (Exception ex) {
                    failed++;
                    log.debug("Failed parsing Cricsheet match {}: {}", matchId, ex.getMessage());
                }
            }
        }

        if (!newPlayerBatch.isEmpty()) flushPlayers(newPlayerBatch);
        if (!matchBatch.isEmpty()) flushMatches(matchBatch);
        if (!perfBatch.isEmpty()) flushPerformances(perfBatch);

        if (!playerCountryUpdates.isEmpty()) {
            List<Object[]> countryBatch = new ArrayList<>(BATCH_SIZE);
            for (Map.Entry<String, String> e : playerCountryUpdates.entrySet()) {
                countryBatch.add(new Object[]{e.getValue(), e.getKey()});
                if (countryBatch.size() >= BATCH_SIZE) {
                    jdbcTemplate.batchUpdate(
                            "UPDATE players SET country = ?, current_team = COALESCE(current_team, ?) WHERE id = ? AND (country = 'Registered' OR country = 'Cricket League')",
                            countryBatch.stream().map(r -> new Object[]{r[0], r[0], r[1]}).toList()
                    );
                    countryBatch.clear();
                }
            }
            if (!countryBatch.isEmpty()) {
                jdbcTemplate.batchUpdate(
                        "UPDATE players SET country = ?, current_team = COALESCE(current_team, ?) WHERE id = ? AND (country = 'Registered' OR country = 'Cricket League')",
                        countryBatch.stream().map(r -> new Object[]{r[0], r[0], r[1]}).toList()
                );
            }
        }

        upsertImportRun(archiveName, "COMPLETED", processed, skipped, failed, perfsInserted, null);
        return new ArchiveImportResult(archiveName, "COMPLETED", processed, skipped, failed, perfsInserted, "Imported successfully");
    }

    public int rebuildAllFormatStats() {
        jdbcTemplate.update(
                "DELETE FROM player_format_stats WHERE player_id IN (SELECT id FROM players WHERE data_source IN ('CRICSHEET', 'HYBRID'))"
        );

        int batRows = jdbcTemplate.update("""
                INSERT INTO player_format_stats (
                    player_id, format, stat_group, matches, innings, runs, average, strike_rate,
                    highest_score, fifties, hundreds, fours, sixes, catches, stumpings, run_outs
                )
                SELECT
                    player_id,
                    format,
                    'BATTING',
                    COUNT(*),
                    SUM(bat_innings),
                    SUM(runs_scored),
                    CAST(ROUND(CAST(SUM(runs_scored) AS NUMERIC) / GREATEST(1, SUM(bat_innings) - SUM(CASE WHEN not_out THEN 1 ELSE 0 END)), 2) AS VARCHAR(20)),
                    CAST(ROUND(CAST(SUM(runs_scored) * 100.0 AS NUMERIC) / GREATEST(1, SUM(balls_faced)), 2) AS VARCHAR(20)),
                    CAST(MAX(runs_scored) AS VARCHAR(20)),
                    SUM(CASE WHEN runs_scored >= 50 AND runs_scored < 100 THEN 1 ELSE 0 END),
                    SUM(CASE WHEN runs_scored >= 100 THEN 1 ELSE 0 END),
                    SUM(fours),
                    SUM(sixes),
                    SUM(catches),
                    SUM(stumpings),
                    SUM(run_outs)
                FROM player_match_performances
                GROUP BY player_id, format
                HAVING SUM(bat_innings) > 0
                """);

        int bowlRows = jdbcTemplate.update("""
                INSERT INTO player_format_stats (
                    player_id, format, stat_group, matches, innings, overs, runs, wickets,
                    average, economy, bowling_strike_rate, best_figures, four_wickets, five_wickets
                )
                SELECT
                    player_id,
                    format,
                    'BOWLING',
                    COUNT(*),
                    SUM(CASE WHEN bowl_balls > 0 THEN 1 ELSE 0 END),
                    CAST(SUM(bowl_balls) / 6 AS VARCHAR(10)) || '.' || CAST(MOD(SUM(bowl_balls), 6) AS VARCHAR(2)),
                    SUM(runs_conceded),
                    SUM(wickets_taken),
                    CASE WHEN SUM(wickets_taken) > 0
                         THEN CAST(ROUND(CAST(SUM(runs_conceded) AS NUMERIC) / SUM(wickets_taken), 2) AS VARCHAR(20))
                         ELSE '—' END,
                    CAST(ROUND(CAST(SUM(runs_conceded) * 6.0 AS NUMERIC) / GREATEST(1, SUM(bowl_balls)), 2) AS VARCHAR(20)),
                    CASE WHEN SUM(wickets_taken) > 0
                         THEN CAST(ROUND(CAST(SUM(bowl_balls) AS NUMERIC) / SUM(wickets_taken), 1) AS VARCHAR(20))
                         ELSE '—' END,
                    CAST(MAX(wickets_taken) AS VARCHAR(10)) || 'w',
                    SUM(CASE WHEN wickets_taken = 4 THEN 1 ELSE 0 END),
                    SUM(CASE WHEN wickets_taken >= 5 THEN 1 ELSE 0 END)
                FROM player_match_performances
                GROUP BY player_id, format
                HAVING SUM(bowl_balls) > 0
                """);

        return batRows + bowlRows;
    }

    private void flushPlayers(List<Object[]> batch) {
        jdbcTemplate.batchUpdate("""
                INSERT INTO players (
                    id, cricsheet_id, name, unique_name, key_cricinfo, key_cricbuzz,
                    country, data_state, data_source, last_synced_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, batch);
        batch.clear();
    }

    private void flushAliases(List<Object[]> batch) {
        jdbcTemplate.batchUpdate("INSERT INTO player_aliases (player_id, alias_name) VALUES (?, ?)", batch);
        batch.clear();
    }

    private void flushMatches(List<Object[]> batch) {
        jdbcTemplate.batchUpdate("""
                INSERT INTO historical_matches (
                    id, match_date, match_year, format, tournament, venue, team_a, team_b,
                    result_text, player_of_match, data_source
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, batch);
        batch.clear();
    }

    private void flushPerformances(List<Object[]> batch) {
        jdbcTemplate.batchUpdate("""
                INSERT INTO player_match_performances (
                    player_id, external_match_id, match_date, format, tournament,
                    team_played_for, opponent, result_text, player_of_match,
                    bat_innings, runs_scored, balls_faced, fours, sixes, not_out,
                    bowl_balls, runs_conceded, wickets_taken, catches, stumpings, run_outs
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, batch);
        batch.clear();
    }

    private void upsertImportRun(
            String archiveName,
            String status,
            int processed,
            int skipped,
            int failed,
            int perfs,
            String error
    ) {
        Timestamp ts = Timestamp.from(Instant.now());
        int updated = jdbcTemplate.update("""
                UPDATE cricsheet_import_runs
                SET status = ?, matches_processed = ?, matches_skipped = ?, matches_failed = ?,
                    performances_inserted = ?, last_error = ?, updated_at = ?
                WHERE archive_name = ?
                """, status, processed, skipped, failed, perfs, error, ts, archiveName);
        if (updated == 0) {
            jdbcTemplate.update("""
                    INSERT INTO cricsheet_import_runs (
                        archive_name, status, matches_processed, matches_skipped, matches_failed,
                        performances_inserted, last_error, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """, archiveName, status, processed, skipped, failed, perfs, error, ts);
        }
    }

    private ParsedMatch parseMatchJson(String matchId, String rawJson, String archiveName) throws Exception {
        JsonNode root = objectMapper.readTree(rawJson);
        JsonNode info = root.path("info");
        if (info.isMissingNode()) return null;

        String matchDate = info.path("dates").isArray() && info.path("dates").size() > 0
                ? info.path("dates").get(0).asText("2025-01-01")
                : "2025-01-01";
        int matchYear = parseYear(matchDate);
        String tournament = info.path("event").path("name").asText(info.path("match_type").asText("Cricket Match"));
        String rawType = info.path("match_type").asText("").toUpperCase(Locale.ROOT);
        String format = switch (rawType) {
            case "TEST" -> "TEST";
            case "ODI" -> "ODI";
            case "T20" -> tournament.toLowerCase(Locale.ROOT).contains("indian premier league") || archiveName.contains("ipl")
                    ? "IPL"
                    : (info.path("team_type").asText("").equalsIgnoreCase("international") ? "T20I" : "T20");
            case "MDM" -> "FC";
            case "ODM" -> "LISTA";
            default -> rawType.isBlank() ? "OTHER" : rawType;
        };
        boolean isIntl = "international".equalsIgnoreCase(info.path("team_type").asText(""))
                || "TEST".equals(format) || "ODI".equals(format) || "T20I".equals(format);

        List<String> teams = new ArrayList<>();
        for (JsonNode t : info.path("teams")) teams.add(t.asText());
        if (teams.size() < 2) return null;

        String venue = info.path("venue").asText(info.path("city").asText(""));
        String resultText = buildOutcomeText(info.path("outcome"));
        Set<String> pomNames = new HashSet<>();
        for (JsonNode pom : info.path("player_of_match")) pomNames.add(pom.asText());
        String pomLabel = pomNames.isEmpty() ? null : truncate(String.join(", ", pomNames), 120);

        Map<String, String> registryPeople = new HashMap<>();
        JsonNode reg = info.path("registry").path("people");
        if (reg.isObject()) {
            Iterator<Map.Entry<String, JsonNode>> fields = reg.fields();
            while (fields.hasNext()) {
                Map.Entry<String, JsonNode> f = fields.next();
                registryPeople.put(f.getKey(), f.getValue().asText());
            }
        }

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

        Map<String, PlayerAcc> accMap = new LinkedHashMap<>();
        for (String pName : playerTeamMap.keySet()) {
            accMap.put(pName, new PlayerAcc(pName));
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
                        PlayerAcc ba = accMap.computeIfAbsent(batter, PlayerAcc::new);
                        battedInInn.add(batter);
                        ba.runsScored += batRuns;
                        if (!isWide) ba.ballsFaced += 1;
                        if (batRuns == 4) ba.fours += 1;
                        if (batRuns == 6) ba.sixes += 1;
                    }

                    if (!bowler.isBlank()) {
                        PlayerAcc bwa = accMap.computeIfAbsent(bowler, PlayerAcc::new);
                        if (!isWide && !isNoBall) bwa.bowlBalls += 1;
                        if (!isBye) bwa.runsConceded += totalRuns;
                    }

                    for (JsonNode w : del.path("wickets")) {
                        String kind = w.path("kind").asText("").toLowerCase(Locale.ROOT);
                        String outPlayer = w.path("player_out").asText("");
                        if (!outPlayer.isBlank()) outInInn.add(outPlayer);
                        boolean bowlerCredit = !kind.contains("run out") && !kind.contains("retired") && !kind.contains("obstructing");
                        if (bowlerCredit && !bowler.isBlank()) {
                            accMap.computeIfAbsent(bowler, PlayerAcc::new).wicketsTaken += 1;
                        }
                        for (JsonNode fld : w.path("fielders")) {
                            String fn = fld.path("name").asText("");
                            if (fn.isBlank()) continue;
                            PlayerAcc fa = accMap.computeIfAbsent(fn, PlayerAcc::new);
                            if (kind.contains("caught")) fa.catches += 1;
                            else if (kind.contains("stumped")) fa.stumpings += 1;
                            else if (kind.contains("run out")) fa.runOuts += 1;
                        }
                    }
                }
            }

            for (String b : battedInInn) {
                PlayerAcc ba = accMap.get(b);
                if (ba != null) {
                    ba.batInnings += 1;
                    if (!outInInn.contains(b)) ba.notOut = true;
                }
            }
        }

        Object[] matchRow = new Object[]{
                matchId,
                matchDate,
                matchYear,
                truncate(format, 20),
                truncate(tournament, 200),
                truncate(venue, 200),
                truncate(teams.get(0), 120),
                truncate(teams.get(1), 120),
                truncate(resultText, 250),
                pomLabel,
                "CRICSHEET"
        };

        List<ParsedPlayerPerf> perfs = new ArrayList<>();
        for (PlayerAcc acc : accMap.values()) {
            String csId = registryPeople.get(acc.name);
            if (csId == null || csId.isBlank()) continue;
            String playerId = "cs-" + csId;
            String teamPlayed = playerTeamMap.getOrDefault(acc.name, teams.get(0));
            String opponent = teams.get(0).equals(teamPlayed) ? teams.get(1) : teams.get(0);

            Object[] perfRow = new Object[]{
                    playerId,
                    matchId,
                    matchDate,
                    truncate(format, 20),
                    truncate(tournament, 200),
                    truncate(teamPlayed, 100),
                    truncate(opponent, 100),
                    truncate(resultText, 250),
                    pomNames.contains(acc.name),
                    acc.batInnings,
                    acc.runsScored,
                    acc.ballsFaced,
                    acc.fours,
                    acc.sixes,
                    acc.notOut,
                    acc.bowlBalls,
                    acc.runsConceded,
                    acc.wicketsTaken,
                    acc.catches,
                    acc.stumpings,
                    acc.runOuts
            };

            perfs.add(new ParsedPlayerPerf(
                    playerId,
                    csId,
                    acc.name,
                    isIntl ? teamPlayed : "Cricket League",
                    isIntl,
                    perfRow
            ));
        }

        return new ParsedMatch(matchRow, perfs);
    }

    private static int parseYear(String date) {
        try {
            return Integer.parseInt(date.substring(0, 4));
        } catch (Exception ex) {
            return 2025;
        }
    }

    private static String[] parseCsvLine(String line) {
        List<String> out = new ArrayList<>();
        StringBuilder sb = new StringBuilder();
        boolean inQuotes = false;
        for (int i = 0; i < line.length(); i++) {
            char c = line.charAt(i);
            if (c == '"') {
                inQuotes = !inQuotes;
            } else if (c == ',' && !inQuotes) {
                out.add(sb.toString());
                sb.setLength(0);
            } else {
                sb.append(c);
            }
        }
        out.add(sb.toString());
        return out.toArray(new String[0]);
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

    private static final class PlayerAcc {
        final String name;
        int batInnings, runsScored, ballsFaced, fours, sixes;
        boolean notOut;
        int bowlBalls, runsConceded, wicketsTaken;
        int catches, stumpings, runOuts;

        PlayerAcc(String name) { this.name = name; }
    }

    private record ParsedPlayerPerf(
            String playerId,
            String cricsheetId,
            String playerName,
            String countryGuess,
            boolean isInternational,
            Object[] perfRow
    ) {}

    private record ParsedMatch(Object[] matchRow, List<ParsedPlayerPerf> performances) {}
}
