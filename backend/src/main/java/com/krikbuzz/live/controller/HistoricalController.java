package com.krikbuzz.live.controller;

import com.krikbuzz.live.service.CricsheetBulkImporter;
import com.krikbuzz.live.service.CricsheetBulkImporter.ArchiveImportResult;
import com.krikbuzz.live.service.CricsheetBulkImporter.PeopleImportResult;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/historical")
public class HistoricalController {

    private final CricsheetBulkImporter bulkImporter;
    private final JdbcTemplate jdbcTemplate;
    private final String configuredSyncSecret;

    public HistoricalController(
            CricsheetBulkImporter bulkImporter,
            JdbcTemplate jdbcTemplate,
            @Value("${app.cricket-provider.cricapi.sync-secret:}") String configuredSyncSecret
    ) {
        this.bulkImporter = bulkImporter;
        this.jdbcTemplate = jdbcTemplate;
        this.configuredSyncSecret = configuredSyncSecret != null ? configuredSyncSecret.trim() : "";
    }

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> stats() {
        Long totalPlayers = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM players", Long.class);
        Long totalMatches = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM historical_matches", Long.class);
        Long totalPerfs = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM player_match_performances", Long.class);
        Long playersWithBat = jdbcTemplate.queryForObject(
                "SELECT COUNT(DISTINCT player_id) FROM player_format_stats WHERE stat_group = 'BATTING'", Long.class);
        Long playersWithBowl = jdbcTemplate.queryForObject(
                "SELECT COUNT(DISTINCT player_id) FROM player_format_stats WHERE stat_group = 'BOWLING'", Long.class);
        Long playersWithHistory = jdbcTemplate.queryForObject(
                "SELECT COUNT(DISTINCT player_id) FROM player_match_performances", Long.class);
        Long totalTeams = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM (SELECT team_a AS t FROM historical_matches UNION SELECT team_b AS t FROM historical_matches) x",
                Long.class);

        List<Map<String, Object>> byFormat = jdbcTemplate.queryForList(
                "SELECT format, COUNT(*) AS matches FROM historical_matches GROUP BY format ORDER BY matches DESC");
        List<Map<String, Object>> byYear = jdbcTemplate.queryForList(
                "SELECT match_year AS year, COUNT(*) AS matches FROM historical_matches GROUP BY match_year ORDER BY match_year DESC");
        List<Map<String, Object>> runs = jdbcTemplate.queryForList(
                "SELECT archive_name, status, matches_processed, matches_skipped, matches_failed, performances_inserted, updated_at FROM cricsheet_import_runs ORDER BY updated_at DESC");

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("totalUniquePlayers", totalPlayers != null ? totalPlayers : 0L);
        body.put("totalHistoricalMatches", totalMatches != null ? totalMatches : 0L);
        body.put("totalPerformances", totalPerfs != null ? totalPerfs : 0L);
        body.put("totalTeams", totalTeams != null ? totalTeams : 0L);
        body.put("playersWithBattingStats", playersWithBat != null ? playersWithBat : 0L);
        body.put("playersWithBowlingStats", playersWithBowl != null ? playersWithBowl : 0L);
        body.put("playersWithMatchHistory", playersWithHistory != null ? playersWithHistory : 0L);
        body.put("countsByFormat", byFormat);
        body.put("countsByYear", byYear);
        body.put("importRuns", runs);
        body.put("attribution", "Historical data sourced from Cricsheet (cricsheet.org) under ODC-By");
        return ResponseEntity.ok(body);
    }

    @GetMapping("/matches")
    public ResponseEntity<List<Map<String, Object>>> listHistoricalMatches(
            @RequestParam(name = "format", required = false) String format,
            @RequestParam(name = "year", required = false) Integer year,
            @RequestParam(name = "team", required = false) String team,
            @RequestParam(name = "limit", defaultValue = "50") int limit
    ) {
        int safeLimit = Math.max(1, Math.min(200, limit));
        StringBuilder sql = new StringBuilder("SELECT id, match_date, match_year, format, tournament, venue, team_a, team_b, result_text, player_of_match FROM historical_matches WHERE 1=1");
        List<Object> args = new java.util.ArrayList<>();
        if (format != null && !format.isBlank() && !"ALL".equalsIgnoreCase(format)) {
            sql.append(" AND UPPER(format) = UPPER(?)");
            args.add(format.trim());
        }
        if (year != null) {
            sql.append(" AND match_year = ?");
            args.add(year);
        }
        if (team != null && !team.isBlank()) {
            sql.append(" AND (LOWER(team_a) LIKE LOWER(?) OR LOWER(team_b) LIKE LOWER(?))");
            String like = "%" + team.trim() + "%";
            args.add(like);
            args.add(like);
        }
        sql.append(" ORDER BY match_date DESC LIMIT ").append(safeLimit);
        return ResponseEntity.ok(jdbcTemplate.queryForList(sql.toString(), args.toArray()));
    }

    @GetMapping("/matches/{matchId}")
    public ResponseEntity<Map<String, Object>> getHistoricalMatchWithParticipants(@PathVariable String matchId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id, match_date, match_year, format, tournament, venue, team_a, team_b, result_text, player_of_match, data_source FROM historical_matches WHERE id = ?",
                matchId
        );
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Historical match not found");
        }
        List<Map<String, Object>> participants = jdbcTemplate.queryForList("""
                SELECT pmp.player_id, p.name AS player_name, pmp.team_played_for, pmp.opponent,
                       pmp.bat_innings, pmp.runs_scored, pmp.balls_faced, pmp.fours, pmp.sixes, pmp.not_out,
                       pmp.bowl_balls, pmp.runs_conceded, pmp.wickets_taken, pmp.player_of_match
                FROM player_match_performances pmp
                JOIN players p ON p.id = pmp.player_id
                WHERE pmp.external_match_id = ?
                ORDER BY pmp.team_played_for ASC, pmp.runs_scored DESC, pmp.wickets_taken DESC
                """, matchId);

        Map<String, Object> result = new LinkedHashMap<>(rows.get(0));
        result.put("participants", participants);
        return ResponseEntity.ok(result);
    }

    @GetMapping("/teams")
    public ResponseEntity<List<Map<String, Object>>> listHistoricalTeams() {
        List<Map<String, Object>> teams = jdbcTemplate.queryForList("""
                SELECT team, COUNT(*) AS matches_played, MIN(match_date) AS first_match_date, MAX(match_date) AS last_match_date
                FROM (
                    SELECT team_a AS team, match_date FROM historical_matches
                    UNION ALL
                    SELECT team_b AS team, match_date FROM historical_matches
                ) t
                GROUP BY team
                ORDER BY matches_played DESC, team ASC
                """);
        return ResponseEntity.ok(teams);
    }

    @PostMapping("/import-people")
    public ResponseEntity<PeopleImportResult> importPeople(
            @RequestHeader(name = "X-Sync-Secret", required = false) String syncSecretHeader,
            Authentication authentication
    ) {
        requireAdminOrSecret(syncSecretHeader, authentication);
        return ResponseEntity.ok(bulkImporter.importPeopleCsvFromUrl("https://cricsheet.org/register/people.csv"));
    }

    @PostMapping("/import-archive")
    public ResponseEntity<ArchiveImportResult> importArchive(
            @RequestParam(name = "archive") String archive,
            @RequestParam(name = "force", defaultValue = "false") boolean force,
            @RequestParam(name = "maxMatches", defaultValue = "0") int maxMatches,
            @RequestHeader(name = "X-Sync-Secret", required = false) String syncSecretHeader,
            Authentication authentication
    ) {
        requireAdminOrSecret(syncSecretHeader, authentication);
        return ResponseEntity.ok(bulkImporter.importArchiveFromUrl(archive.trim(), force, maxMatches));
    }

    @PostMapping("/rebuild-stats")
    public ResponseEntity<Map<String, Object>> rebuildStats(
            @RequestHeader(name = "X-Sync-Secret", required = false) String syncSecretHeader,
            Authentication authentication
    ) {
        requireAdminOrSecret(syncSecretHeader, authentication);
        int statRows = bulkImporter.rebuildAllFormatStats();
        return ResponseEntity.ok(Map.of("status", "REBUILT", "formatStatRows", statRows));
    }

    private void requireAdminOrSecret(String syncSecretHeader, Authentication authentication) {
        boolean isAdmin = authentication != null
                && authentication.isAuthenticated()
                && authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));

        boolean validSecret = !configuredSyncSecret.isBlank()
                && syncSecretHeader != null
                && MessageDigest.isEqual(
                        configuredSyncSecret.getBytes(StandardCharsets.UTF_8),
                        syncSecretHeader.trim().getBytes(StandardCharsets.UTF_8)
                );

        if (!isAdmin && !validSecret) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Admin role or valid X-Sync-Secret required");
        }
    }
}
