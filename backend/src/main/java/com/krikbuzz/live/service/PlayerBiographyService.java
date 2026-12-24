package com.krikbuzz.live.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.live.entity.PlayerEntity;
import com.krikbuzz.live.entity.PlayerMatchPerformanceEntity;
import com.krikbuzz.live.repository.PlayerRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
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
import java.time.Period;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Service
public class PlayerBiographyService {

    private static final Logger log = LoggerFactory.getLogger(PlayerBiographyService.class);
    private static final String WIKIDATA_SPARQL_ENDPOINT = "https://query.wikidata.org/sparql";

    private final PlayerRepository playerRepository;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final boolean wikidataEnabled;

    public PlayerBiographyService(
            PlayerRepository playerRepository,
            ObjectMapper objectMapper,
            @Value("${app.players.biography.wikidata-enabled:true}") boolean wikidataEnabled
    ) {
        this.playerRepository = playerRepository;
        this.objectMapper = objectMapper;
        this.wikidataEnabled = wikidataEnabled;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
    }

    public void enrichIfNeeded(PlayerEntity player, List<PlayerMatchPerformanceEntity> csPerfs, boolean forceRefresh) {
        boolean changed = false;

        // 1. Always populate verified debut dates from Cricsheet match appearances if missing
        String testDebut = findEarliestFormatDate(csPerfs, "TEST");
        if (testDebut != null && isBlank(player.getTestDebutDate())) {
            player.setTestDebutDate(testDebut);
            changed = true;
        }
        String odiDebut = findEarliestFormatDate(csPerfs, "ODI");
        if (odiDebut != null && isBlank(player.getOdiDebutDate())) {
            player.setOdiDebutDate(odiDebut);
            changed = true;
        }
        String t20iDebut = findEarliestFormatDate(csPerfs, "T20I");
        if (t20iDebut != null && isBlank(player.getT20iDebutDate())) {
            player.setT20iDebutDate(t20iDebut);
            changed = true;
        }

        // 2. Fetch verified Wikidata biography (CC0) if not yet synced or forced
        boolean needsWikidata = forceRefresh || player.getBiographySyncedAt() == null;
        if (wikidataEnabled && needsWikidata) {
            boolean wikidataMatched = enrichFromWikidata(player);
            player.setBiographySyncedAt(Instant.now());
            if (wikidataMatched) {
                player.setBiographySource(
                        !csPerfs.isEmpty() ? "Wikidata (CC0) + Cricsheet (ODC-By)" : "Wikidata (CC0)"
                );
            } else if (isBlank(player.getBiographySource())) {
                player.setBiographySource(
                        !csPerfs.isEmpty() ? "Cricsheet (ODC-By)" : player.getDataSource()
                );
            }
            changed = true;
        } else if (isBlank(player.getBiographySource()) && !csPerfs.isEmpty()) {
            player.setBiographySource("Cricsheet (ODC-By)");
            changed = true;
        }

        if (changed) {
            playerRepository.save(player);
        }
    }

    public Integer computeAge(String dateOfBirth) {
        if (isBlank(dateOfBirth)) return null;
        try {
            String iso = dateOfBirth.trim().length() >= 10 ? dateOfBirth.trim().substring(0, 10) : dateOfBirth.trim();
            LocalDate dob = LocalDate.parse(iso);
            int years = Period.between(dob, LocalDate.now(ZoneId.of("Asia/Kolkata"))).getYears();
            return years > 0 && years < 120 ? years : null;
        } catch (Exception e) {
            return null;
        }
    }

    public List<String> parseAwards(String biographyAwards) {
        if (isBlank(biographyAwards)) return List.of();
        Set<String> set = new LinkedHashSet<>();
        for (String line : biographyAwards.split("\\r?\\n")) {
            String clean = line.trim();
            if (!clean.isEmpty()) set.add(clean);
        }
        return new ArrayList<>(set);
    }

    private String findEarliestFormatDate(List<PlayerMatchPerformanceEntity> csPerfs, String format) {
        return csPerfs.stream()
                .filter(p -> format.equalsIgnoreCase(p.getFormat()) && !isBlank(p.getMatchDate()))
                .map(PlayerMatchPerformanceEntity::getMatchDate)
                .min(String::compareTo)
                .orElse(null);
    }

    private boolean enrichFromWikidata(PlayerEntity player) {
        try {
            String sparql = buildSparqlQuery(player);
            if (sparql == null) return false;

            String url = WIKIDATA_SPARQL_ENDPOINT + "?format=json&query="
                    + URLEncoder.encode(sparql, StandardCharsets.UTF_8);

            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(6))
                    .header("Accept", "application/sparql-results+json")
                    .header("User-Agent", "KrikbuzzLive/1.0 (cricket-intelligence-app)")
                    .GET()
                    .build();

            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200) {
                log.debug("Wikidata SPARQL returned HTTP {} for player {}", resp.statusCode(), player.getId());
                return false;
            }

            JsonNode bindings = objectMapper.readTree(resp.body()).path("results").path("bindings");
            if (!bindings.isArray() || bindings.isEmpty()) {
                return false;
            }

            JsonNode row = bindings.get(0);
            String label = textVal(row, "itemLabel");
            if (!isBlank(label) && !label.matches("^Q\\d+$") && isBlank(player.getFullName())) {
                player.setFullName(truncate(label, 160));
            }

            String dobRaw = textVal(row, "dob");
            if (!isBlank(dobRaw) && dobRaw.length() >= 10 && isBlank(player.getDateOfBirth())) {
                player.setDateOfBirth(dobRaw.substring(0, 10));
            }

            String birthPlace = textVal(row, "birthPlaceLabel");
            if (!isBlank(birthPlace) && !birthPlace.matches("^Q\\d+$") && isBlank(player.getPlaceOfBirth())) {
                player.setPlaceOfBirth(truncate(birthPlace, 160));
            }

            String nationality = textVal(row, "countryLabel");
            if (!isBlank(nationality) && !nationality.matches("^Q\\d+$") && isBlank(player.getNationality())) {
                player.setNationality(truncate(nationality, 80));
            }

            String heightRaw = textVal(row, "height");
            String normalizedHeight = normalizeHeight(heightRaw);
            if (normalizedHeight != null && isBlank(player.getHeight())) {
                player.setHeight(normalizedHeight);
            }

            String imgRaw = textVal(row, "image");
            if (!isBlank(imgRaw) && isBlank(player.getPlayerImg())) {
                String httpsImg = imgRaw.replace("http://commons.wikimedia.org/", "https://commons.wikimedia.org/");
                if (!httpsImg.contains("width=")) {
                    httpsImg += (httpsImg.contains("?") ? "&" : "?") + "width=320";
                }
                player.setPlayerImg(truncate(httpsImg, 300));
            }

            String awardsRaw = textVal(row, "awards");
            if (!isBlank(awardsRaw) && isBlank(player.getBiographyAwards())) {
                String formattedAwards = String.join("\n",
                        java.util.Arrays.stream(awardsRaw.split(";"))
                                .map(String::trim)
                                .filter(s -> !s.isEmpty() && !s.matches("^Q\\d+$"))
                                .distinct()
                                .toList());
                if (!formattedAwards.isEmpty()) {
                    player.setBiographyAwards(formattedAwards);
                }
            }

            return true;
        } catch (Exception ex) {
            log.debug("Wikidata biography enrichment skipped for {}: {}", player.getId(), ex.getMessage());
            return false;
        }
    }

    private String buildSparqlQuery(PlayerEntity player) {
        if (!isBlank(player.getKeyCricinfo())) {
            String cid = player.getKeyCricinfo().trim().replace("\"", "");
            return """
                    SELECT ?item ?itemLabel ?dob ?birthPlaceLabel ?countryLabel ?height ?image (GROUP_CONCAT(DISTINCT ?awardLabel; separator="; ") AS ?awards) WHERE {
                      ?item wdt:P2697 "%s" .
                      OPTIONAL { ?item wdt:P569 ?dob . }
                      OPTIONAL { ?item wdt:P19 ?birthPlace . }
                      OPTIONAL { ?item wdt:P27 ?country . }
                      OPTIONAL { ?item wdt:P2048 ?height . }
                      OPTIONAL { ?item wdt:P18 ?image . }
                      OPTIONAL { ?item wdt:P166 ?award . ?award rdfs:label ?awardLabel . FILTER(LANG(?awardLabel) = "en") }
                      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
                    }
                    GROUP BY ?item ?itemLabel ?dob ?birthPlaceLabel ?countryLabel ?height ?image
                    LIMIT 1
                    """.formatted(cid);
        }

        String candidateName = !isBlank(player.getFullName()) ? player.getFullName() : player.getName();
        if (isBlank(candidateName) || candidateName.trim().split("\\s+").length < 2) {
            return null;
        }
        String escaped = candidateName.trim().replace("\"", "");
        return """
                SELECT ?item ?itemLabel ?dob ?birthPlaceLabel ?countryLabel ?height ?image (GROUP_CONCAT(DISTINCT ?awardLabel; separator="; ") AS ?awards) WHERE {
                  ?item wdt:P106 wd:Q12299841 ;
                        rdfs:label "%s"@en .
                  OPTIONAL { ?item wdt:P569 ?dob . }
                  OPTIONAL { ?item wdt:P19 ?birthPlace . }
                  OPTIONAL { ?item wdt:P27 ?country . }
                  OPTIONAL { ?item wdt:P2048 ?height . }
                  OPTIONAL { ?item wdt:P18 ?image . }
                  OPTIONAL { ?item wdt:P166 ?award . ?award rdfs:label ?awardLabel . FILTER(LANG(?awardLabel) = "en") }
                  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
                }
                GROUP BY ?item ?itemLabel ?dob ?birthPlaceLabel ?countryLabel ?height ?image
                LIMIT 1
                """.formatted(escaped);
    }

    private String normalizeHeight(String raw) {
        if (isBlank(raw)) return null;
        try {
            double val = Double.parseDouble(raw.trim());
            if (val >= 1.2 && val <= 2.4) {
                return String.format(java.util.Locale.US, "%.2f m", val);
            }
            if (val >= 120 && val <= 240) {
                return Math.round(val) + " cm";
            }
            return null;
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private String textVal(JsonNode row, String field) {
        JsonNode node = row.path(field).path("value");
        return node.isMissingNode() || node.isNull() ? null : node.asText();
    }

    private boolean isBlank(String s) {
        return s == null || s.trim().isEmpty();
    }

    private String truncate(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
    }
}
