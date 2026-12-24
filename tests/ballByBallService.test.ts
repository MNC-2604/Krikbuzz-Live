import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDeliveryToState,
  BallByBallStreamService,
  ballByBallService,
  computeVariableDemoDelayMs,
  DEFAULT_DEMO_INTERVAL_CONFIG,
  mergeDeliveryBySequence,
} from '../src/services/ballByBallService.ts';
import type { InningsRosterState } from '../src/services/ballByBallService.ts';
import type { DeliveryEvent } from '../src/types/cricket.ts';

function makeBaseEvent(): DeliveryEvent {
  return {
    sequence: 1,
    matchId: 'test-match',
    innings: 2,
    maxOvers: 20,
    targetRuns: 200,
    over: 18,
    ball: 4,
    legalBallsInInnings: 112,
    overBall: '18.4',
    isLegalDelivery: true,
    isOverComplete: false,
    inningsComplete: false,
    inningsStatusNote: 'Need 20 runs in 8 balls',
    outcome: '0',
    runsScored: 0,
    batRuns: 0,
    extras: { type: 'NONE', runs: 0 },
    extrasSummary: { wide: 0, noBall: 0, bye: 0, legBye: 0, total: 0 },
    isWicket: false,
    fallOfWickets: [],
    totalScore: { runs: 180, wickets: 2, overs: '18.4', crr: '9.64', rrr: '15.00' },
    striker: { name: 'Batter A', runs: 50, balls: 30, fours: 4, sixes: 2, sr: '166.7' },
    nonStriker: { name: 'Batter B', runs: 20, balls: 15, fours: 2, sixes: 0, sr: '133.3' },
    bowler: { name: 'Bowler 1', overs: '2.4', legalBallsBowled: 16, maidens: 0, runs: 24, wickets: 1, econ: '9.00' },
    commentary: 'Seed',
    deliveryTimestamp: '2026-12-23T06:30:00.000Z',
    isSimulated: true,
  };
}

function makeRoster(): InningsRosterState {
  return {
    battingQueue: ['Batter C', 'Batter D'],
    nextBatterIndex: 0,
    bowlerPool: [
      { name: 'Bowler 1', overs: '2.4', legalBallsBowled: 16, maidens: 0, runs: 24, wickets: 1, econ: '9.00' },
      { name: 'Bowler 2', overs: '3.0', legalBallsBowled: 18, maidens: 0, runs: 21, wickets: 0, econ: '7.00' },
    ],
    activeBowlerIndex: 0,
  };
}

test('Wide and No-Ball do not increment legal ball count; Byes/Leg-Byes do increment legal balls', () => {
  let state = makeBaseEvent();
  let roster = makeRoster();

  ({ event: state, nextRoster: roster } = applyDeliveryToState(
    state,
    { outcome: 'WD', runsScored: 1, extraType: 'WD', extraRuns: 1, commentary: 'Wide' },
    roster,
  ));
  assert.equal(state.legalBallsInInnings, 112);
  assert.equal(state.totalScore.overs, '18.4');
  assert.equal(state.totalScore.runs, 181);
  assert.equal(state.extrasSummary.wide, 1);
  assert.equal(state.striker.balls, 30);

  ({ event: state, nextRoster: roster } = applyDeliveryToState(
    state,
    { outcome: 'NB', runsScored: 2, batRuns: 1, extraType: 'NB', extraRuns: 1, commentary: 'No ball' },
    roster,
  ));
  assert.equal(state.legalBallsInInnings, 112);
  assert.equal(state.totalScore.runs, 183);
  assert.equal(state.extrasSummary.noBall, 1);
  assert.equal(state.nonStriker.name, 'Batter A');
  assert.equal(state.nonStriker.runs, 51);

  const bowlerRunsBefore = state.bowler.runs;
  ({ event: state, nextRoster: roster } = applyDeliveryToState(
    state,
    { outcome: 'LB', runsScored: 1, extraType: 'LB', extraRuns: 1, commentary: 'Leg bye' },
    roster,
  ));
  assert.equal(state.legalBallsInInnings, 113);
  assert.equal(state.totalScore.overs, '18.5');
  assert.equal(state.totalScore.runs, 184);
  assert.equal(state.extrasSummary.legBye, 1);
  assert.equal(state.bowler.runs, bowlerRunsBefore);
  assert.equal(state.nonStriker.name, 'Batter B');
});

test('Over completion rotates strike and switches active bowler', () => {
  let state = makeBaseEvent();
  let roster = makeRoster();

  ({ event: state, nextRoster: roster } = applyDeliveryToState(
    state,
    { outcome: '0', runsScored: 0, extraType: 'NONE', extraRuns: 0, commentary: 'Dot' },
    roster,
  ));
  assert.equal(state.legalBallsInInnings, 113);
  assert.equal(state.striker.name, 'Batter A');

  ({ event: state, nextRoster: roster } = applyDeliveryToState(
    state,
    { outcome: '2', runsScored: 2, extraType: 'NONE', extraRuns: 0, commentary: 'Two runs' },
    roster,
  ));
  assert.equal(state.legalBallsInInnings, 114);
  assert.equal(state.totalScore.overs, '19.0');
  assert.equal(state.isOverComplete, true);
  assert.equal(state.striker.name, 'Batter B');
  assert.equal(roster.activeBowlerIndex, 1);
});

test('Wicket updates Fall of Wickets and brings in next batter; innings caps at target', () => {
  let state = makeBaseEvent();
  let roster = makeRoster();

  ({ event: state, nextRoster: roster } = applyDeliveryToState(
    state,
    { outcome: 'W', runsScored: 0, isWicket: true, wicketDismissal: 'b Bowler 1', commentary: 'Bowled!' },
    roster,
  ));
  assert.equal(state.totalScore.wickets, 3);
  assert.equal(state.fallOfWickets.length, 1);
  assert.equal(state.striker.name, 'Batter C');

  state = { ...state, targetRuns: 185 };
  ({ event: state, nextRoster: roster } = applyDeliveryToState(
    state,
    { outcome: '6', runsScored: 6, extraType: 'NONE', extraRuns: 0, commentary: 'Six!' },
    roster,
  ));
  assert.equal(state.totalScore.runs, 186);
  assert.equal(state.inningsComplete, true);

  const frozen = applyDeliveryToState(
    state,
    { outcome: '4', runsScored: 4, extraType: 'NONE', extraRuns: 0, commentary: 'Ignored' },
    roster,
  );
  assert.equal(frozen.event.sequence, state.sequence);
  assert.equal(frozen.event.totalScore.runs, 186);
});

test('Automatic stream generation, sequence increment, and replaySince deduplication', () => {
  const initial = ballByBallService.getInitialDeliveries('ind-aus-t20-1');
  assert.ok(initial.length >= 1);
  const lastSeqBefore = initial[initial.length - 1].sequence;

  const next = ballByBallService.generateNextDelivery('ind-aus-t20-1');
  assert.ok(next !== null);
  assert.equal(next!.sequence, lastSeqBefore + 1);

  const replayed = ballByBallService.replaySince('ind-aus-t20-1', lastSeqBefore);
  assert.equal(replayed.length, 1);
  assert.equal(replayed[0].sequence, next!.sequence);
});

test('Variable demo intervals respect configurable bounds and over/wicket pauses', () => {
  const base = makeBaseEvent();
  const low = computeVariableDemoDelayMs(base, DEFAULT_DEMO_INTERVAL_CONFIG, () => 0);
  const high = computeVariableDemoDelayMs(base, DEFAULT_DEMO_INTERVAL_CONFIG, () => 0.999);
  assert.equal(low, DEFAULT_DEMO_INTERVAL_CONFIG.minDelayMs);
  assert.ok(high > low && high <= DEFAULT_DEMO_INTERVAL_CONFIG.maxDelayMs);
  assert.notEqual(low, 3000);

  const afterOver = { ...base, isOverComplete: true };
  const overDelay = computeVariableDemoDelayMs(afterOver, DEFAULT_DEMO_INTERVAL_CONFIG, () => 0);
  assert.equal(
    overDelay,
    DEFAULT_DEMO_INTERVAL_CONFIG.minDelayMs + DEFAULT_DEMO_INTERVAL_CONFIG.overBreakExtraMs,
  );

  const afterWicket = { ...base, isWicket: true };
  const wicketDelay = computeVariableDemoDelayMs(afterWicket, DEFAULT_DEMO_INTERVAL_CONFIG, () => 0);
  assert.equal(
    wicketDelay,
    DEFAULT_DEMO_INTERVAL_CONFIG.minDelayMs + DEFAULT_DEMO_INTERVAL_CONFIG.wicketExtraMs,
  );
});

test('Real live mode never generates simulated deliveries and preserves provider ISO timestamps & sequence order', () => {
  const liveService = new BallByBallStreamService('live-ws');
  assert.equal(liveService.getMode(), 'live-ws');

  // Must return empty initially and NEVER generate synthetic deliveries
  assert.equal(liveService.getInitialDeliveries('live-match-1').length, 0);
  assert.equal(liveService.generateNextDelivery('live-match-1'), null);

  const received: DeliveryEvent[] = [];
  let lastStatus = '';
  const unsub = liveService.subscribe(
    'live-match-1',
    (ev) => received.push(ev),
    (st) => {
      lastStatus = st;
    },
  );
  assert.equal(lastStatus, 'ws-disconnected');
  assert.equal(received.length, 0);

  // Ingest out-of-order provider events (seq 12 arrives before seq 11)
  const providerTime11 = '2026-12-23T06:40:10.000Z';
  const providerTime12 = '2026-12-23T06:40:48.000Z';

  const ev12: DeliveryEvent = {
    ...makeBaseEvent(),
    matchId: 'live-match-1',
    sequence: 12,
    overBall: '18.6',
    deliveryTimestamp: providerTime12,
    isSimulated: false,
  };
  const ev11: DeliveryEvent = {
    ...makeBaseEvent(),
    matchId: 'live-match-1',
    sequence: 11,
    overBall: '18.5',
    deliveryTimestamp: providerTime11,
    isSimulated: false,
  };

  liveService.ingestLiveDelivery(ev12);
  const afterDelayed = liveService.ingestLiveDelivery(ev11);
  // Duplicate seq 12 should be ignored
  const afterDup = liveService.ingestLiveDelivery(ev12);

  assert.equal(afterDelayed.length, 2);
  assert.equal(afterDup.length, 2);
  assert.equal(afterDup[0].sequence, 11);
  assert.equal(afterDup[1].sequence, 12);
  // Original provider deliveryTimestamp preserved and distinct from receivedAt
  assert.equal(afterDup[0].deliveryTimestamp, providerTime11);
  assert.equal(afterDup[1].deliveryTimestamp, providerTime12);
  assert.ok(Boolean(afterDup[0].receivedAt));
  assert.equal(afterDup[0].isSimulated, false);

  // mergeDeliveryBySequence also deduplicates & sorts
  const merged = mergeDeliveryBySequence([ev12], ev11);
  assert.deepEqual(
    merged.map((d) => d.sequence),
    [11, 12],
  );

  unsub();
});

test('Successful chase displays wickets remaining and stops further delivery generation', () => {
  const base = {
    ...makeBaseEvent(),
    targetRuns: 218,
    firstInningsScore: 217,
    totalScore: { runs: 214, wickets: 4, overs: '19.3', crr: '10.97', rrr: '8.00' },
    legalBallsInInnings: 117,
  };
  const roster = makeRoster();

  const { event: won } = applyDeliveryToState(
    base,
    { outcome: '4', runsScored: 4, extraType: 'NONE', extraRuns: 0, commentary: 'Winning boundary!' },
    roster,
  );
  assert.equal(won.totalScore.runs, 218);
  assert.equal(won.inningsComplete, true);
  assert.match(won.inningsStatusNote, /won by 6 wickets/i);

  // Further delivery must not mutate completed innings
  const after = applyDeliveryToState(
    won,
    { outcome: '6', runsScored: 6, extraType: 'NONE', extraRuns: 0, commentary: 'After match' },
    roster,
  );
  assert.equal(after.event.sequence, won.sequence);
  assert.equal(after.event.totalScore.runs, 218);
});

test('One-run defeat displays opponent won by 1 run and never says scores level', () => {
  // 1st innings = 217, target = 218, chasing team reaches 216 after 20.0 overs -> Opponent won by 1 run
  const base = {
    ...makeBaseEvent(),
    targetRuns: 218,
    firstInningsScore: 217,
    legalBallsInInnings: 119, // 19.5 overs
    totalScore: { runs: 215, wickets: 6, overs: '19.5', crr: '10.84', rrr: '18.00' },
  };
  const roster = makeRoster();

  const { event: lostByOne } = applyDeliveryToState(
    base,
    { outcome: '1', runsScored: 1, extraType: 'NONE', extraRuns: 0, commentary: 'Single off last ball' },
    roster,
  );
  assert.equal(lostByOne.totalScore.runs, 216);
  assert.equal(lostByOne.totalScore.overs, '20.0');
  assert.equal(lostByOne.inningsComplete, true);
  assert.match(lostByOne.inningsStatusNote, /Opponent won by 1 run/i);
  assert.doesNotMatch(lostByOne.inningsStatusNote, /Scores level/i);
});

test('Tie displays Scores level only when scores are actually level', () => {
  const base = {
    ...makeBaseEvent(),
    targetRuns: 218,
    firstInningsScore: 217,
    legalBallsInInnings: 119, // 19.5 overs
    totalScore: { runs: 216, wickets: 6, overs: '19.5', crr: '10.89', rrr: '12.00' },
  };
  const roster = makeRoster();

  const { event: tied } = applyDeliveryToState(
    base,
    { outcome: '1', runsScored: 1, extraType: 'NONE', extraRuns: 0, commentary: 'Single ties the match' },
    roster,
  );
  assert.equal(tied.totalScore.runs, 217);
  assert.equal(tied.totalScore.overs, '20.0');
  assert.equal(tied.inningsComplete, true);
  assert.match(tied.inningsStatusNote, /Match Tied — Scores level at 217/i);
});

test('All-out (10 wickets) completes innings and stops further deliveries', () => {
  const base = {
    ...makeBaseEvent(),
    targetRuns: 218,
    firstInningsScore: 217,
    legalBallsInInnings: 100,
    totalScore: { runs: 165, wickets: 9, overs: '16.4', crr: '9.90', rrr: '15.90' },
  };
  const roster = makeRoster();

  const { event: allOut } = applyDeliveryToState(
    base,
    { outcome: 'W', runsScored: 0, isWicket: true, wicketDismissal: 'b Bowler 1', commentary: 'Final wicket!' },
    roster,
  );
  assert.equal(allOut.totalScore.wickets, 10);
  assert.equal(allOut.inningsComplete, true);
  assert.match(allOut.inningsStatusNote, /Opponent won by 52 runs/i);

  const after = applyDeliveryToState(
    allOut,
    { outcome: '4', runsScored: 4, extraType: 'NONE', extraRuns: 0, commentary: 'Should not happen' },
    roster,
  );
  assert.equal(after.event.sequence, allOut.sequence);
});

test('Overs completed (20.0) completes innings and commentary score snapshots stay consistent', () => {
  let state = {
    ...makeBaseEvent(),
    targetRuns: 218,
    firstInningsScore: 217,
    legalBallsInInnings: 117, // 19.3 overs
    totalScore: { runs: 190, wickets: 5, overs: '19.3', crr: '9.74', rrr: '56.00' },
  };
  let roster = makeRoster();

  const inputs = [
    { outcome: 'WD' as const, runsScored: 1, extraType: 'WD' as const, commentary: 'Wide' },
    { outcome: '4' as const, runsScored: 4, extraType: 'NONE' as const, commentary: 'Four' },
    { outcome: '2' as const, runsScored: 2, extraType: 'NONE' as const, commentary: 'Two' },
    { outcome: '1' as const, runsScored: 1, extraType: 'NONE' as const, commentary: 'Single' },
  ];

  const snapshots: Array<{ runs: number; wickets: number; overs: string; overBall: string }> = [];
  for (const inp of inputs) {
    const res = applyDeliveryToState(state, inp, roster);
    state = res.event;
    roster = res.nextRoster;
    snapshots.push({
      runs: state.totalScore.runs,
      wickets: state.totalScore.wickets,
      overs: state.totalScore.overs,
      overBall: state.overBall,
    });
  }

  assert.deepEqual(snapshots, [
    { runs: 191, wickets: 5, overs: '19.3', overBall: '19.4' }, // Wide does not advance legal overs
    { runs: 195, wickets: 5, overs: '19.4', overBall: '19.4' }, // Next legal ball is 19.4
    { runs: 197, wickets: 5, overs: '19.5', overBall: '19.5' },
    { runs: 198, wickets: 5, overs: '20.0', overBall: '19.6' }, // Over 20 completed
  ]);
  assert.equal(state.inningsComplete, true);
  assert.match(state.inningsStatusNote, /Opponent won by 19 runs/i);
});
