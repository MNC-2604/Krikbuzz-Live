package com.krikbuzz.live.service;

import com.krikbuzz.live.config.RawBallWebSocketHandler;
import com.krikbuzz.live.dto.MatchDtos.BallDeliveryDto;
import com.krikbuzz.live.dto.MatchDtos.RecordDeliveryRequest;
import com.krikbuzz.live.entity.InningsEntity;
import com.krikbuzz.live.entity.MatchEntity;
import com.krikbuzz.live.repository.InningsRepository;
import com.krikbuzz.live.repository.MatchRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.env.Environment;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Always-live demo match ("demo") simulator.
 * Emits at least one persisted ball every 2.5 seconds, loops indefinitely,
 * and broadcasts over both STOMP (/topic/matches/demo/deliveries) and raw /ws.
 */
@Service
public class DemoMatchSimulatorService {

    public static final String DEMO_MATCH_ID = "demo";
    private static final Logger log = LoggerFactory.getLogger(DemoMatchSimulatorService.class);

    private static final List<String> BATTERS = List.of(
            "R. Sharma", "V. Kohli", "S. Yadav", "H. Pandya", "R. Pant",
            "R. Jadeja", "A. Patel", "K. Yadav", "J. Bumrah", "M. Siraj", "A. Singh"
    );
    private static final List<String> BOWLERS = List.of(
            "M. Starc", "P. Cummins", "J. Hazlewood", "A. Zampa", "G. Maxwell"
    );

    private final MatchRepository matchRepository;
    private final InningsRepository inningsRepository;
    private final BallDeliveryService ballDeliveryService;
    private final SimpMessagingTemplate messagingTemplate;
    private final RawBallWebSocketHandler rawBallWebSocketHandler;
    private final AiCommentaryService aiCommentaryService;
    private final Environment environment;

    private final AtomicBoolean running = new AtomicBoolean(false);

    public DemoMatchSimulatorService(
            MatchRepository matchRepository,
            InningsRepository inningsRepository,
            BallDeliveryService ballDeliveryService,
            SimpMessagingTemplate messagingTemplate,
            RawBallWebSocketHandler rawBallWebSocketHandler,
            AiCommentaryService aiCommentaryService,
            Environment environment
    ) {
        this.matchRepository = matchRepository;
        this.inningsRepository = inningsRepository;
        this.ballDeliveryService = ballDeliveryService;
        this.messagingTemplate = messagingTemplate;
        this.rawBallWebSocketHandler = rawBallWebSocketHandler;
        this.aiCommentaryService = aiCommentaryService;
        this.environment = environment;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void onReady() {
        for (String profile : environment.getActiveProfiles()) {
            if ("test".equalsIgnoreCase(profile)) {
                return;
            }
        }
        try {
            ensureDemoMatch();
            running.set(true);
            log.info("Always-live demo match '{}' initialized and simulator started.", DEMO_MATCH_ID);
        } catch (Exception e) {
            log.warn("Could not initialize demo match on startup: {}", e.getMessage());
        }
    }

    @Transactional
    public void ensureDemoMatch() {
        ensureMatchExists(DEMO_MATCH_ID);
    }

    @Transactional
    public void ensureMatchExists(String matchId) {
        MatchEntity match = matchRepository.findById(matchId).orElse(null);
        if (match == null) {
            match = new MatchEntity();
            match.setId(matchId);
            match.setSeries("Krikbuzz Always-Live Demo T20");
            match.setFormat("T20I");
            match.setCategory("International");
            match.setStatus("LIVE");
            match.setTeamACode("IND");
            match.setTeamAName("India");
            match.setTeamBCode("AUS");
            match.setTeamBName("Australia");
            match.setVenue("Wankhede Stadium, Mumbai");
            match.setStartTime(Instant.now());
            match.setDataState("DEMO");
            matchRepository.save(match);
        } else if (!"LIVE".equalsIgnoreCase(match.getStatus())) {
            match.setStatus("LIVE");
            matchRepository.save(match);
        }

        List<InningsEntity> innings = inningsRepository.findByMatchIdOrderByInningsNumberAsc(matchId);
        if (innings.isEmpty()) {
            createFreshInnings(match, 1, "IND");
        }
    }

    @Scheduled(fixedDelay = 2500)
    public void tick() {
        if (!running.get()) {
            return;
        }
        try {
            simulateSingleBall(DEMO_MATCH_ID);
        } catch (Exception e) {
            log.debug("Demo simulator tick skipped: {}", e.getMessage());
        }
    }

    public synchronized BallDeliveryDto simulateSingleBall(String matchId) {
        ensureMatchExists(matchId);
        List<InningsEntity> inningsList = inningsRepository.findByMatchIdOrderByInningsNumberAsc(matchId);
        InningsEntity current = inningsList.stream()
                .filter(i -> !i.isCompleted())
                .findFirst()
                .orElse(null);

        if (current == null) {
            resetInningsForLoop(matchId);
            inningsList = inningsRepository.findByMatchIdOrderByInningsNumberAsc(matchId);
            current = inningsList.get(0);
        }

        RecordDeliveryRequest req = generateRandomDelivery(current);
        BallDeliveryDto persisted = ballDeliveryService.recordDelivery(matchId, req);

        messagingTemplate.convertAndSend("/topic/matches/" + matchId + "/deliveries", persisted);
        rawBallWebSocketHandler.broadcastDelivery(persisted);
        aiCommentaryService.generateAndBroadcastCommentaryAsync(persisted);
        return persisted;
    }

    public void start() {
        running.set(true);
    }

    public void stop() {
        running.set(false);
    }

    public boolean isRunning() {
        return running.get();
    }

    private void resetInningsForLoop(String matchId) {
        MatchEntity match = matchRepository.findById(matchId).orElseThrow();
        match.setStatus("LIVE");
        matchRepository.save(match);
        List<InningsEntity> inningsList = inningsRepository.findByMatchIdOrderByInningsNumberAsc(matchId);
        InningsEntity inn = inningsList.get(0);
        inn.setTotalRuns(0);
        inn.setWickets(0);
        inn.setLegalBalls(0);
        inn.setExtrasWide(0);
        inn.setExtrasNoBall(0);
        inn.setExtrasBye(0);
        inn.setExtrasLegBye(0);
        inn.setStrikerName(BATTERS.get(0));
        inn.setNonStrikerName(BATTERS.get(1));
        inn.setCurrentBowlerName(BOWLERS.get(0));
        inn.setCompleted(false);
        inn.setResultNote(null);
        inningsRepository.save(inn);
    }

    private void createFreshInnings(MatchEntity match, int inningsNumber, String battingTeamCode) {
        InningsEntity inn = new InningsEntity();
        inn.setMatch(match);
        inn.setInningsNumber(inningsNumber);
        inn.setBattingTeamCode(battingTeamCode);
        inn.setTotalRuns(0);
        inn.setWickets(0);
        inn.setLegalBalls(0);
        inn.setMaxOvers(20);
        inn.setStrikerName(BATTERS.get(0));
        inn.setNonStrikerName(BATTERS.get(1));
        inn.setCurrentBowlerName(BOWLERS.get(0));
        inn.setCompleted(false);
        inningsRepository.save(inn);
    }

    private RecordDeliveryRequest generateRandomDelivery(InningsEntity current) {
        int roll = ThreadLocalRandom.current().nextInt(100);
        String outcome;
        int runs;
        boolean wicket = false;
        String commentary;

        if (roll < 28) {
            outcome = "0"; runs = 0; commentary = "Good length delivery, defended solidly.";
        } else if (roll < 58) {
            outcome = "1"; runs = 1; commentary = "Pushed into the gap for a quick single.";
        } else if (roll < 72) {
            outcome = "2"; runs = 2; commentary = "Placed cleanly through mid-wicket for a brace.";
        } else if (roll < 84) {
            outcome = "4"; runs = 4; commentary = "Cracking drive racing away to the boundary!";
        } else if (roll < 91) {
            outcome = "6"; runs = 6; commentary = "Launched high and handsome over long-on for SIX!";
        } else if (roll < 95) {
            outcome = "WD"; runs = 1; commentary = "Drifting down leg, called wide.";
        } else {
            outcome = "W"; runs = 0; wicket = true; commentary = "OUT! Clean strike through the gate!";
        }

        int nextBatterIdx = Math.min(BATTERS.size() - 1, current.getWickets() + 2);
        String nextBowler = BOWLERS.get(((current.getLegalBalls() / 6) + 1) % BOWLERS.size());

        return new RecordDeliveryRequest(
                current.getInningsNumber(),
                null,
                outcome,
                runs,
                null,
                null,
                null,
                wicket,
                wicket ? BATTERS.get(nextBatterIdx) : null,
                nextBowler,
                commentary,
                Instant.now()
        );
    }
}
