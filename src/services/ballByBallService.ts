import type {
  BatterCreaseStats,
  BowlerSpellStats,
  DeliveryEvent,
  DeliveryOutcomeType,
  ExtrasSummary,
  FallOfWicket,
  StreamConnectionStatus,
  StreamMode,
} from '../types/cricket.ts';

export interface VariableDemoIntervalConfig {
  minDelayMs: number;
  maxDelayMs: number;
  overBreakExtraMs: number;
  wicketExtraMs: number;
}

export const DEFAULT_DEMO_INTERVAL_CONFIG: VariableDemoIntervalConfig = {
  minDelayMs: 4200,
  maxDelayMs: 10800,
  overBreakExtraMs: 4500,
  wicketExtraMs: 5500,
};

/**
 * Spring Boot WebSocket / STOMP Integration Contract (Prepared for Backend Integration)
 * - Endpoint: ws://<host>/ws-cricket
 * - Topic: /topic/matches/{matchId}/deliveries
 * - Replay: /app/matches/{matchId}/replay?sinceSequence={lastSequence}
 *
 * Supports two explicit modes:
 * - 'demo': Variable realistic intervals simulating cricket gaps, clearly labelled DEMO.
 * - 'live-ws': Real Live Mode — NEVER generates artificial deliveries; only emits
 *   events ingested from the cricket data provider / Spring Boot WebSocket.
 */
export interface BallByBallStreamContract {
  getMode(): StreamMode;
  setMode(mode: StreamMode): void;
  getInitialDeliveries(matchId: string): DeliveryEvent[];
  replaySince(matchId: string, sinceSequence: number): DeliveryEvent[];
  ingestLiveDelivery(event: DeliveryEvent): DeliveryEvent[];
  generateNextDelivery(matchId: string): DeliveryEvent | null;
  subscribe(
    matchId: string,
    onDelivery: (event: DeliveryEvent) => void,
    onStatus: (status: StreamConnectionStatus) => void,
    demoConfig?: Partial<VariableDemoIntervalConfig>,
  ): () => void;
}

export interface DeliveryInput {
  outcome: DeliveryOutcomeType;
  runsScored: number;
  batRuns?: number;
  extraType?: 'WD' | 'NB' | 'B' | 'LB' | 'NONE';
  extraRuns?: number;
  isWicket?: boolean;
  wicketDismissal?: string;
  commentary: string;
}

export interface InningsRosterState {
  battingQueue: string[];
  nextBatterIndex: number;
  bowlerPool: BowlerSpellStats[];
  activeBowlerIndex: number;
}

function calcSr(runs: number, balls: number): string {
  return balls > 0 ? ((runs / balls) * 100).toFixed(1) : '0.0';
}

function calcEcon(runs: number, legalBalls: number): string {
  return legalBalls > 0 ? ((runs * 6) / legalBalls).toFixed(2) : '0.00';
}

function formatOvers(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

/**
 * Computes a realistic variable delay (ms) between deliveries for Demo Mode.
 * Replaces fixed 3000ms intervals with cricket-paced gaps (bowler walk-back,
 * over changeovers, and wicket pauses).
 */
export function computeVariableDemoDelayMs(
  lastEvent: DeliveryEvent | undefined,
  config: VariableDemoIntervalConfig = DEFAULT_DEMO_INTERVAL_CONFIG,
  randomFn: () => number = Math.random,
): number {
  const span = Math.max(0, config.maxDelayMs - config.minDelayMs);
  let delay = Math.round(config.minDelayMs + randomFn() * span);
  if (lastEvent?.isOverComplete) delay += config.overBreakExtraMs;
  if (lastEvent?.isWicket) delay += config.wicketExtraMs;
  return delay;
}

/**
 * Pure helper to merge an incoming delivery (possibly delayed or out-of-order)
 * into an existing delivery list using sequence numbers for ordering & deduplication.
 */
export function mergeDeliveryBySequence(
  existing: DeliveryEvent[],
  incoming: DeliveryEvent,
): DeliveryEvent[] {
  if (existing.some((d) => d.sequence === incoming.sequence)) {
    return existing;
  }
  return [...existing, incoming].sort((a, b) => a.sequence - b.sequence);
}

/**
 * Pure cricket scoring state transition.
 * Enforces legal-ball rules for WD/NB vs B/LB, strike rotation on odd runs & over completion,
 * bowler rotation, Fall of Wickets, and innings completion caps.
 */
export function applyDeliveryToState(
  prev: DeliveryEvent,
  input: DeliveryInput,
  roster: InningsRosterState,
  deliveryTimestampIso?: string,
): { event: DeliveryEvent; nextRoster: InningsRosterState } {
  if (prev.inningsComplete) {
    return { event: prev, nextRoster: roster };
  }

  const extraType = input.extraType ?? 'NONE';
  const extraRuns =
    input.extraRuns !== undefined
      ? input.extraRuns
      : extraType === 'WD' || extraType === 'B' || extraType === 'LB'
      ? input.runsScored
      : extraType === 'NB'
      ? 1
      : 0;
  const isLegalDelivery = extraType !== 'WD' && extraType !== 'NB';
  const isWicket = Boolean(input.isWicket || input.outcome === 'W');
  const batRuns =
    input.batRuns !== undefined
      ? input.batRuns
      : extraType === 'WD' || extraType === 'B' || extraType === 'LB'
      ? 0
      : Math.max(0, input.runsScored - extraRuns);

  const nextLegalBalls = prev.legalBallsInInnings + (isLegalDelivery ? 1 : 0);
  const completedOversBefore = Math.floor(prev.legalBallsInInnings / 6);
  const ballInCurrentOver = prev.legalBallsInInnings % 6;

  const deliveryOver = isLegalDelivery
    ? Math.floor((nextLegalBalls - 1) / 6)
    : completedOversBefore;
  const deliveryBall = isLegalDelivery
    ? ((nextLegalBalls - 1) % 6) + 1
    : ballInCurrentOver + 1;
  const overBall = `${deliveryOver}.${deliveryBall}`;
  const isOverComplete = isLegalDelivery && nextLegalBalls > 0 && nextLegalBalls % 6 === 0;

  const nextTotalRuns = prev.totalScore.runs + input.runsScored;
  const nextWickets = Math.min(10, prev.totalScore.wickets + (isWicket ? 1 : 0));

  const nextExtrasSummary: ExtrasSummary = {
    wide: prev.extrasSummary.wide + (extraType === 'WD' ? extraRuns : 0),
    noBall: prev.extrasSummary.noBall + (extraType === 'NB' ? extraRuns : 0),
    bye: prev.extrasSummary.bye + (extraType === 'B' ? extraRuns : 0),
    legBye: prev.extrasSummary.legBye + (extraType === 'LB' ? extraRuns : 0),
    total: prev.extrasSummary.total + extraRuns,
  };

  const bowlerRunsConceded = extraType === 'B' || extraType === 'LB' ? 0 : input.runsScored;
  const nextBowlerLegalBalls = prev.bowler.legalBallsBowled + (isLegalDelivery ? 1 : 0);
  const nextBowlerRuns = prev.bowler.runs + bowlerRunsConceded;
  const nextBowlerWickets = prev.bowler.wickets + (isWicket ? 1 : 0);

  const updatedBowler: BowlerSpellStats = {
    ...prev.bowler,
    legalBallsBowled: nextBowlerLegalBalls,
    overs: formatOvers(nextBowlerLegalBalls),
    runs: nextBowlerRuns,
    wickets: nextBowlerWickets,
    econ: calcEcon(nextBowlerRuns, nextBowlerLegalBalls),
  };

  const batterBallIncrement = extraType === 'WD' ? 0 : 1;
  const nextStrikerRuns = prev.striker.runs + batRuns;
  const nextStrikerBalls = prev.striker.balls + batterBallIncrement;

  let updatedStriker: BatterCreaseStats = {
    ...prev.striker,
    runs: nextStrikerRuns,
    balls: nextStrikerBalls,
    fours: prev.striker.fours + (batRuns === 4 ? 1 : 0),
    sixes: prev.striker.sixes + (batRuns === 6 ? 1 : 0),
    sr: calcSr(nextStrikerRuns, nextStrikerBalls),
  };
  let updatedNonStriker: BatterCreaseStats = { ...prev.nonStriker };

  const nextFallOfWickets: FallOfWicket[] = [...prev.fallOfWickets];
  let nextBatterIndex = roster.nextBatterIndex;
  let wicketInfo: string | undefined;

  if (isWicket) {
    const dismissalText = input.wicketDismissal || `c Keeper b ${prev.bowler.name}`;
    wicketInfo = `${prev.striker.name} ${dismissalText} ${updatedStriker.runs}(${updatedStriker.balls})`;
    nextFallOfWickets.push({
      wicketNumber: nextWickets,
      score: nextTotalRuns,
      overBall,
      batterName: prev.striker.name,
      dismissal: dismissalText,
    });

    if (nextWickets < 10) {
      const incomingName =
        roster.battingQueue[nextBatterIndex] || `Batter #${nextWickets + 2}`;
      nextBatterIndex += 1;
      updatedStriker = {
        name: incomingName,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        sr: '0.0',
      };
    }
  }

  const runningRuns =
    extraType === 'WD' || extraType === 'NB'
      ? Math.max(0, input.runsScored - 1)
      : input.runsScored;
  if (!isWicket && runningRuns % 2 === 1) {
    const temp = updatedStriker;
    updatedStriker = updatedNonStriker;
    updatedNonStriker = temp;
  }

  const nextBowlerPool = roster.bowlerPool.map((b, idx) =>
    idx === roster.activeBowlerIndex ? updatedBowler : b,
  );
  let nextBowlerIndex = roster.activeBowlerIndex;

  if (isOverComplete) {
    const temp = updatedStriker;
    updatedStriker = updatedNonStriker;
    updatedNonStriker = temp;
    if (nextBowlerPool.length > 1) {
      nextBowlerIndex = (roster.activeBowlerIndex + 1) % nextBowlerPool.length;
    }
  }

  const crr =
    nextLegalBalls > 0 ? ((nextTotalRuns * 6) / nextLegalBalls).toFixed(2) : '0.00';

  const maxBalls = prev.maxOvers !== null ? prev.maxOvers * 6 : null;
  const hitTarget = prev.targetRuns !== null && nextTotalRuns >= prev.targetRuns;
  const allOut = nextWickets >= 10;
  const oversFinished = maxBalls !== null && nextLegalBalls >= maxBalls;
  const inningsComplete = hitTarget || allOut || oversFinished;

  let rrr: string | null = null;
  let inningsStatusNote = prev.inningsStatusNote;

  if (prev.targetRuns !== null && maxBalls !== null) {
    const firstInnings = prev.firstInningsScore ?? prev.targetRuns - 1;
    const runsNeeded = Math.max(0, prev.targetRuns - nextTotalRuns);
    const ballsRemaining = Math.max(0, maxBalls - nextLegalBalls);
    if (hitTarget) {
      rrr = '0.00';
      const wicketsRemaining = 10 - nextWickets;
      inningsStatusNote = `Chasing team won by ${wicketsRemaining} wicket${wicketsRemaining === 1 ? '' : 's'} (Simulated Demo)`;
    } else if (allOut || oversFinished) {
      rrr = null;
      if (nextTotalRuns === firstInnings) {
        inningsStatusNote = `Match Tied — Scores level at ${firstInnings} (Simulated Demo)`;
      } else {
        const margin = Math.max(1, firstInnings - nextTotalRuns);
        inningsStatusNote = `Opponent won by ${margin} run${margin === 1 ? '' : 's'} (Simulated Demo)`;
      }
    } else {
      rrr = ballsRemaining > 0 ? ((runsNeeded * 6) / ballsRemaining).toFixed(2) : null;
      inningsStatusNote = `Need ${runsNeeded} runs in ${ballsRemaining} balls • Target ${prev.targetRuns}`;
    }
  } else if (inningsComplete) {
    inningsStatusNote = `Innings complete at ${nextTotalRuns}/${nextWickets} (${formatOvers(nextLegalBalls)} ov)`;
  }

  const event: DeliveryEvent = {
    sequence: prev.sequence + 1,
    matchId: prev.matchId,
    innings: prev.innings,
    maxOvers: prev.maxOvers,
    targetRuns: prev.targetRuns,
    firstInningsScore: prev.firstInningsScore ?? (prev.targetRuns !== null ? prev.targetRuns - 1 : null),
    over: deliveryOver,
    ball: deliveryBall,
    legalBallsInInnings: nextLegalBalls,
    overBall,
    isLegalDelivery,
    isOverComplete,
    inningsComplete,
    inningsStatusNote,
    outcome: input.outcome,
    runsScored: input.runsScored,
    batRuns,
    extras: { type: extraType, runs: extraRuns },
    extrasSummary: nextExtrasSummary,
    isWicket,
    wicketInfo,
    fallOfWickets: nextFallOfWickets,
    totalScore: {
      runs: nextTotalRuns,
      wickets: nextWickets,
      overs: formatOvers(nextLegalBalls),
      crr,
      rrr,
    },
    striker: updatedStriker,
    nonStriker: updatedNonStriker,
    bowler: updatedBowler,
    commentary: input.commentary,
    deliveryTimestamp: deliveryTimestampIso || new Date().toISOString(),
    receivedAt: new Date().toISOString(),
    isSimulated: true,
  };

  return {
    event,
    nextRoster: {
      battingQueue: roster.battingQueue,
      nextBatterIndex,
      bowlerPool: nextBowlerPool,
      activeBowlerIndex: nextBowlerIndex,
    },
  };
}

const DEMO_SCRIPT: DeliveryInput[] = [
  { outcome: '1', runsScored: 1, extraType: 'NONE', extraRuns: 0, commentary: 'Tucked off the hips to deep backward square for a quick single.' },
  { outcome: '4', runsScored: 4, extraType: 'NONE', extraRuns: 0, commentary: 'FOUR! Slashed hard past backward point — races away to the rope!' },
  { outcome: 'WD', runsScored: 1, extraType: 'WD', extraRuns: 1, commentary: 'Wide! Attempted wide yorker drifts beyond the tramline.' },
  { outcome: '2', runsScored: 2, extraType: 'NONE', extraRuns: 0, commentary: 'Driven firmly into the wide long-off gap, good running for two.' },
  { outcome: 'LB', runsScored: 1, extraType: 'LB', extraRuns: 1, commentary: 'Leg Bye! Deflected off the thigh pad to short fine leg for a single.' },
  { outcome: '6', runsScored: 6, extraType: 'NONE', extraRuns: 0, commentary: 'SIX! Clean swing of the bat over long-on — crowd on its feet!' },
  { outcome: 'NB', runsScored: 2, batRuns: 1, extraType: 'NB', extraRuns: 1, commentary: 'NO BALL! High full toss called; batter nudges a single + Free Hit!' },
  { outcome: '0', runsScored: 0, extraType: 'NONE', extraRuns: 0, commentary: 'Sharp yorker on off stump, dug out back to the bowler. Dot ball.' },
  { outcome: '3', runsScored: 3, extraType: 'NONE', extraRuns: 0, commentary: 'Three runs! Timed through extra cover, chased down just inside the boundary.' },
  { outcome: 'W', runsScored: 0, extraType: 'NONE', extraRuns: 0, isWicket: true, wicketDismissal: 'c Long-on b Starc', commentary: 'WICKET! Slower cutter deceived the batter — caught cleanly at long-on!' },
];

function createSeedForMatch(matchId: string): {
  events: DeliveryEvent[];
  roster: InningsRosterState;
} {
  const baseTimeMs = Date.now() - 180_000;

  if (matchId === 'ind-aus-t20-1') {
    const baseBowlers: BowlerSpellStats[] = [
      { name: 'M. Starc', overs: '3.2', legalBallsBowled: 20, maidens: 0, runs: 32, wickets: 1, econ: '9.60' },
      { name: 'P. Cummins', overs: '3.0', legalBallsBowled: 18, maidens: 0, runs: 28, wickets: 1, econ: '9.33' },
      { name: 'A. Zampa', overs: '4.0', legalBallsBowled: 24, maidens: 0, runs: 41, wickets: 1, econ: '10.25' },
    ];
    let roster: InningsRosterState = {
      battingQueue: ['R. Jadeja', 'A. Patel', 'K. Yadav', 'J. Bumrah', 'M. Siraj'],
      nextBatterIndex: 0,
      bowlerPool: baseBowlers,
      activeBowlerIndex: 0,
    };

    const seedEvent: DeliveryEvent = {
      sequence: 104,
      matchId,
      innings: 2,
      maxOvers: 20,
      targetRuns: 218,
      over: 17,
      ball: 6,
      legalBallsInInnings: 108,
      overBall: '17.6',
      isLegalDelivery: true,
      isOverComplete: true,
      inningsComplete: false,
      inningsStatusNote: 'Need 36 runs in 12 balls • Target 218',
      outcome: '2',
      runsScored: 2,
      batRuns: 2,
      extras: { type: 'NONE', runs: 0 },
      extrasSummary: { wide: 4, noBall: 1, bye: 0, legBye: 2, total: 7 },
      isWicket: false,
      fallOfWickets: [
        { wicketNumber: 1, score: 42, overBall: '4.3', batterName: 'S. Gill', dismissal: 'b Hazlewood' },
        { wicketNumber: 2, score: 98, overBall: '10.4', batterName: 'V. Kohli', dismissal: 'c Inglis b Cummins' },
        { wicketNumber: 3, score: 151, overBall: '15.2', batterName: 'S. Yadav', dismissal: 'c Maxwell b Zampa' },
      ],
      totalScore: { runs: 182, wickets: 3, overs: '18.0', crr: '10.11', rrr: '18.00' },
      striker: { name: 'Dheeraj Varma', runs: 71, balls: 35, fours: 6, sixes: 3, sr: '202.9' },
      nonStriker: { name: 'H. Pandya', runs: 31, balls: 13, fours: 1, sixes: 3, sr: '238.5' },
      bowler: baseBowlers[0],
      commentary: 'End of 18th over: Whipped into the deep square-leg pocket for a brisk brace.',
      deliveryTimestamp: new Date(baseTimeMs).toISOString(),
      isSimulated: true,
    };

    const seedInputs: DeliveryInput[] = [
      { outcome: '4', runsScored: 4, extraType: 'NONE', extraRuns: 0, commentary: 'FOUR! Full and straight from Starc, Dheeraj Varma drills it back past mid-off!' },
      { outcome: 'W', runsScored: 0, extraType: 'NONE', extraRuns: 0, isWicket: true, wicketDismissal: 'c David b Starc', commentary: 'WICKET! Slower bumper at 121 km/h, mistimed pull straight to long-on!' },
      { outcome: 'NB', runsScored: 2, batRuns: 1, extraType: 'NB', extraRuns: 1, commentary: 'NO BALL! Starc oversteps by a fraction — single taken and a Free Hit coming up!' },
      { outcome: '6', runsScored: 6, extraType: 'NONE', extraRuns: 0, commentary: 'SIX on the Free Hit! Ramped cleanly over fine leg for maximum!' },
    ];

    let current: DeliveryEvent = seedEvent;
    const events: DeliveryEvent[] = [current];
    const offsetsMs = [28_000, 62_000, 94_000, 128_000];

    seedInputs.forEach((inp, idx) => {
      const res = applyDeliveryToState(
        current,
        inp,
        roster,
        new Date(baseTimeMs + offsetsMs[idx]).toISOString(),
      );
      current = res.event;
      roster = res.nextRoster;
      events.push(current);
    });

    return { events, roster };
  }

  const isLimited = matchId.includes('odi') || matchId.includes('t20');
  const maxOvers = matchId.includes('odi') ? 50 : matchId.includes('t20') ? 20 : null;
  const bowlerPool: BowlerSpellStats[] = [
    { name: 'Strike Bowler', overs: '4.0', legalBallsBowled: 24, maidens: 0, runs: 22, wickets: 1, econ: '5.50' },
    { name: 'Spinner', overs: '3.0', legalBallsBowled: 18, maidens: 0, runs: 19, wickets: 1, econ: '6.33' },
  ];
  const roster: InningsRosterState = {
    battingQueue: ['Middle Order #5', 'Keeper #6', 'All-Rounder #7', 'Tailender #8'],
    nextBatterIndex: 0,
    bowlerPool,
    activeBowlerIndex: 0,
  };

  const base: DeliveryEvent = {
    sequence: 201,
    matchId,
    innings: 1,
    maxOvers,
    targetRuns: isLimited ? null : null,
    over: 28,
    ball: 4,
    legalBallsInInnings: 172,
    overBall: '28.4',
    isLegalDelivery: true,
    isOverComplete: false,
    inningsComplete: false,
    inningsStatusNote: '1st Innings in progress (Simulated Demo)',
    outcome: '1',
    runsScored: 1,
    batRuns: 1,
    extras: { type: 'NONE', runs: 0 },
    extrasSummary: { wide: 2, noBall: 0, bye: 1, legBye: 2, total: 5 },
    isWicket: false,
    fallOfWickets: [
      { wicketNumber: 1, score: 64, overBall: '11.2', batterName: 'Opener 1', dismissal: 'b Strike Bowler' },
      { wicketNumber: 2, score: 138, overBall: '23.5', batterName: 'No. 3 Batter', dismissal: 'lbw b Spinner' },
    ],
    totalScore: { runs: 168, wickets: 2, overs: '28.4', crr: '5.86', rrr: null },
    striker: { name: 'Set Batter', runs: 74, balls: 68, fours: 8, sixes: 1, sr: '108.8' },
    nonStriker: { name: 'Partner Batter', runs: 32, balls: 41, fours: 3, sixes: 0, sr: '78.0' },
    bowler: bowlerPool[0],
    commentary: 'Pushed cleanly into the covers for a single to keep the scoreboard ticking.',
    deliveryTimestamp: new Date(baseTimeMs + 90_000).toISOString(),
    isSimulated: true,
  };

  return { events: [base], roster };
}

export class BallByBallStreamService implements BallByBallStreamContract {
  private mode: StreamMode;
  private store = new Map<string, { events: DeliveryEvent[]; roster: InningsRosterState }>();
  private liveListeners = new Map<string, Set<(event: DeliveryEvent) => void>>();

  constructor(initialMode: StreamMode = 'demo') {
    this.mode = initialMode;
  }

  getMode(): StreamMode {
    return this.mode;
  }

  setMode(mode: StreamMode): void {
    this.mode = mode;
  }

  private ensureMatch(matchId: string) {
    if (!this.store.has(matchId)) {
      this.store.set(matchId, createSeedForMatch(matchId));
    }
    return this.store.get(matchId)!;
  }

  getInitialDeliveries(matchId: string): DeliveryEvent[] {
    if (this.mode === 'live-ws') {
      return [...(this.store.get(matchId)?.events || [])];
    }
    return [...this.ensureMatch(matchId).events];
  }

  replaySince(matchId: string, sinceSequence: number): DeliveryEvent[] {
    const events = this.store.get(matchId)?.events || [];
    return events.filter((d) => d.sequence > sinceSequence);
  }

  /**
   * Ingests an authentic delivery event from the Spring Boot WebSocket / provider.
   * Preserves the provider's original ISO 8601 `deliveryTimestamp`, records client `receivedAt`,
   * and orders/deduplicates by `sequence` to handle delayed or out-of-order packets.
   */
  ingestLiveDelivery(event: DeliveryEvent): DeliveryEvent[] {
    const normalized: DeliveryEvent = {
      ...event,
      receivedAt: event.receivedAt || new Date().toISOString(),
    };
    const existing = this.store.get(event.matchId);
    const updatedEvents = mergeDeliveryBySequence(existing?.events || [], normalized);
    this.store.set(event.matchId, {
      events: updatedEvents,
      roster: existing?.roster || createSeedForMatch(event.matchId).roster,
    });

    const listeners = this.liveListeners.get(event.matchId);
    if (listeners) {
      listeners.forEach((cb) => cb(normalized));
    }
    return updatedEvents;
  }

  generateNextDelivery(matchId: string): DeliveryEvent | null {
    // Real Live Mode MUST NEVER generate artificial deliveries
    if (this.mode === 'live-ws') {
      return null;
    }

    const state = this.ensureMatch(matchId);
    const last = state.events[state.events.length - 1];
    if (!last || last.inningsComplete) {
      return null;
    }

    const step = DEMO_SCRIPT[last.sequence % DEMO_SCRIPT.length];
    const { event, nextRoster } = applyDeliveryToState(
      last,
      step,
      state.roster,
      new Date().toISOString(),
    );
    state.events = mergeDeliveryBySequence(state.events, event);
    state.roster = nextRoster;
    return event;
  }

  subscribe(
    matchId: string,
    onDelivery: (event: DeliveryEvent) => void,
    onStatus: (status: StreamConnectionStatus) => void,
    demoConfig?: Partial<VariableDemoIntervalConfig>,
  ): () => void {
    // Real Live Mode: listen only for provider/WebSocket events; no timers or synthetic deliveries
    if (this.mode === 'live-ws') {
      if (!this.liveListeners.has(matchId)) {
        this.liveListeners.set(matchId, new Set());
      }
      this.liveListeners.get(matchId)!.add(onDelivery);
      onStatus('ws-disconnected');

      return () => {
        this.liveListeners.get(matchId)?.delete(onDelivery);
      };
    }

    // Demo Mode: configurable variable intervals simulating realistic cricket delivery gaps
    const mergedConfig: VariableDemoIntervalConfig = {
      ...DEFAULT_DEMO_INTERVAL_CONFIG,
      ...demoConfig,
    };

    let cancelled = false;
    let timerId: number | undefined;
    onStatus('simulated-active');

    const scheduleNext = () => {
      if (cancelled) return;
      const current = this.ensureMatch(matchId).events;
      const last = current[current.length - 1];
      if (!last || last.inningsComplete) return;

      const delayMs = computeVariableDemoDelayMs(last, mergedConfig);
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        const next = this.generateNextDelivery(matchId);
        if (next) {
          onDelivery(next);
          if (!next.inningsComplete) {
            scheduleNext();
          }
        }
      }, delayMs);
    };

    scheduleNext();

    return () => {
      cancelled = true;
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
    };
  }
}

export const ballByBallService = new BallByBallStreamService('demo');
