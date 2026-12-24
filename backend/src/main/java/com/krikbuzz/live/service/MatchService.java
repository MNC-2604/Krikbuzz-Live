package com.krikbuzz.live.service;

import com.krikbuzz.live.dto.MatchDtos.*;
import com.krikbuzz.live.entity.BallDeliveryEntity;
import com.krikbuzz.live.entity.InningsEntity;
import com.krikbuzz.live.entity.MatchEntity;
import com.krikbuzz.live.entity.ProviderScorecardEntryEntity;
import com.krikbuzz.live.repository.BallDeliveryRepository;
import com.krikbuzz.live.repository.InningsRepository;
import com.krikbuzz.live.repository.MatchRepository;
import com.krikbuzz.live.repository.ProviderScorecardEntryRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@Service
public class MatchService {

    private final MatchRepository matchRepository;
    private final InningsRepository inningsRepository;
    private final BallDeliveryRepository ballDeliveryRepository;
    private final ProviderScorecardEntryRepository providerScorecardEntryRepository;

    public MatchService(
            MatchRepository matchRepository,
            InningsRepository inningsRepository,
            BallDeliveryRepository ballDeliveryRepository,
            ProviderScorecardEntryRepository providerScorecardEntryRepository
    ) {
        this.matchRepository = matchRepository;
        this.inningsRepository = inningsRepository;
        this.ballDeliveryRepository = ballDeliveryRepository;
        this.providerScorecardEntryRepository = providerScorecardEntryRepository;
    }

    @Transactional(readOnly = true)
    public List<MatchSummaryDto> listMatches(String status) {
        List<MatchEntity> matches = (status != null && !status.isBlank())
                ? matchRepository.findByStatus(status.trim().toUpperCase(Locale.ROOT))
                : matchRepository.findAll();

        return matches.stream().map(this::toSummary).toList();
    }

    @Transactional(readOnly = true)
    public MatchSummaryDto getMatch(String matchId) {
        MatchEntity match = matchRepository.findById(matchId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));
        return toSummary(match);
    }

    @Transactional(readOnly = true)
    public MatchScorecardDto getScorecard(String matchId) {
        MatchEntity match = matchRepository.findById(matchId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));

        List<InningsEntity> inningsList = inningsRepository.findByMatchIdOrderByInningsNumberAsc(matchId);
        List<BallDeliveryEntity> allDeliveries = ballDeliveryRepository.findByMatchIdOrderBySequenceNumberAsc(matchId);

        List<InningsScorecardDto> inningsScorecards = new ArrayList<>();
        for (InningsEntity inn : inningsList) {
            List<BallDeliveryEntity> innDeliveries = allDeliveries.stream()
                    .filter(d -> d.getInningsNumber() == inn.getInningsNumber())
                    .toList();

            Map<String, int[]> batterAcc = new LinkedHashMap<>();
            Map<String, int[]> bowlerAcc = new LinkedHashMap<>();

            for (BallDeliveryEntity d : innDeliveries) {
                if (d.getStrikerName() != null) {
                    int[] b = batterAcc.computeIfAbsent(d.getStrikerName(), k -> new int[4]);
                    b[0] += d.getBatRuns();
                    if (!"WD".equals(d.getExtraType())) {
                        b[1] += 1;
                    }
                    if (d.getBatRuns() == 4) b[2] += 1;
                    if (d.getBatRuns() == 6) b[3] += 1;
                }
                if (d.getBowlerName() != null) {
                    int[] bw = bowlerAcc.computeIfAbsent(d.getBowlerName(), k -> new int[3]);
                    if (d.isLegalDelivery()) {
                        bw[0] += 1;
                    }
                    if (!"B".equals(d.getExtraType()) && !"LB".equals(d.getExtraType())) {
                        bw[1] += d.getRunsScored();
                    }
                    if (d.isWicket()) {
                        bw[2] += 1;
                    }
                }
            }

            List<BatterScorecardLine> batters = batterAcc.entrySet().stream()
                    .map(e -> {
                        int[] s = e.getValue();
                        String sr = s[1] > 0 ? String.format(Locale.US, "%.1f", (s[0] * 100.0) / s[1]) : "0.0";
                        return new BatterScorecardLine(e.getKey(), s[0], s[1], s[2], s[3], sr);
                    })
                    .toList();

            List<BowlerScorecardLine> bowlers = bowlerAcc.entrySet().stream()
                    .map(e -> {
                        int[] s = e.getValue();
                        return new BowlerScorecardLine(
                                e.getKey(),
                                BallDeliveryService.formatOvers(s[0]),
                                s[1],
                                s[2],
                                BallDeliveryService.calcRunRate(s[1], s[0])
                        );
                    })
                    .toList();

            if (batters.isEmpty() && bowlers.isEmpty()) {
                List<ProviderScorecardEntryEntity> syncedEntries =
                        providerScorecardEntryRepository.findByMatchIdAndInningsNumberOrderBySortOrderAsc(
                                matchId,
                                inn.getInningsNumber()
                        );
                batters = syncedEntries.stream()
                        .filter(e -> "BATTER".equals(e.getEntryType()))
                        .map(e -> new BatterScorecardLine(
                                e.getPlayerName(),
                                e.getRuns(),
                                e.getBalls(),
                                e.getFours(),
                                e.getSixes(),
                                e.getStrikeRate() != null ? e.getStrikeRate() : "0.0"
                        ))
                        .toList();
                bowlers = syncedEntries.stream()
                        .filter(e -> "BOWLER".equals(e.getEntryType()))
                        .map(e -> new BowlerScorecardLine(
                                e.getPlayerName(),
                                e.getOvers() != null ? e.getOvers() : "0.0",
                                e.getRuns(),
                                e.getWickets(),
                                e.getEconomy() != null ? e.getEconomy() : "0.00"
                        ))
                        .toList();
            }

            int extrasTotal = inn.getExtrasWide() + inn.getExtrasNoBall() + inn.getExtrasBye() + inn.getExtrasLegBye();
            inningsScorecards.add(new InningsScorecardDto(
                    inn.getInningsNumber(),
                    inn.getBattingTeamCode(),
                    inn.getTotalRuns(),
                    inn.getWickets(),
                    BallDeliveryService.formatOvers(inn.getLegalBalls()),
                    BallDeliveryService.calcRunRate(inn.getTotalRuns(), inn.getLegalBalls()),
                    inn.getTargetRuns(),
                    inn.isCompleted(),
                    inn.getResultNote(),
                    new ExtrasBreakdownDto(
                            inn.getExtrasWide(),
                            inn.getExtrasNoBall(),
                            inn.getExtrasBye(),
                            inn.getExtrasLegBye(),
                            extrasTotal
                    ),
                    batters,
                    bowlers
            ));
        }

        return new MatchScorecardDto(match.getId(), match.getSeries(), match.getStatus(), inningsScorecards);
    }

    @Transactional(readOnly = true)
    public List<BallDeliveryDto> getBallsSince(String matchId, long sinceSequence) {
        if (!matchRepository.existsById(matchId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        }
        Map<Integer, InningsEntity> inningsByNum = new HashMap<>();
        for (InningsEntity inn : inningsRepository.findByMatchIdOrderByInningsNumberAsc(matchId)) {
            inningsByNum.put(inn.getInningsNumber(), inn);
        }

        List<BallDeliveryEntity> list = ballDeliveryRepository
                .findByMatchIdAndSequenceNumberGreaterThanOrderBySequenceNumberAsc(matchId, sinceSequence);

        return list.stream().map(d -> {
            InningsEntity inn = inningsByNum.get(d.getInningsNumber());
            int legalBalls = parseOversToBalls(d.getOversDisplay());
            return BallDeliveryService.toDto(
                    d,
                    legalBalls,
                    inn != null && inn.isCompleted(),
                    inn != null ? inn.getResultNote() : null
            );
        }).toList();
    }

    private int parseOversToBalls(String overs) {
        if (overs == null || !overs.contains(".")) return 0;
        String[] parts = overs.split("\\.");
        return Integer.parseInt(parts[0]) * 6 + Integer.parseInt(parts[1]);
    }

    private MatchSummaryDto toSummary(MatchEntity match) {
        List<InningsSummaryDto> innings = inningsRepository
                .findByMatchIdOrderByInningsNumberAsc(match.getId())
                .stream()
                .map(i -> new InningsSummaryDto(
                        i.getInningsNumber(),
                        i.getBattingTeamCode(),
                        i.getTotalRuns(),
                        i.getWickets(),
                        BallDeliveryService.formatOvers(i.getLegalBalls()),
                        BallDeliveryService.calcRunRate(i.getTotalRuns(), i.getLegalBalls()),
                        i.getTargetRuns(),
                        i.isCompleted(),
                        i.getResultNote()
                ))
                .toList();

        return new MatchSummaryDto(
                match.getId(),
                match.getSeries(),
                match.getFormat(),
                match.getCategory(),
                match.getStatus(),
                match.getTeamACode(),
                match.getTeamAName(),
                match.getTeamBCode(),
                match.getTeamBName(),
                match.getVenue(),
                match.getStartTime(),
                innings,
                match.getDataState() != null ? match.getDataState() : "DEMO",
                match.getLastSyncedAt(),
                match.getProviderMessage()
        );
    }
}
