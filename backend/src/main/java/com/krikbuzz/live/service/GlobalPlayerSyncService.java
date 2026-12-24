package com.krikbuzz.live.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.live.entity.PlayerEntity;
import com.krikbuzz.live.repository.PlayerRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

@Service
public class GlobalPlayerSyncService {

    private static final Logger log = LoggerFactory.getLogger(GlobalPlayerSyncService.class);
    private static final String WIKIDATA_SPARQL_ENDPOINT = "https://query.wikidata.org/sparql";

    // Wikidata country entity IDs mapped to standardized cricket nation names
    private static final Map<String, String> COUNTRY_QIDS = new LinkedHashMap<>();
    static {
        COUNTRY_QIDS.put("India", "Q668");
        COUNTRY_QIDS.put("Australia", "Q408");
        COUNTRY_QIDS.put("England", "Q145");
        COUNTRY_QIDS.put("Pakistan", "Q843");
        COUNTRY_QIDS.put("New Zealand", "Q664");
        COUNTRY_QIDS.put("South Africa", "Q258");
        COUNTRY_QIDS.put("Sri Lanka", "Q854");
        COUNTRY_QIDS.put("Bangladesh", "Q902");
        COUNTRY_QIDS.put("Afghanistan", "Q889");
        COUNTRY_QIDS.put("Ireland", "Q27");
        COUNTRY_QIDS.put("Zimbabwe", "Q954");
    }

    public record GlobalSyncResult(
            int countriesProcessed,
            int playersMerged,
            int playersInserted,
            String source,
            Instant syncedAt
    ) {}

    private final PlayerRepository playerRepository;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final boolean wikidataEnabled;

    public GlobalPlayerSyncService(
            PlayerRepository playerRepository,
            ObjectMapper objectMapper,
            @Value("${app.players.biography.wikidata-enabled:true}") boolean wikidataEnabled
    ) {
        this.playerRepository = playerRepository;
        this.objectMapper = objectMapper;
        this.wikidataEnabled = wikidataEnabled;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(6))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
    }

    @Transactional
    public GlobalSyncResult syncCountryFromWikidata(String countryName, int limitPerCountry) {
        if (!wikidataEnabled) {
            return new GlobalSyncResult(0, 0, 0, "Wikidata disabled in current profile", Instant.now());
        }

        int countriesProcessed = 0;
        int merged = 0;
        int inserted = 0;

        Map<String, String> targets = new LinkedHashMap<>();
        if (countryName != null && !countryName.isBlank() && !"ALL".equalsIgnoreCase(countryName)) {
            String qid = COUNTRY_QIDS.get(countryName.trim());
            if (qid != null) targets.put(countryName.trim(), qid);
        } else {
            targets.putAll(COUNTRY_QIDS);
        }

        int safeLimit = Math.max(5, Math.min(limitPerCountry, 50));

        for (Map.Entry<String, String> entry : targets.entrySet()) {
            String nation = entry.getKey();
            String qid = entry.getValue();
            countriesProcessed++;
            try {
                String sparql = """
                        SELECT ?item ?itemLabel ?cricinfoId ?dob ?birthPlaceLabel ?genderLabel ?image WHERE {
                          ?item wdt:P106 wd:Q12299841 ;
                                wdt:P27 wd:%s ;
                                wdt:P2697 ?cricinfoId .
                          OPTIONAL { ?item wdt:P569 ?dob . }
                          OPTIONAL { ?item wdt:P19 ?birthPlace . }
                          OPTIONAL { ?item wdt:P21 ?gender . }
                          OPTIONAL { ?item wdt:P18 ?image . }
                          SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
                        }
                        LIMIT %d
                        """.formatted(qid, safeLimit);

                String url = WIKIDATA_SPARQL_ENDPOINT + "?format=json&query="
                        + URLEncoder.encode(sparql, StandardCharsets.UTF_8);

                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(url))
                        .timeout(Duration.ofSeconds(10))
                        .header("Accept", "application/sparql-results+json")
                        .header("User-Agent", "KrikbuzzLive/1.0 (cricket-intelligence-app)")
                        .GET()
                        .build();

                HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() != 200) continue;

                JsonNode bindings = objectMapper.readTree(resp.body()).path("results").path("bindings");
                if (!bindings.isArray()) continue;

                Instant now = Instant.now();
                for (JsonNode row : bindings) {
                    String label = textVal(row, "itemLabel");
                    String cricinfoId = textVal(row, "cricinfoId");
                    String itemUri = textVal(row, "item");
                    if (isBlank(label) || label.matches("^Q\\d+$") || isBlank(cricinfoId)) continue;

                    Optional<PlayerEntity> existingOpt = playerRepository.findFirstByKeyCricinfo(cricinfoId.trim());
                    boolean isNew = existingOpt.isEmpty();
                    PlayerEntity p = existingOpt.orElseGet(() -> {
                        String wikidataId = itemUri != null && itemUri.contains("/")
                                ? "wd-" + itemUri.substring(itemUri.lastIndexOf('/') + 1)
                                : "wd-ci-" + cricinfoId.trim();
                        return playerRepository.findById(wikidataId).orElseGet(() -> {
                            PlayerEntity created = new PlayerEntity();
                            created.setId(wikidataId);
                            created.setName(truncate(label, 120));
                            created.setDataSource("WIKIDATA");
                            created.setDataState("PARTIAL");
                            return created;
                        });
                    });

                    p.setInternational(true);
                    p.setKeyCricinfo(cricinfoId.trim());
                    if (isBlank(p.getFullName())) p.setFullName(truncate(label, 160));
                    if (isBlank(p.getCountry()) || "Registered".equalsIgnoreCase(p.getCountry())) {
                        p.setCountry(nation);
                    }
                    if (isBlank(p.getNationality())) p.setNationality(nation);

                    String dobRaw = textVal(row, "dob");
                    if (!isBlank(dobRaw) && dobRaw.length() >= 10 && isBlank(p.getDateOfBirth())) {
                        p.setDateOfBirth(dobRaw.substring(0, 10));
                    }

                    String place = textVal(row, "birthPlaceLabel");
                    if (!isBlank(place) && !place.matches("^Q\\d+$") && isBlank(p.getPlaceOfBirth())) {
                        p.setPlaceOfBirth(truncate(place, 160));
                    }

                    String genderLabel = textVal(row, "genderLabel");
                    if (!isBlank(genderLabel) && isBlank(p.getGender())) {
                        p.setGender(genderLabel.toLowerCase().contains("female") ? "Women" : "Men");
                    }

                    String imgRaw = textVal(row, "image");
                    if (!isBlank(imgRaw) && isBlank(p.getPlayerImg())) {
                        String httpsImg = imgRaw.replace("http://commons.wikimedia.org/", "https://commons.wikimedia.org/");
                        if (!httpsImg.contains("width=")) {
                            httpsImg += (httpsImg.contains("?") ? "&" : "?") + "width=320";
                        }
                        p.setPlayerImg(truncate(httpsImg, 300));
                    }

                    if (isBlank(p.getBiographySource())) {
                        p.setBiographySource(isNew ? "Wikidata (CC0)" : "Wikidata (CC0) + Cricsheet (ODC-By)");
                    }
                    p.setBiographySyncedAt(now);
                    playerRepository.save(p);

                    if (isNew) inserted++;
                    else merged++;
                }
            } catch (Exception ex) {
                log.warn("Global Wikidata sync skipped for {}: {}", nation, ex.getMessage());
            }
        }

        return new GlobalSyncResult(
                countriesProcessed,
                merged,
                inserted,
                "Wikidata SPARQL (CC0)",
                Instant.now()
        );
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
