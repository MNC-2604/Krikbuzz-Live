import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyVoiceIntent,
  detectNavigationIntent,
  handleSmallTalkOrGreeting,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  resolveBestPlayerMatch,
  resolveFollowUpQuery,
  speakText,
  summarizeMatchesForIntent,
  type VoiceAiTurn,
} from '../src/services/voiceAssistantService.ts';
import type { CricketMatch } from '../src/types/cricket.ts';

function makeMatch(overrides: Partial<CricketMatch>): CricketMatch {
  return {
    id: 'm-1',
    series: 'Test Series',
    format: 'T20I',
    category: 'International',
    gender: "Men's",
    status: 'LIVE',
    statusNote: 'Live',
    venue: 'Hyderabad',
    city: 'Hyderabad',
    country: 'India',
    startTime: '2026-12-24T08:00:00Z',
    teamA: { id: 'ind', code: 'IND', name: 'India', shortName: 'IND', color: '#2447E8' },
    teamB: { id: 'aus', code: 'AUS', name: 'Australia', shortName: 'AUS', color: '#FF7138' },
    dataState: 'LIVE',
    isSimulated: false,
    ...overrides,
  };
}

test('handleSmallTalkOrGreeting returns natural concise replies for Hey, How are you, and Telugu greetings', () => {
  assert.equal(handleSmallTalkOrGreeting('Hey', 'en-IN', 'Nirupam'), 'Hi Nirupam! How are you?');
  assert.equal(handleSmallTalkOrGreeting('Hello!', 'en-IN'), 'Hi there! How are you?');
  assert.equal(
    handleSmallTalkOrGreeting('How are you?', 'en-IN'),
    "I'm doing great, thanks! What would you like to check in cricket?",
  );

  const teHi = handleSmallTalkOrGreeting('నమస్తే', 'te-IN');
  assert.ok(teHi && teHi.includes('హాయ్'));
  const teHow = handleSmallTalkOrGreeting('ఎలా ఉన్నావు?', 'te-IN');
  assert.ok(teHow && teHow.includes('బాగున్నాను'));

  assert.equal(handleSmallTalkOrGreeting('What is the current score?', 'en-IN'), null);
});

test('classifyVoiceIntent detects match-count intents even with greeting prefixes or Telugu-English mix', () => {
  const q1 = classifyVoiceIntent('Hey, can you say how many matches are having today live?', 'en-IN', []);
  assert.deepEqual(q1, { type: 'MATCH_COUNT', scope: 'LIVE' });

  const q2 = classifyVoiceIntent('Hey, how many matches are live today?', 'en-IN', []);
  assert.deepEqual(q2, { type: 'MATCH_COUNT', scope: 'LIVE' });

  const q3 = classifyVoiceIntent('How many live matches are happening today?', 'en-IN', []);
  assert.deepEqual(q3, { type: 'MATCH_COUNT', scope: 'LIVE' });

  const q4 = classifyVoiceIntent('Ippudu enni matches live lo unnayi?', 'te-IN', []);
  assert.deepEqual(q4, { type: 'MATCH_COUNT', scope: 'LIVE' });

  const q5 = classifyVoiceIntent('Ee roju enni cricket matches jarugutunnayi?', 'te-IN', []);
  assert.deepEqual(q5, { type: 'MATCH_COUNT', scope: 'ALL_TODAY' });

  const q6 = classifyVoiceIntent('How many upcoming matches today?', 'en-IN', []);
  assert.deepEqual(q6, { type: 'MATCH_COUNT', scope: 'UPCOMING' });

  const q7 = classifyVoiceIntent('How many matches finished today?', 'en-IN', []);
  assert.deepEqual(q7, { type: 'MATCH_COUNT', scope: 'RESULT' });

  const q8 = classifyVoiceIntent('Hey', 'en-IN', [], 'Nirupam');
  assert.equal(q8.type, 'GREETING');
});

test('classifyVoiceIntent detects PLAYER_LOOKUP for English, Telugu, and Telugu-English player questions', () => {
  const cases: Array<[string, string]> = [
    ['Do you know Rohit Sharma?', 'Rohit Sharma'],
    ['Hey, do you know Rohit Sharma?', 'Rohit Sharma'],
    ['Do you know this cricketer, Rohit Sharma?', 'Rohit Sharma'],
    ['Who is Virat Kohli?', 'Virat Kohli'],
    ['Tell me about Virat Kohli.', 'Virat Kohli'],
    ['Show me MS Dhoni.', 'MS Dhoni'],
    ["Open Jasprit Bumrah's profile.", 'Jasprit Bumrah'],
    ['What do you know about Hardik Pandya?', 'Hardik Pandya'],
    ['Rohit Sharma gurinchi cheppu.', 'Rohit Sharma'],
    ['Rohit Sharma evaru?', 'Rohit Sharma'],
    ['Virat Kohli profile chupinchu.', 'Virat Kohli'],
    ['రోహిత్ శర్మ గురించి చెప్పు', 'Rohit Sharma'],
  ];

  for (const [utterance, expectedPlayer] of cases) {
    const intent = classifyVoiceIntent(utterance, 'en-IN', []);
    assert.equal(intent.type, 'PLAYER_LOOKUP', `Expected PLAYER_LOOKUP for: ${utterance}`);
    if (intent.type === 'PLAYER_LOOKUP') {
      assert.equal(intent.playerQuery, expectedPlayer);
    }
  }
});

test('resolveBestPlayerMatch selects verified international player over Registered stub, and handles ambiguous & unknown players', () => {
  const rohitRes = resolveBestPlayerMatch('Rohit Sharma', [
    { id: 'cs-a1cbdeeb', name: 'Rohit Sharma', country: 'Registered', availableFormats: [] },
    { id: 'cs-740742ef', name: 'RG Sharma', country: 'India', availableFormats: ['TEST', 'ODI', 'T20I', 'IPL'] },
  ]);
  assert.equal(rohitRes.status, 'FOUND');
  if (rohitRes.status === 'FOUND') {
    assert.equal(rohitRes.player.id, 'cs-740742ef');
  }

  const unknownRes = resolveBestPlayerMatch('Nonexistent Cricketer XYZ', []);
  assert.equal(unknownRes.status, 'NOT_FOUND');

  const ambigRes = resolveBestPlayerMatch('Sharma', [
    { id: 'cs-1', name: 'A Sharma', country: 'India', availableFormats: ['ODI'] },
    { id: 'cs-2', name: 'B Sharma', country: 'India', availableFormats: ['ODI'] },
  ]);
  assert.equal(ambigRes.status, 'AMBIGUOUS');
});

test('summarizeMatchesForIntent counts only real deduplicated matches using Asia/Kolkata and handles unavailable provider', () => {
  const now = new Date('2026-12-24T08:00:00Z'); // 2026-12-24 13:30 IST
  const sample: CricketMatch[] = [
    makeMatch({ id: 'live-1', status: 'LIVE' }),
    makeMatch({ id: 'live-1', status: 'LIVE' }), // duplicate id should be ignored
    makeMatch({ id: 'live-2', status: 'LIVE', teamA: { id: 'eng', code: 'ENG', name: 'England', shortName: 'ENG', color: '#2447E8' } }),
    makeMatch({ id: 'demo-live', status: 'LIVE', isSimulated: true, dataState: 'DEMO' }), // demo ignored
    makeMatch({ id: 'up-1', status: 'UPCOMING', startTime: '2026-12-24T14:00:00Z' }),
    makeMatch({ id: 'res-today', status: 'RESULT', lastSyncedAt: '2026-12-24T06:00:00Z' }),
    makeMatch({ id: 'res-yesterday', status: 'RESULT', startTime: 'RESULT', lastSyncedAt: '2026-12-23T10:00:00Z' }),
  ];

  const liveReply = summarizeMatchesForIntent(sample, 'LIVE', 'en-IN', now);
  assert.equal(liveReply, 'Today, 2 matches are live.');
  assert.ok(!liveReply.includes('64%') && !liveReply.includes('Simulated'));

  assert.equal(
    summarizeMatchesForIntent([makeMatch({ id: 'res-only', status: 'RESULT' })], 'LIVE', 'en-IN', now),
    'No matches are live right now.',
  );

  assert.equal(
    summarizeMatchesForIntent(sample, 'UPCOMING', 'en-IN', now),
    'Today, 1 upcoming match is scheduled.',
  );

  assert.equal(
    summarizeMatchesForIntent(sample, 'RESULT', 'en-IN', now),
    'Today, 1 match has finished.',
  );

  assert.equal(
    summarizeMatchesForIntent(null, 'LIVE', 'en-IN', now),
    "I can't verify today's live match count right now. Please try again shortly.",
  );
});

test('resolveFollowUpQuery carries recent player or match context into short follow-ups', () => {
  const history: VoiceAiTurn[] = [
    { id: '1', role: 'user', text: 'Show Kohli career stats', timestamp: '12:00' },
    { id: '2', role: 'assistant', text: 'Opening V Kohli Profile.', timestamp: '12:00' },
  ];
  const resolved = resolveFollowUpQuery('What about his records?', history);
  assert.ok(resolved.includes('kohli'));
});

test('detectNavigationIntent maps clear English and Telugu navigation requests to the right routes', () => {
  const playerIntent = detectNavigationIntent('Show Kohli career stats');
  assert.equal(playerIntent?.route, '/player-profile');
  assert.equal(playerIntent?.playerQuery, 'kohli');

  const teluguPlayer = detectNavigationIntent('కోహ్లీ ప్రొఫైల్ చూపించు');
  assert.equal(teluguPlayer?.route, '/players');

  const liveIntent = detectNavigationIntent('Open live match centre');
  assert.equal(liveIntent?.route, '/live-matches');

  const standingsIntent = detectNavigationIntent('Show tournament standings');
  assert.equal(standingsIntent?.route, '/leaderboard');

  const compareIntent = detectNavigationIntent('Compare Kohli and Rohit');
  assert.equal(compareIntent?.route, '/player-comparison');

  const recordsIntent = detectNavigationIntent('Show historical records');
  assert.equal(recordsIntent?.route, '/records');

  const teluguRecords = detectNavigationIntent('క్రికెట్ రికార్డులు చూపించు');
  assert.equal(teluguRecords?.route, '/records');

  const analyticsIntent = detectNavigationIntent('Open match analysis');
  assert.equal(analyticsIntent?.route, '/match-analytics');

  const intlPlayersIntent = detectNavigationIntent('Show international players');
  assert.equal(intlPlayersIntent?.route, '/international-players');
});

test('detectNavigationIntent returns null for normal Q&A questions so no unnecessary navigation occurs', () => {
  assert.equal(detectNavigationIntent('What is the current score and run rate?'), null);
  assert.equal(detectNavigationIntent('Who won the toss today?'), null);
  assert.equal(detectNavigationIntent('ప్రస్తుత స్కోర్ మరియు రన్ రేట్ ఎంత?'), null);
});

test('speech capability helpers handle unsupported environments gracefully without throwing', () => {
  assert.equal(isSpeechRecognitionSupported(), false);
  assert.equal(isSpeechSynthesisSupported(), false);
  assert.equal(speakText('Hello', 'en-IN'), false);
});
