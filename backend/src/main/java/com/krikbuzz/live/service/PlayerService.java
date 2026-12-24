package com.krikbuzz.live.service;

import com.krikbuzz.live.dto.PlayerDtos.*;
import com.krikbuzz.live.entity.CountryCacheEntity;
import com.krikbuzz.live.entity.MatchEntity;
import com.krikbuzz.live.entity.PlayerEntity;
import com.krikbuzz.live.entity.PlayerFormatStatEntity;
import com.krikbuzz.live.entity.PlayerMatchPerformanceEntity;
import com.krikbuzz.live.entity.ProviderScorecardEntryEntity;
import com.krikbuzz.live.provider.CricketProviderAdapter;
import com.krikbuzz.live.provider.CricketProviderDtos.ExternalCountryDto;
import com.krikbuzz.live.provider.CricketProviderDtos.ExternalPlayerFormatStatDto;
import com.krikbuzz.live.provider.CricketProviderDtos.ExternalPlayerInfoDto;
import com.krikbuzz.live.provider.CricketProviderDtos.ExternalPlayerSummaryDto;
import com.krikbuzz.live.repository.CountryCacheRepository;
import com.krikbuzz.live.repository.MatchRepository;
import com.krikbuzz.live.repository.PlayerFormatStatRepository;
import com.krikbuzz.live.repository.PlayerMatchPerformanceRepository;
import com.krikbuzz.live.repository.PlayerRepository;
import com.krikbuzz.live.repository.ProviderScorecardEntryRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Service
public class PlayerService {

    private static final Logger log = LoggerFactory.getLogger(PlayerService.class);

    private final PlayerRepository playerRepository;
    private final PlayerFormatStatRepository statRepository;
    private final PlayerMatchPerformanceRepository performanceRepository;
    private final CountryCacheRepository countryCacheRepository;
    private final ProviderScorecardEntryRepository scorecardEntryRepository;
    private final MatchRepository matchRepository;
    private final CricketProviderAdapter providerAdapter;
    private final JdbcTemplate jdbcTemplate;
    private final PlayerBiographyService biographyService;

    public PlayerService(
            PlayerRepository playerRepository,
            PlayerFormatStatRepository statRepository,
            PlayerMatchPerformanceRepository performanceRepository,
            CountryCacheRepository countryCacheRepository,
            ProviderScorecardEntryRepository scorecardEntryRepository,
            MatchRepository matchRepository,
            CricketProviderAdapter providerAdapter,
            JdbcTemplate jdbcTemplate,
            PlayerBiographyService biographyService
    ) {
        this.playerRepository = playerRepository;
        this.statRepository = statRepository;
        this.performanceRepository = performanceRepository;
        this.countryCacheRepository = countryCacheRepository;
        this.scorecardEntryRepository = scorecardEntryRepository;
        this.matchRepository = matchRepository;
        this.providerAdapter = providerAdapter;
        this.jdbcTemplate = jdbcTemplate;
        this.biographyService = biographyService;
    }

    @Transactional
    public List<PlayerSummaryDto> listPlayers(
            String search,
            String country,
            String role,
            String format,
            boolean syncIfMissing
    ) {
        String q = search != null ? search.trim() : "";
        if (syncIfMissing && !q.isBlank()
                && playerRepository.findByNameContainingIgnoreCase(q).isEmpty()
                && providerAdapter.isConfigured()
                && providerAdapter.hitsUsedToday() + 2 <= providerAdapter.dailyHitLimit()) {
            try {
                List<ExternalPlayerSummaryDto> remote = providerAdapter.searchPlayers(q, 0);
                Instant now = Instant.now();
                for (ExternalPlayerSummaryDto ext : remote) {
                    String localId = "cricapi-" + ext.externalId();
                    PlayerEntity entity = playerRepository.findById(localId).orElseGet(PlayerEntity::new);
                    entity.setId(localId);
                    entity.setExternalProvider(providerAdapter.providerName());
                    entity.setExternalPlayerId(ext.externalId());
                    entity.setName(ext.name());
                    entity.setCountry(ext.country());
                    if (entity.getDataState() == null) entity.setDataState("PARTIAL");
                    if (entity.getLastSyncedAt() == null) entity.setLastSyncedAt(now);
                    playerRepository.save(entity);
                }
            } catch (Exception ex) {
                log.warn("Player search provider sync failed: {}", ex.getMessage());
            }
        }

        String cFilter = country != null ? country.trim() : "";
        String rFilter = role != null ? role.trim() : "";
        String fFilter = format != null ? format.trim().toUpperCase(Locale.ROOT) : "";

        StringBuilder sql = new StringBuilder("""
                SELECT p.id, p.name, p.country, p.current_team, p.role, p.batting_style, p.bowling_style,
                       p.player_img, p.data_state, p.last_synced_at,
                       COALESCE(SUM(CASE WHEN s.stat_group = 'BATTING' THEN s.matches ELSE 0 END), 0) AS total_matches,
                       COALESCE(SUM(CASE WHEN s.stat_group = 'BATTING' THEN s.runs ELSE 0 END), 0) AS total_runs,
                       COALESCE(SUM(CASE WHEN s.stat_group = 'BOWLING' THEN s.wickets ELSE 0 END), 0) AS total_wickets
                FROM players p
                LEFT JOIN player_format_stats s ON s.player_id = p.id
                WHERE 1=1
                """);
        List<Object> args = new ArrayList<>();
        if (!q.isBlank()) {
            sql.append(" AND (LOWER(p.name) LIKE LOWER(?) OR LOWER(COALESCE(p.unique_name,'')) LIKE LOWER(?) OR LOWER(COALESCE(p.full_name,'')) LIKE LOWER(?))");
            args.add("%" + q + "%");
            args.add("%" + q + "%");
            args.add("%" + q + "%");
        }
        if (!cFilter.isBlank() && !"ALL".equalsIgnoreCase(cFilter)) {
            sql.append(" AND LOWER(p.country) LIKE LOWER(?)");
            args.add("%" + cFilter + "%");
        }
        if (!rFilter.isBlank() && !"ALL".equalsIgnoreCase(rFilter)) {
            sql.append(" AND LOWER(COALESCE(p.role,'')) LIKE LOWER(?)");
            args.add("%" + rFilter + "%");
        }
        if (!fFilter.isBlank() && !"ALL".equals(fFilter)) {
            sql.append(" AND EXISTS (SELECT 1 FROM player_format_stats sf WHERE sf.player_id = p.id AND UPPER(sf.format) = ?)");
            args.add(fFilter);
        }
        sql.append("""
                GROUP BY p.id, p.name, p.country, p.current_team, p.role, p.batting_style, p.bowling_style, p.player_img, p.data_state, p.last_synced_at
                ORDER BY total_matches DESC, total_runs DESC, p.name ASC
                LIMIT 60
                """);

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(sql.toString(), args.toArray());
        List<PlayerSummaryDto> results = new ArrayList<>(rows.size());
        for (Map<String, Object> row : rows) {
            String pid = String.valueOf(row.get("id"));
            List<String> formats = jdbcTemplate.queryForList(
                    "SELECT DISTINCT format FROM player_format_stats WHERE player_id = ? ORDER BY format ASC",
                    String.class,
                    pid
            );
            int tm = ((Number) row.get("total_matches")).intValue();
            int tr = ((Number) row.get("total_runs")).intValue();
            int tw = ((Number) row.get("total_wickets")).intValue();
            Object tsObj = row.get("last_synced_at");
            Instant syncedAt = tsObj instanceof java.sql.Timestamp ts ? ts.toInstant() : null;

            results.add(new PlayerSummaryDto(
                    pid,
                    String.valueOf(row.get("name")),
                    String.valueOf(row.get("country")),
                    (String) row.get("current_team"),
                    (String) row.get("role"),
                    (String) row.get("batting_style"),
                    (String) row.get("bowling_style"),
                    (String) row.get("player_img"),
                    String.valueOf(row.get("data_state")),
                    formats,
                    tm > 0 ? tm : null,
                    tr > 0 ? tr : null,
                    tw > 0 ? tw : null,
                    syncedAt
            ));
        }
        return results;
    }

    @Transactional
    public PlayerProfileDetailDto getPlayerProfile(String playerId, boolean refreshIfNeeded) {
        PlayerEntity player = playerRepository.findById(playerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Player not found"));

        List<PlayerFormatStatEntity> existingStats = statRepository.findByPlayerIdOrderByFormatAscStatGroupAsc(playerId);
        boolean stale = player.getLastSyncedAt() == null
                || Duration.between(player.getLastSyncedAt(), Instant.now()).toHours() >= 24;

        if (refreshIfNeeded && player.getExternalPlayerId() != null
                && (player.getPlayerImg() == null || stale)
                && providerAdapter.isConfigured()
                && providerAdapter.hitsUsedToday() + 2 <= providerAdapter.dailyHitLimit()) {
            try {
                Optional<ExternalPlayerInfoDto> infoOpt = providerAdapter.fetchPlayerInfo(player.getExternalPlayerId());
                if (infoOpt.isPresent()) {
                    ExternalPlayerInfoDto info = infoOpt.get();
                    player.setName(info.name());
                    player.setCountry(info.country());
                    player.setRole(info.role());
                    player.setBattingStyle(info.battingStyle());
                    player.setBowlingStyle(info.bowlingStyle());
                    player.setDateOfBirth(info.dateOfBirth());
                    player.setPlaceOfBirth(info.placeOfBirth());
                    player.setPlayerImg(info.playerImg());
                    player.setLastSyncedAt(Instant.now());
                    player.setDataState(info.formatStats().isEmpty() ? "PARTIAL" : "LIVE");
                    playerRepository.save(player);

                    if (!info.formatStats().isEmpty()) {
                        statRepository.deleteByPlayerId(playerId);
                        for (ExternalPlayerFormatStatDto s : info.formatStats()) {
                            PlayerFormatStatEntity entity = new PlayerFormatStatEntity();
                            entity.setPlayerId(playerId);
                            entity.setFormat(s.format());
                            entity.setStatGroup(s.statGroup());
                            entity.setMatches(s.matches());
                            entity.setInnings(s.innings());
                            entity.setRuns(s.runs());
                            entity.setAverage(s.average());
                            entity.setStrikeRate(s.strikeRate());
                            entity.setHighestScore(s.highestScore());
                            entity.setFifties(s.fifties());
                            entity.setHundreds(s.hundreds());
                            entity.setFours(s.fours());
                            entity.setSixes(s.sixes());
                            entity.setOvers(s.overs());
                            entity.setWickets(s.wickets());
                            entity.setEconomy(s.economy());
                            entity.setBowlingStrikeRate(s.bowlingStrikeRate());
                            entity.setBestFigures(s.bestFigures());
                            entity.setFourWickets(s.fourWickets());
                            entity.setFiveWickets(s.fiveWickets());
                            entity.setCatches(s.catches());
                            entity.setStumpings(s.stumpings());
                            entity.setRunOuts(s.runOuts());
                            statRepository.save(entity);
                        }
                        existingStats = statRepository.findByPlayerIdOrderByFormatAscStatGroupAsc(playerId);
                    }
                }
            } catch (Exception ex) {
                log.warn("Failed to refresh CricAPI player info for {}: {}", playerId, ex.getMessage());
            }
        }

        List<FormatStatDto> formatStats = existingStats.stream()
                .map(s -> new FormatStatDto(
                        s.getFormat(),
                        s.getStatGroup(),
                        s.getMatches(),
                        s.getInnings(),
                        s.getRuns(),
                        s.getAverage(),
                        s.getStrikeRate(),
                        s.getHighestScore(),
                        s.getFifties(),
                        s.getHundreds(),
                        s.getFours(),
                        s.getSixes(),
                        s.getOvers(),
                        s.getWickets(),
                        s.getEconomy(),
                        s.getBowlingStrikeRate(),
                        s.getBestFigures(),
                        s.getFourWickets(),
                        s.getFiveWickets(),
                        s.getCatches(),
                        s.getStumpings(),
                        s.getRunOuts()
                ))
                .toList();

        List<PlayerMatchPerformanceEntity> csPerfs = performanceRepository.findByPlayerIdOrderByMatchDateDesc(playerId);
        List<PlayerMatchAppearanceDto> matchHistory = !csPerfs.isEmpty()
                ? csPerfs.stream().map(p -> {
                    String perfText = p.getBatInnings() > 0 && p.getBowlBalls() > 0
                            ? p.getRunsScored() + (p.isNotOut() ? "*" : "") + " (" + p.getBallsFaced() + "b) & " + p.getWicketsTaken() + "/" + p.getRunsConceded()
                            : p.getBatInnings() > 0
                            ? p.getRunsScored() + (p.isNotOut() ? "*" : "") + " (" + p.getBallsFaced() + "b, " + p.getFours() + "x4, " + p.getSixes() + "x6)"
                            : p.getBowlBalls() > 0
                            ? p.getWicketsTaken() + "/" + p.getRunsConceded() + " (" + (p.getBowlBalls() / 6) + "." + (p.getBowlBalls() % 6) + " ov)"
                            : "Did not bat/bowl";
                    return new PlayerMatchAppearanceDto(
                            p.getExternalMatchId(),
                            p.getTeamPlayedFor() + " vs " + p.getOpponent(),
                            p.getMatchDate(),
                            p.getTournament(),
                            p.getFormat(),
                            p.getResultText() != null ? p.getResultText() : "Completed",
                            1,
                            p.getBowlBalls() > 0 && p.getBatInnings() == 0 ? "BOWLER" : "BATTER",
                            perfText
                    );
                }).toList()
                : buildMatchHistory(player.getName());

        Map<String, List<PlayerMatchPerformanceEntity>> byTeam = new LinkedHashMap<>();
        for (PlayerMatchPerformanceEntity p : csPerfs) {
            byTeam.computeIfAbsent(p.getTeamPlayedFor(), k -> new ArrayList<>()).add(p);
        }
        List<PlayerTeamStintDto> teamsRepresented = byTeam.entrySet().stream()
                .map(e -> {
                    List<PlayerMatchPerformanceEntity> list = e.getValue();
                    String minDate = list.stream().map(PlayerMatchPerformanceEntity::getMatchDate).min(String::compareTo).orElse("—");
                    String maxDate = list.stream().map(PlayerMatchPerformanceEntity::getMatchDate).max(String::compareTo).orElse("—");
                    return new PlayerTeamStintDto(e.getKey(), minDate, maxDate, list.size());
                })
                .toList();

        int pomAwards = (int) csPerfs.stream().filter(PlayerMatchPerformanceEntity::isPlayerOfMatch).count();
        biographyService.enrichIfNeeded(player, csPerfs, refreshIfNeeded);

        String derivedIntlDebut = player.getIntlDebut();
        if (derivedIntlDebut == null) {
            derivedIntlDebut = csPerfs.stream()
                    .filter(p -> "TEST".equals(p.getFormat()) || "ODI".equals(p.getFormat()) || "T20I".equals(p.getFormat()))
                    .map(p -> p.getMatchDate() + " (" + p.getFormat() + " — First Cricsheet Record)")
                    .min(String::compareTo)
                    .orElse(null);
        }
        String derivedDomDebut = player.getDomesticDebut();
        if (derivedDomDebut == null) {
            derivedDomDebut = csPerfs.stream()
                    .filter(p -> "IPL".equals(p.getFormat()) || "DOMESTIC".equals(p.getFormat()))
                    .map(p -> p.getMatchDate() + " (" + p.getFormat() + " — First Cricsheet Record)")
                    .min(String::compareTo)
                    .orElse(null);
        }

        List<String> awardsList = biographyService.parseAwards(player.getBiographyAwards());
        Integer age = biographyService.computeAge(player.getDateOfBirth());

        PlayerDataAvailabilityDto availability = new PlayerDataAvailabilityDto(
                player.getDateOfBirth() != null || player.getPlaceOfBirth() != null || player.getFullName() != null || !csPerfs.isEmpty(),
                !formatStats.isEmpty(),
                matchHistory.size(),
                derivedIntlDebut != null || derivedDomDebut != null
                        || player.getTestDebutDate() != null
                        || player.getOdiDebutDate() != null
                        || player.getT20iDebutDate() != null,
                !teamsRepresented.isEmpty(),
                pomAwards > 0 || !awardsList.isEmpty(),
                false,
                !csPerfs.isEmpty()
                        ? "Historical stats & debuts sourced from Cricsheet (ODC-By); verified biography enriched via Wikidata (CC0) in Neon PostgreSQL."
                        : formatStats.isEmpty()
                        ? "CricAPI free tier returned bio metadata only for this player; format-wise career stats are unavailable."
                        : "Format-wise statistics synced from CricAPI; match history derived from persisted scorecards."
        );

        return new PlayerProfileDetailDto(
                player.getId(),
                player.getName(),
                player.getFullName(),
                player.getCountry(),
                player.getNationality(),
                player.getCurrentTeam(),
                player.getRole(),
                player.getBattingStyle(),
                player.getBowlingStyle(),
                player.getDateOfBirth(),
                age,
                player.getPlaceOfBirth(),
                player.getHeight(),
                player.getPlayerImg(),
                derivedIntlDebut,
                derivedDomDebut,
                player.getTestDebutDate(),
                player.getOdiDebutDate(),
                player.getT20iDebutDate(),
                awardsList,
                player.getBiographySource(),
                player.getDataState(),
                player.getDataSource(),
                player.getLastSyncedAt(),
                formatStats,
                matchHistory,
                teamsRepresented,
                pomAwards,
                availability
        );
    }

    private List<PlayerMatchAppearanceDto> buildMatchHistory(String playerName) {
        if (playerName == null || playerName.isBlank()) return List.of();
        List<ProviderScorecardEntryEntity> entries =
                scorecardEntryRepository.findByPlayerNameContainingIgnoreCaseOrderByIdDesc(playerName.trim());
        if (entries.isEmpty()) return List.of();

        Map<String, MatchEntity> matchCache = new HashMap<>();
        List<PlayerMatchAppearanceDto> history = new ArrayList<>();
        for (ProviderScorecardEntryEntity e : entries) {
            MatchEntity m = matchCache.computeIfAbsent(e.getMatchId(), id -> matchRepository.findById(id).orElse(null));
            String opponent = m != null ? (m.getTeamACode() + " vs " + m.getTeamBCode()) : e.getMatchId();
            String date = (m != null && m.getStartTime() != null) ? m.getStartTime().toString().substring(0, 10) : "—";
            String tournament = m != null ? m.getSeries() : "Synced Match";
            String format = m != null ? m.getFormat() : "—";
            String result = (m != null && m.getProviderMessage() != null) ? m.getProviderMessage() : (m != null ? m.getStatus() : "—");
            String perf = "BATTER".equals(e.getEntryType())
                    ? e.getRuns() + " (" + e.getBalls() + "b, " + e.getFours() + "x4, " + e.getSixes() + "x6)"
                    : e.getWickets() + "/" + e.getRuns() + " (" + (e.getOvers() != null ? e.getOvers() : "0.0") + " ov)";

            history.add(new PlayerMatchAppearanceDto(
                    e.getMatchId(),
                    opponent,
                    date,
                    tournament,
                    format,
                    result,
                    e.getInningsNumber(),
                    e.getEntryType(),
                    perf
            ));
        }
        return history;
    }

    @Transactional
    public List<CountryCacheDto> listCountries(boolean syncIfEmpty) {
        List<CountryCacheEntity> cached = countryCacheRepository.findAll();
        if (syncIfEmpty && cached.isEmpty()
                && providerAdapter.isConfigured()
                && providerAdapter.hitsUsedToday() + 2 <= providerAdapter.dailyHitLimit()) {
            try {
                List<ExternalCountryDto> remote = providerAdapter.fetchCountries(0);
                Instant now = Instant.now();
                for (ExternalCountryDto c : remote) {
                    CountryCacheEntity entity = new CountryCacheEntity();
                    entity.setId(c.id());
                    entity.setName(c.name());
                    entity.setFlagUrl(c.flagUrl());
                    entity.setLastSyncedAt(now);
                    countryCacheRepository.save(entity);
                }
                cached = countryCacheRepository.findAll();
            } catch (Exception ex) {
                log.warn("Countries provider sync failed: {}", ex.getMessage());
            }
        }
        return cached.stream()
                .map(c -> new CountryCacheDto(c.getId(), c.getName(), c.getFlagUrl(), c.getLastSyncedAt()))
                .toList();
    }

    public InternationalPlayerPageDto listInternationalPlayers(
            String search,
            String country,
            String format,
            String status,
            String gender,
            String role,
            int page,
            int size
    ) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 60));
        int offset = safePage * safeSize;

        String q = search != null ? search.trim() : "";
        String cFilter = country != null ? country.trim() : "";
        String fFilter = format != null ? format.trim().toUpperCase(Locale.ROOT) : "";
        String sFilter = status != null ? status.trim().toUpperCase(Locale.ROOT) : "";
        String gFilter = gender != null ? gender.trim() : "";
        String rFilter = role != null ? role.trim() : "";

        StringBuilder where = new StringBuilder(" WHERE p.is_international = TRUE ");
        List<Object> args = new ArrayList<>();

        if (!q.isBlank()) {
            where.append(" AND (LOWER(p.name) LIKE LOWER(?) OR LOWER(COALESCE(p.full_name,'')) LIKE LOWER(?) OR LOWER(COALESCE(p.unique_name,'')) LIKE LOWER(?))");
            args.add("%" + q + "%");
            args.add("%" + q + "%");
            args.add("%" + q + "%");
        }
        if (!cFilter.isBlank() && !"ALL".equalsIgnoreCase(cFilter)) {
            where.append(" AND LOWER(p.country) = LOWER(?)");
            args.add(cFilter);
        }
        if (!fFilter.isBlank() && !"ALL".equals(fFilter)) {
            where.append(" AND (',' || UPPER(COALESCE(p.cached_formats,'')) || ',') LIKE ?");
            args.add("%," + fFilter + ",%");
        }
        if (!sFilter.isBlank() && !"ALL".equals(sFilter)) {
            String normalizedStatus = switch (sFilter) {
                case "ACTIVE" -> "RECENTLY_ACTIVE";
                case "RETIRED" -> "HISTORICAL";
                default -> sFilter;
            };
            where.append(" AND UPPER(COALESCE(p.active_status,'')) = ?");
            args.add(normalizedStatus);
        }
        if (!gFilter.isBlank() && !"ALL".equalsIgnoreCase(gFilter)) {
            where.append(" AND LOWER(COALESCE(p.gender,'')) = LOWER(?)");
            args.add(gFilter);
        }
        if (!rFilter.isBlank() && !"ALL".equalsIgnoreCase(rFilter)) {
            where.append(" AND LOWER(COALESCE(p.role,'')) LIKE LOWER(?)");
            args.add("%" + rFilter + "%");
        }

        Long totalCountObj = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM players p " + where,
                Long.class,
                args.toArray()
        );
        long totalCount = totalCountObj != null ? totalCountObj : 0L;
        int totalPages = (int) Math.ceil((double) totalCount / safeSize);

        String dataSql = """
                SELECT p.id, p.name, p.full_name, p.country, p.gender, p.active_status,
                       p.role, p.batting_style, p.bowling_style, p.player_img,
                       p.data_state, p.biography_source, p.cached_formats,
                       p.cached_total_matches, p.cached_total_runs, p.cached_total_wickets,
                       p.last_intl_match_date
                FROM players p
                """ + where + " ORDER BY p.cached_total_matches DESC, p.cached_total_runs DESC, p.name ASC LIMIT ? OFFSET ?";
        List<Object> dataArgs = new ArrayList<>(args);
        dataArgs.add(safeSize);
        dataArgs.add(offset);

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(dataSql, dataArgs.toArray());
        List<InternationalPlayerItemDto> items = new ArrayList<>(rows.size());
        for (Map<String, Object> row : rows) {
            String fmtStr = (String) row.get("cached_formats");
            List<String> formats = (fmtStr != null && !fmtStr.isBlank())
                    ? Arrays.stream(fmtStr.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList()
                    : List.of();
            items.add(new InternationalPlayerItemDto(
                    String.valueOf(row.get("id")),
                    String.valueOf(row.get("name")),
                    (String) row.get("full_name"),
                    String.valueOf(row.get("country")),
                    (String) row.get("gender"),
                    (String) row.get("active_status"),
                    (String) row.get("role"),
                    (String) row.get("batting_style"),
                    (String) row.get("bowling_style"),
                    (String) row.get("player_img"),
                    String.valueOf(row.get("data_state")),
                    (String) row.get("biography_source"),
                    formats,
                    ((Number) row.get("cached_total_matches")).intValue(),
                    ((Number) row.get("cached_total_runs")).intValue(),
                    ((Number) row.get("cached_total_wickets")).intValue(),
                    (String) row.get("last_intl_match_date")
            ));
        }

        List<CountryCountDto> countries = jdbcTemplate.query(
                """
                SELECT country, COUNT(*) AS cnt
                FROM players
                WHERE is_international = TRUE AND country IS NOT NULL AND country <> 'Registered'
                GROUP BY country
                ORDER BY cnt DESC, country ASC
                """,
                (rs, rowNum) -> new CountryCountDto(rs.getString("country"), rs.getLong("cnt"))
        );

        Map<String, Object> covRow = jdbcTemplate.queryForMap("""
                SELECT
                    COUNT(*) AS total_intl,
                    SUM(CASE WHEN LOWER(COALESCE(gender,'')) = 'men' THEN 1 ELSE 0 END) AS men_cnt,
                    SUM(CASE WHEN LOWER(COALESCE(gender,'')) = 'women' THEN 1 ELSE 0 END) AS women_cnt,
                    SUM(CASE WHEN UPPER(COALESCE(active_status,'')) IN ('RECENTLY_ACTIVE', 'ACTIVE') THEN 1 ELSE 0 END) AS recently_active_cnt,
                    SUM(CASE WHEN UPPER(COALESCE(active_status,'')) IN ('HISTORICAL', 'RETIRED') THEN 1 ELSE 0 END) AS historical_cnt,
                    SUM(CASE WHEN UPPER(COALESCE(active_status,'')) = 'EXHIBITION_ONLY' THEN 1 ELSE 0 END) AS exhibition_cnt,
                    SUM(CASE WHEN (',' || UPPER(COALESCE(cached_formats,'')) || ',') LIKE '%,TEST,%' THEN 1 ELSE 0 END) AS test_cnt,
                    SUM(CASE WHEN (',' || UPPER(COALESCE(cached_formats,'')) || ',') LIKE '%,ODI,%' THEN 1 ELSE 0 END) AS odi_cnt,
                    SUM(CASE WHEN (',' || UPPER(COALESCE(cached_formats,'')) || ',') LIKE '%,T20I,%' THEN 1 ELSE 0 END) AS t20i_cnt,
                    SUM(CASE WHEN date_of_birth IS NOT NULL OR player_img IS NOT NULL THEN 1 ELSE 0 END) AS bio_cnt,
                    SUM(CASE WHEN player_img IS NOT NULL THEN 1 ELSE 0 END) AS photo_cnt,
                    SUM(CASE WHEN cached_total_matches > 0 THEN 1 ELSE 0 END) AS stats_cnt
                FROM players
                WHERE is_international = TRUE
                """);

        InternationalCoverageDto coverage = new InternationalCoverageDto(
                toLong(covRow.get("total_intl")),
                countries.size(),
                toLong(covRow.get("men_cnt")),
                toLong(covRow.get("women_cnt")),
                toLong(covRow.get("recently_active_cnt")),
                toLong(covRow.get("historical_cnt")),
                toLong(covRow.get("exhibition_cnt")),
                toLong(covRow.get("test_cnt")),
                toLong(covRow.get("odi_cnt")),
                toLong(covRow.get("t20i_cnt")),
                toLong(covRow.get("bio_cnt")),
                toLong(covRow.get("photo_cnt")),
                toLong(covRow.get("stats_cnt"))
        );

        return new InternationalPlayerPageDto(
                items,
                totalCount,
                safePage,
                safeSize,
                totalPages,
                countries,
                coverage,
                "Match & career statistics sourced from Cricsheet (ODC-By); biographies from Wikidata (CC0); player portraits from Wikimedia Commons (CC BY-SA / Public Domain)."
        );
    }

    private long toLong(Object val) {
        return val instanceof Number n ? n.longValue() : 0L;
    }
}
