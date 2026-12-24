package com.krikbuzz.live.provider;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.live.provider.CricketProviderDtos.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;

@Service
public class CricApiProviderAdapter implements CricketProviderAdapter {

    private static final Logger log = LoggerFactory.getLogger(CricApiProviderAdapter.class);

    @FunctionalInterface
    public interface HttpGetTransport {
        HttpResult get(String url, int timeoutMs) throws Exception;
    }

    public record HttpResult(int statusCode, String body) {}

    private final HttpGetTransport httpTransport;
    private final ObjectMapper objectMapper;
    private final boolean enabled;
    private final String apiKey;
    private final String baseUrl;
    private final int timeoutMs;
    private final int dailyHitLimit;

    private LocalDate hitCounterDate = LocalDate.now(ZoneOffset.UTC);
    private final AtomicInteger hitsToday = new AtomicInteger(0);

    @Autowired
    public CricApiProviderAdapter(
            ObjectMapper objectMapper,
            @Value("${app.cricket-provider.cricapi.enabled:false}") boolean enabled,
            @Value("${app.cricket-provider.cricapi.api-key:}") String apiKey,
            @Value("${app.cricket-provider.cricapi.base-url:https://api.cricapi.com/v1}") String baseUrl,
            @Value("${app.cricket-provider.cricapi.timeout-ms:5000}") int timeoutMs,
            @Value("${app.cricket-provider.cricapi.daily-hit-limit:100}") int dailyHitLimit
    ) {
        this(
                defaultTransport(timeoutMs),
                objectMapper,
                enabled,
                apiKey,
                baseUrl,
                timeoutMs,
                dailyHitLimit
        );
    }

    public CricApiProviderAdapter(
            HttpGetTransport httpTransport,
            ObjectMapper objectMapper,
            boolean enabled,
            String apiKey,
            String baseUrl,
            int timeoutMs,
            int dailyHitLimit
    ) {
        this.httpTransport = httpTransport;
        this.objectMapper = objectMapper;
        this.enabled = enabled;
        this.apiKey = apiKey != null ? apiKey.trim() : "";
        this.baseUrl = baseUrl != null ? baseUrl.replaceAll("/+$", "") : "https://api.cricapi.com/v1";
        this.timeoutMs = Math.max(1000, timeoutMs);
        this.dailyHitLimit = Math.max(1, dailyHitLimit);
    }

    private static HttpGetTransport defaultTransport(int timeoutMs) {
        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(Math.max(1000, timeoutMs)))
                .build();
        return (url, reqTimeoutMs) -> {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofMillis(reqTimeoutMs))
                    .GET()
                    .build();
            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            return new HttpResult(response.statusCode(), response.body());
        };
    }

    @Override
    public String providerName() {
        return "CRICAPI";
    }

    @Override
    public boolean isEnabled() {
        return enabled;
    }

    @Override
    public boolean isConfigured() {
        return enabled && !apiKey.isBlank();
    }

    @Override
    public int dailyHitLimit() {
        return dailyHitLimit;
    }

    @Override
    public synchronized int hitsUsedToday() {
        rolloverDailyCounterIfNeeded();
        return hitsToday.get();
    }

    private synchronized void rolloverDailyCounterIfNeeded() {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        if (!today.equals(hitCounterDate)) {
            hitCounterDate = today;
            hitsToday.set(0);
        }
    }

    private synchronized void reserveHitOrThrow() {
        rolloverDailyCounterIfNeeded();
        if (hitsToday.get() >= dailyHitLimit) {
            throw new ProviderException("CricAPI daily hit limit reached (" + dailyHitLimit + "/day)");
        }
        hitsToday.incrementAndGet();
    }

    private synchronized void syncRemoteHitCount(JsonNode root) {
        if (root != null && root.has("info") && root.get("info").has("hitsToday")) {
            int remoteHits = root.get("info").get("hitsToday").asInt(0);
            if (remoteHits > hitsToday.get()) {
                hitsToday.set(remoteHits);
            }
        }
    }

    @Override
    public List<ExternalMatchDto> fetchCurrentMatches() {
        JsonNode root = executeGet("/currentMatches?offset=0");
        JsonNode data = root.get("data");
        if (data == null || !data.isArray()) {
            return List.of();
        }
        List<ExternalMatchDto> matches = new ArrayList<>();
        for (JsonNode node : data) {
            ExternalMatchDto mapped = mapMatchNode(node);
            if (mapped != null) {
                matches.add(mapped);
            }
        }
        return matches;
    }

    @Override
    public Optional<ExternalMatchDto> fetchMatchInfo(String externalMatchId) {
        String encodedId = URLEncoder.encode(externalMatchId, StandardCharsets.UTF_8);
        JsonNode root = executeGet("/match_info?id=" + encodedId);
        JsonNode data = root.get("data");
        if (data == null || data.isNull() || data.isMissingNode()) {
            return Optional.empty();
        }
        return Optional.ofNullable(mapMatchNode(data));
    }

    @Override
    public Optional<ExternalScorecardDto> fetchMatchScorecard(String externalMatchId) {
        String encodedId = URLEncoder.encode(externalMatchId, StandardCharsets.UTF_8);
        JsonNode root = executeGet("/match_scorecard?id=" + encodedId);
        JsonNode data = root.get("data");
        if (data == null || data.isNull() || !data.has("scorecard") || !data.get("scorecard").isArray()) {
            return Optional.empty();
        }

        List<ExternalInningsScorecard> inningsList = new ArrayList<>();
        int idx = 1;
        for (JsonNode innNode : data.get("scorecard")) {
            String inningName = innNode.path("inning").asText("Innings " + idx);
            String teamCode = extractTeamCode(inningName, "TM" + idx);

            List<ExternalBatterLine> batters = new ArrayList<>();
            for (JsonNode b : innNode.path("batting")) {
                String name = b.path("batsman").path("name").asText(b.path("name").asText("Batter"));
                batters.add(new ExternalBatterLine(
                        name,
                        b.path("r").asInt(0),
                        b.path("b").asInt(0),
                        b.path("4s").asInt(0),
                        b.path("6s").asInt(0),
                        b.path("sr").asText("0.0"),
                        b.path("dismissal-text").asText(b.path("dismissal").asText(""))
                ));
            }

            List<ExternalBowlerLine> bowlers = new ArrayList<>();
            for (JsonNode bw : innNode.path("bowling")) {
                String name = bw.path("bowler").path("name").asText(bw.path("name").asText("Bowler"));
                bowlers.add(new ExternalBowlerLine(
                        name,
                        bw.path("o").asText("0.0"),
                        bw.path("r").asInt(0),
                        bw.path("w").asInt(0),
                        bw.path("eco").asText("0.00")
                ));
            }

            JsonNode extrasNode = innNode.path("extras");
            int totalRuns = innNode.path("r").asInt(0);
            int wickets = innNode.path("w").asInt(0);
            String overs = innNode.path("o").asText("0.0");

            if (totalRuns == 0 && !batters.isEmpty()) {
                int batSum = batters.stream().mapToInt(ExternalBatterLine::runs).sum();
                totalRuns = batSum + extrasNode.path("r").asInt(0);
            }

            inningsList.add(new ExternalInningsScorecard(
                    idx,
                    teamCode,
                    totalRuns,
                    wickets,
                    overs,
                    extrasNode.path("w").asInt(0),
                    extrasNode.path("nb").asInt(0),
                    extrasNode.path("b").asInt(0),
                    extrasNode.path("lb").asInt(0),
                    batters,
                    bowlers
            ));
            idx++;
        }

        return Optional.of(new ExternalScorecardDto(externalMatchId, inningsList));
    }

    @Override
    public List<ExternalDeliveryDto> fetchBallByBall(String externalMatchId) {
        String encodedId = URLEncoder.encode(externalMatchId, StandardCharsets.UTF_8);
        JsonNode root;
        try {
            root = executeGet("/match_bbb?id=" + encodedId);
        } catch (ProviderException ex) {
            // Free tier or unsupported domestic matches return failure on match_bbb
            log.info("CricAPI match_bbb unavailable for match {}: {}", externalMatchId, ex.getMessage());
            return List.of();
        }

        JsonNode data = root.get("data");
        if (data == null || data.isNull()) {
            return List.of();
        }
        JsonNode bbbArray = data.has("bbb") ? data.get("bbb") : (data.isArray() ? data : null);
        if (bbbArray == null || !bbbArray.isArray()) {
            return List.of();
        }

        List<ExternalDeliveryDto> list = new ArrayList<>();
        for (JsonNode b : bbbArray) {
            int inningsNum = Math.max(1, b.path("inning").asInt(b.path("innings").asInt(1)));
            int overNum = Math.max(0, b.path("over").asInt(0));
            int ballNum = Math.max(1, b.path("ball").asInt(1));
            int runs = Math.max(0, b.path("runs").asInt(b.path("r").asInt(0)));
            String extraType = normalizeExtraType(b.path("extraType").asText(b.path("extras").asText("NONE")));
            int extraRuns = b.path("extraRuns").asInt("NONE".equals(extraType) ? 0 : ("NB".equals(extraType) || "WD".equals(extraType) ? 1 : runs));
            int batRuns = "NONE".equals(extraType) || "NB".equals(extraType) ? Math.max(0, runs - extraRuns) : 0;
            boolean isWicket = b.path("wicket").asBoolean(false) || !b.path("dismissal").asText("").isBlank();
            String outcome = isWicket ? "W" : (!"NONE".equals(extraType) ? extraType : String.valueOf(batRuns));

            String key = b.path("id").asText("");
            if (key.isBlank()) {
                key = inningsNum + "-" + overNum + "." + ballNum + "-" + outcome + "-" + runs;
            }

            Instant ts = parseInstantOrNow(b.path("timestamp").asText(b.path("dateTimeGMT").asText("")));
            list.add(new ExternalDeliveryDto(
                    key,
                    inningsNum,
                    overNum,
                    ballNum,
                    outcome,
                    runs,
                    batRuns,
                    extraType,
                    extraRuns,
                    isWicket,
                    b.path("batsman").path("name").asText(b.path("striker").asText("Batter")),
                    b.path("nonStriker").path("name").asText("Non-Striker"),
                    b.path("bowler").path("name").asText(b.path("bowlerName").asText("Bowler")),
                    b.path("commentary").asText(b.path("text").asText(overNum + "." + ballNum + " - " + runs + " run(s)")),
                    ts
            ));
        }
        return list;
    }

    @Override
    public List<ExternalPlayerSummaryDto> searchPlayers(String query, int offset) {
        String encodedQuery = URLEncoder.encode(query == null ? "" : query.trim(), StandardCharsets.UTF_8);
        JsonNode root = executeGet("/players?search=" + encodedQuery + "&offset=" + Math.max(0, offset));
        JsonNode data = root.get("data");
        if (data == null || !data.isArray()) {
            return List.of();
        }
        List<ExternalPlayerSummaryDto> list = new ArrayList<>();
        for (JsonNode node : data) {
            String id = node.path("id").asText("");
            String name = node.path("name").asText("");
            if (id.isBlank() || name.isBlank()) continue;
            list.add(new ExternalPlayerSummaryDto(
                    id,
                    name,
                    node.path("country").asText("Unknown")
            ));
        }
        return list;
    }

    @Override
    public Optional<ExternalPlayerInfoDto> fetchPlayerInfo(String externalPlayerId) {
        String encodedId = URLEncoder.encode(externalPlayerId, StandardCharsets.UTF_8);
        JsonNode root = executeGet("/players_info?id=" + encodedId);
        JsonNode data = root.get("data");
        if (data == null || data.isNull() || data.isMissingNode()) {
            return Optional.empty();
        }
        String id = data.path("id").asText(externalPlayerId);
        String name = data.path("name").asText("");
        if (name.isBlank()) return Optional.empty();

        Map<String, Map<String, String>> groupedStats = new LinkedHashMap<>();
        if (data.has("stats") && data.get("stats").isArray()) {
            for (JsonNode st : data.get("stats")) {
                String fn = st.path("fn").asText("").trim().toUpperCase(Locale.ROOT);
                String mt = normalizePlayerFormat(st.path("matchtype").asText(""));
                String statName = st.path("stat").asText("").trim().toLowerCase(Locale.ROOT);
                String val = st.path("value").asText("").trim();
                if (fn.isBlank() || mt.isBlank() || statName.isBlank()) continue;
                String groupKey = mt + "|" + fn;
                groupedStats.computeIfAbsent(groupKey, k -> new LinkedHashMap<>()).put(statName, val);
            }
        }

        List<ExternalPlayerFormatStatDto> parsedStats = new ArrayList<>();
        for (Map.Entry<String, Map<String, String>> entry : groupedStats.entrySet()) {
            String[] parts = entry.getKey().split("\\|");
            String fmt = parts[0];
            String grp = parts[1];
            Map<String, String> m = entry.getValue();
            parsedStats.add(new ExternalPlayerFormatStatDto(
                    fmt,
                    grp,
                    parseIntOrNull(m.get("m")),
                    parseIntOrNull(m.get("inn")),
                    parseIntOrNull(m.get("runs")),
                    m.get("avg"),
                    m.get("sr"),
                    m.get("hs"),
                    parseIntOrNull(m.get("50")),
                    parseIntOrNull(m.get("100")),
                    parseIntOrNull(m.get("4s")),
                    parseIntOrNull(m.get("6s")),
                    m.get("o"),
                    parseIntOrNull(m.get("wkts")),
                    m.get("econ"),
                    m.get("sr"),
                    m.get("bbi"),
                    parseIntOrNull(m.get("4w")),
                    parseIntOrNull(m.get("5w")),
                    parseIntOrNull(m.get("ct")),
                    parseIntOrNull(m.get("st")),
                    parseIntOrNull(m.get("ro"))
            ));
        }

        return Optional.of(new ExternalPlayerInfoDto(
                id,
                name,
                data.path("country").asText("Unknown"),
                blankToNull(data.path("role").asText("")),
                blankToNull(data.path("battingStyle").asText("")),
                blankToNull(data.path("bowlingStyle").asText("")),
                blankToNull(data.path("dateOfBirth").asText("")),
                blankToNull(data.path("placeOfBirth").asText("")),
                blankToNull(data.path("playerImg").asText("")),
                parsedStats
        ));
    }

    @Override
    public List<ExternalCountryDto> fetchCountries(int offset) {
        JsonNode root = executeGet("/countries?offset=" + Math.max(0, offset));
        JsonNode data = root.get("data");
        if (data == null || !data.isArray()) {
            return List.of();
        }
        List<ExternalCountryDto> list = new ArrayList<>();
        for (JsonNode node : data) {
            String id = node.path("id").asText("");
            String name = node.path("name").asText("");
            if (id.isBlank() || name.isBlank()) continue;
            list.add(new ExternalCountryDto(id, name, blankToNull(node.path("genericFlag").asText(""))));
        }
        return list;
    }

    private static String normalizePlayerFormat(String raw) {
        if (raw == null) return "";
        String u = raw.trim().toUpperCase(Locale.ROOT);
        return switch (u) {
            case "TEST" -> "TEST";
            case "ODI" -> "ODI";
            case "T20I", "T20" -> "T20I";
            case "IPL" -> "IPL";
            case "FC", "LISTA", "DOMESTIC" -> "DOMESTIC";
            default -> u;
        };
    }

    private static Integer parseIntOrNull(String val) {
        if (val == null || val.isBlank() || "-".equals(val.trim())) return null;
        try {
            return Integer.parseInt(val.replaceAll("[^0-9-]", ""));
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private static String blankToNull(String val) {
        return (val == null || val.isBlank()) ? null : val.trim();
    }

    private JsonNode executeGet(String pathAndQuery) {
        if (!isConfigured()) {
            throw new ProviderException("CricAPI is not configured (set CRICAPI_ENABLED=true and CRICAPI_API_KEY)");
        }
        reserveHitOrThrow();

        String sep = pathAndQuery.contains("?") ? "&" : "?";
        String fullUrl = baseUrl + pathAndQuery + sep + "apikey=" + URLEncoder.encode(apiKey, StandardCharsets.UTF_8);

        try {
            HttpResult response = httpTransport.get(fullUrl, timeoutMs);
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new ProviderException("CricAPI HTTP " + response.statusCode());
            }

            JsonNode root = objectMapper.readTree(response.body());
            syncRemoteHitCount(root);

            String status = root.path("status").asText("");
            if (!"success".equalsIgnoreCase(status)) {
                String reason = root.path("reason").asText("Unknown CricAPI failure");
                throw new ProviderException("CricAPI error: " + reason);
            }
            return root;
        } catch (ProviderException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ProviderException("CricAPI request failed: " + ex.getClass().getSimpleName());
        }
    }

    private ExternalMatchDto mapMatchNode(JsonNode node) {
        String extId = node.path("id").asText("");
        if (extId.isBlank()) return null;

        String name = node.path("name").asText("Cricket Match");
        String matchType = node.path("matchType").asText("t20").toUpperCase(Locale.ROOT);
        String format = switch (matchType) {
            case "T20", "T20I" -> "T20I";
            case "ODI" -> "ODI";
            case "TEST" -> "TEST";
            default -> matchType;
        };

        boolean started = node.path("matchStarted").asBoolean(false);
        boolean ended = node.path("matchEnded").asBoolean(false);
        String mappedStatus = ended ? "RESULT" : (started ? "LIVE" : "UPCOMING");

        String teamAName = "Team A";
        String teamBName = "Team B";
        if (node.has("teams") && node.get("teams").isArray() && node.get("teams").size() >= 2) {
            teamAName = node.get("teams").get(0).asText("Team A");
            teamBName = node.get("teams").get(1).asText("Team B");
        }

        String teamACode = extractTeamCode(teamAName, "TMA");
        String teamBCode = extractTeamCode(teamBName, "TMB");
        if (node.has("teamInfo") && node.get("teamInfo").isArray()) {
            JsonNode ti = node.get("teamInfo");
            if (ti.size() >= 1 && !ti.get(0).path("shortname").asText("").isBlank()) {
                teamACode = ti.get(0).path("shortname").asText();
            }
            if (ti.size() >= 2 && !ti.get(1).path("shortname").asText("").isBlank()) {
                teamBCode = ti.get(1).path("shortname").asText();
            }
        }

        List<ExternalScoreDto> scores = new ArrayList<>();
        if (node.has("score") && node.get("score").isArray()) {
            for (JsonNode s : node.get("score")) {
                scores.add(new ExternalScoreDto(
                        s.path("inning").asText("Innings"),
                        s.path("r").asInt(0),
                        s.path("w").asInt(0),
                        s.path("o").asText("0.0")
                ));
            }
        }

        String series = node.path("series_id").asText("").isBlank()
                ? name
                : node.path("name").asText("Cricket Series");

        return new ExternalMatchDto(
                extId,
                name,
                series,
                format,
                mappedStatus,
                node.path("status").asText(""),
                teamACode,
                teamAName,
                teamBCode,
                teamBName,
                node.path("venue").asText("International Venue"),
                parseInstantOrNow(node.path("dateTimeGMT").asText("")),
                started,
                ended,
                node.path("bbbEnabled").asBoolean(false),
                scores,
                Instant.now()
        );
    }

    private static String extractTeamCode(String name, String fallback) {
        if (name == null || name.isBlank()) return fallback;
        String clean = name.replaceAll("[^A-Za-z ]", "").trim();
        if (clean.isEmpty()) return fallback;
        String[] parts = clean.split("\\s+");
        if (parts.length >= 2) {
            return ("" + parts[0].charAt(0) + parts[1].charAt(0) + (parts.length > 2 ? parts[2].charAt(0) : "")).toUpperCase(Locale.ROOT);
        }
        return clean.substring(0, Math.min(3, clean.length())).toUpperCase(Locale.ROOT);
    }

    private static String normalizeExtraType(String raw) {
        if (raw == null || raw.isBlank()) return "NONE";
        String u = raw.trim().toUpperCase(Locale.ROOT);
        if (u.contains("WD") || u.contains("WIDE")) return "WD";
        if (u.contains("NB") || u.contains("NO")) return "NB";
        if (u.contains("LB") || u.contains("LEG")) return "LB";
        if (u.equals("B") || u.contains("BYE")) return "B";
        return "NONE";
    }

    private static Instant parseInstantOrNow(String raw) {
        if (raw == null || raw.isBlank()) return Instant.now();
        try {
            String normalized = raw.endsWith("Z") ? raw : raw + "Z";
            return Instant.parse(normalized);
        } catch (Exception ignored) {
            return Instant.now();
        }
    }

    public static class ProviderException extends RuntimeException {
        public ProviderException(String message) {
            super(message);
        }
    }
}
