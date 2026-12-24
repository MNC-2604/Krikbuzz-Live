import type { CricketMatch } from '../types/cricket';

export type VoiceLanguage = 'en-IN' | 'te-IN';

export interface VoiceAiTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  lang?: VoiceLanguage;
  disclaimer?: string;
  navigatedTo?: {
    route: string;
    label: string;
  };
  timestamp: string;
}

export interface NavigationIntent {
  route: string;
  label: string;
  reason: string;
  playerQuery?: string;
}

export interface VoiceNavigationContext {
  question: string;
  answer: string;
  targetRoute: string;
  targetLabel: string;
  createdAt: string;
}

const HISTORY_STORAGE_KEY = 'krikbuzz_ask_ai_history_v1';
const NAV_CONTEXT_STORAGE_KEY = 'krikbuzz_ask_ai_nav_context_v1';

const KNOWN_PLAYER_HINTS = [
  'kohli',
  'rohit',
  'bumrah',
  'dhoni',
  'jadeja',
  'ashwin',
  'gill',
  'pandya',
  'rahul',
  'pant',
  'surya',
  'warner',
  'smith',
  'cummins',
  'starc',
  'williamson',
  'root',
  'stokes',
  'babar',
  'shaheen',
  'rashid',
  'tendulkar',
  'gayle',
  'abd',
  'de villiers',
  'dheeraj',
];

function getSessionStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.sessionStorage ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function loadVoiceHistory(defaultTurns: VoiceAiTurn[]): VoiceAiTurn[] {
  const storage = getSessionStorage();
  if (!storage) return defaultTurns;
  try {
    const raw = storage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return defaultTurns;
    const parsed = JSON.parse(raw) as VoiceAiTurn[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : defaultTurns;
  } catch {
    return defaultTurns;
  }
}

export function saveVoiceHistory(turns: VoiceAiTurn[]): void {
  const storage = getSessionStorage();
  if (!storage) return;
  try {
    storage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(turns.slice(-40)));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearVoiceHistory(defaultTurns: VoiceAiTurn[]): VoiceAiTurn[] {
  const storage = getSessionStorage();
  if (storage) {
    try {
      storage.removeItem(HISTORY_STORAGE_KEY);
      storage.removeItem(NAV_CONTEXT_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  return defaultTurns;
}

export function saveVoiceNavContext(ctx: VoiceNavigationContext | null): void {
  const storage = getSessionStorage();
  if (!storage) return;
  try {
    if (!ctx) {
      storage.removeItem(NAV_CONTEXT_STORAGE_KEY);
    } else {
      storage.setItem(NAV_CONTEXT_STORAGE_KEY, JSON.stringify(ctx));
    }
  } catch {
    // Ignore
  }
}

export function loadVoiceNavContext(): VoiceNavigationContext | null {
  const storage = getSessionStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(NAV_CONTEXT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as VoiceNavigationContext) : null;
  } catch {
    return null;
  }
}

function extractPlayerQuery(text: string): string | undefined {
  const lower = text.toLowerCase();
  const known = KNOWN_PLAYER_HINTS.find((name) => lower.includes(name));
  if (known) return known;

  const patterns = [
    /(?:show|open|view|stats\s+for|profile\s+(?:of|for)|career\s+(?:of|for))\s+([a-z][a-z\s.-]{2,24}?)(?:\s+(?:stats|profile|career|numbers|record|records))?$/i,
    /([a-z][a-z.-]{2,18})\s+(?:stats|career\s+stats|profile|bowling\s+stats|batting\s+stats)/i,
  ];
  for (const re of patterns) {
    const match = text.match(re);
    if (match?.[1]) {
      const candidate = match[1].trim();
      const skip = new Set(['player', 'the', 'my', 'a', 'an', 'simulated', 'cricket', 'match']);
      if (!skip.has(candidate.toLowerCase())) {
        return candidate;
      }
    }
  }
  return undefined;
}

/**
 * Handles natural greetings & small talk concisely, like ChatGPT Voice Mode.
 * Returns null if the utterance is a cricket/navigation query.
 */
export function handleSmallTalkOrGreeting(
  rawText: string,
  lang: VoiceLanguage,
  userName?: string,
): string | null {
  const text = rawText.trim();
  if (!text) return null;
  const lower = text.toLowerCase().replace(/[!.,?]+$/g, '').trim();
  const namePrefix = userName ? ` ${userName}` : '';

  // Telugu greetings & small talk
  if (
    lower === 'హాయ్' ||
    lower === 'హలో' ||
    lower === 'నమస్తే' ||
    lower === 'నమస్కారం'
  ) {
    return userName
      ? `హాయ్ ${userName}! ఎలా ఉన్నారు?`
      : 'హాయ్! ఎలా ఉన్నారు? క్రికెట్ గురించి ఏం తెలుసుకోవాలి?';
  }
  if (
    lower.includes('ఎలా ఉన్నావు') ||
    lower.includes('ఎలా ఉన్నారు') ||
    lower.includes('బాగున్నారా')
  ) {
    return 'నేను చాలా బాగున్నాను, ధన్యవాదాలు! క్రికెట్ గురించి ఏమైనా అడగండి.';
  }
  if (lower.includes('ధన్యవాదాలు') || lower === 'థ్యాంక్స్') {
    return 'మీకు ఎప్పుడైనా సహాయం చేయడానికి సిద్ధంగా ఉన్నాను!';
  }

  // English greetings
  if (
    lower === 'hey' ||
    lower === 'hi' ||
    lower === 'hello' ||
    lower === 'hey there' ||
    lower === 'hi there' ||
    lower === 'hello there' ||
    lower === 'yo'
  ) {
    if (lang === 'te-IN') {
      return userName ? `హాయ్ ${userName}! ఎలా ఉన్నారు?` : 'హాయ్! ఎలా ఉన్నారు?';
    }
    return `Hi${namePrefix || ' there'}! How are you?`;
  }

  if (
    lower === 'good morning' ||
    lower === 'good afternoon' ||
    lower === 'good evening'
  ) {
    return `${text.replace(/[!.,?]+$/g, '')}${namePrefix}! What can I check for you?`;
  }

  if (
    lower === 'how are you' ||
    lower === 'how are you doing' ||
    lower === "how's it going" ||
    lower === 'how r u'
  ) {
    return lang === 'te-IN'
      ? 'నేను బాగున్నాను! ఈరోజు క్రికెట్ గురించి ఏం చూడాలనుకుంటున్నారు?'
      : "I'm doing great, thanks! What would you like to check in cricket?";
  }

  if (lower === 'thanks' || lower === 'thank you' || lower === 'ty') {
    return lang === 'te-IN' ? 'సంతోషం!' : 'Anytime!';
  }

  return null;
}

/**
 * Enriches short follow-up questions with the most recent subject from conversation history.
 */
export function resolveFollowUpQuery(rawQuery: string, history: VoiceAiTurn[]): string {
  const clean = rawQuery.trim();
  const lower = clean.toLowerCase();
  const isShortFollowUp =
    clean.split(/\s+/).length <= 7 &&
    /\b(him|his|her|their|that|it|them|this match|and the|what about)\b/i.test(lower);

  if (!isShortFollowUp) return clean;

  const recentUserTurns = [...history]
    .reverse()
    .filter((t) => t.role === 'user');
  for (const prev of recentUserTurns) {
    const prevPlayer = extractPlayerQuery(prev.text);
    if (prevPlayer && !extractPlayerQuery(clean)) {
      return `${clean} (${prevPlayer})`;
    }
  }
  const lastUser = recentUserTurns[0];
  return lastUser ? `${clean} — context: ${lastUser.text}` : clean;
}

export type MatchCountScope = 'LIVE' | 'UPCOMING' | 'RESULT' | 'ALL_TODAY' | 'LIVE_LIST';
export type PlayerLookupSubIntent = 'PROFILE' | 'STATS' | 'RECENT' | 'RUNS';

export interface PlayerCandidate {
  id: string;
  name: string;
  country: string;
  role?: string | null;
  playerImg?: string | null;
  availableFormats?: string[];
}

export type PlayerResolutionResult =
  | { status: 'FOUND'; player: PlayerCandidate }
  | { status: 'AMBIGUOUS'; options: PlayerCandidate[] }
  | { status: 'NOT_FOUND' };

export type VoiceIntent =
  | { type: 'GREETING'; reply: string }
  | { type: 'MATCH_COUNT'; scope: MatchCountScope }
  | { type: 'PLAYER_LOOKUP'; playerQuery: string; subIntent: PlayerLookupSubIntent }
  | { type: 'NAVIGATION'; intent: NavigationIntent }
  | { type: 'CRICKET_QA'; query: string };

const TELUGU_PLAYER_MAP: Array<[string, string]> = [
  ['రోహిత్ శర్మ', 'Rohit Sharma'],
  ['రోహిత్', 'Rohit'],
  ['విరాట్ కోహ్లీ', 'Virat Kohli'],
  ['కోహ్లీ', 'Kohli'],
  ['ధోని', 'MS Dhoni'],
  ['బుమ్రా', 'Jasprit Bumrah'],
  ['హార్దిక్ పాండ్యా', 'Hardik Pandya'],
];

function cleanExtractedPlayerName(raw: string): string {
  let name = raw
    .trim()
    .replace(/^(?:this\s+cricketer|cricketer|player|the\s+cricketer|the\s+player)[\s,:-]+/i, '')
    .replace(/\b(?:profile|career|stats|statistics|recent\s+matches|matches|scored|gurinchi|cheppu|evaru|chupinchu|గురించి|చెప్పు|ఎవరు|ప్రొఫైల్|చూపించు)\b/gi, '')
    .replace(/[?!.,'’"\s]+$/g, '')
    .replace(/['’]s$/i, '')
    .trim();

  for (const [te, en] of TELUGU_PLAYER_MAP) {
    if (name.includes(te)) {
      name = en;
      break;
    }
  }
  return name;
}

/**
 * Detects natural English, Telugu, and Telugu-English mixed player lookup questions
 * BEFORE generic Ask Match AI.
 */
export function detectPlayerLookupIntent(
  rawQuery: string,
): { playerQuery: string; subIntent: PlayerLookupSubIntent } | null {
  const text = rawQuery.trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  // Do not intercept player comparison ("Compare A with B") or match-count questions
  if (lower.includes('compare') || lower.includes('comparison') || lower.includes('పోల్చు')) {
    return null;
  }

  let subIntent: PlayerLookupSubIntent = 'PROFILE';
  if (lower.includes('recent match') || lower.includes('last match')) {
    subIntent = 'RECENT';
  } else if (lower.includes('how many runs') || lower.includes('runs has')) {
    subIntent = 'RUNS';
  } else if (lower.includes('stat') || lower.includes('career') || lower.includes('average') || lower.includes('strike rate')) {
    subIntent = 'STATS';
  }

  const patterns = [
    /(?:do\s+you\s+know(?:\s+(?:about|who\s+is|this\s+cricketer))?|who\s+is|tell\s+me\s+about|what\s+do\s+you\s+know\s+about)\s+(.+)$/i,
    /(?:show\s+me|show|open|view|find)\s+(.+?)(?:\s+(?:profile|career|stats|statistics|recent\s+matches))?$/i,
    /how\s+many\s+runs\s+(?:has|did)\s+(.+?)\s+(?:scored|score|make|made)\b/i,
    /^(.+?)\s+(?:gurinchi\s+cheppu|evaru|profile\s+chupinchu|stats\s+chupinchu)[?!.\s]*$/i,
    /^(.+?)\s+(?:గురించి\s+చెప్పు|ఎవరు|ప్రొఫైల్\s+చూపించు)[?!.\s]*$/i,
  ];

  for (const re of patterns) {
    const match = text.match(re);
    if (match?.[1]) {
      const cleaned = cleanExtractedPlayerName(match[1]);
      const lowerClean = cleaned.toLowerCase();
      const nonPlayerWords = new Set([
        'live',
        'live match',
        'live matches',
        'live score',
        'matches',
        'match',
        'standings',
        'leaderboard',
        'records',
        'cricket records',
        'analytics',
        'match analytics',
        'match analysis',
        'points table',
        'tournament standings',
      ]);
      if (cleaned.length >= 2 && !nonPlayerWords.has(lowerClean)) {
        return { playerQuery: cleaned, subIntent };
      }
    }
  }

  // Fallback for known player hints mentioned with profile/stats/runs
  const hint = extractPlayerQuery(text);
  if (hint) {
    return { playerQuery: hint, subIntent };
  }

  return null;
}

/**
 * Scores and selects the best verified player candidate from Neon PostgreSQL search results.
 * Handles full name -> Cricsheet initial+surname mapping (e.g. "Rohit Sharma" -> "RG Sharma")
 * and avoids picking empty/Registered stubs when an international verified profile exists.
 */
export function resolveBestPlayerMatch(
  playerQuery: string,
  candidates: PlayerCandidate[],
): PlayerResolutionResult {
  const unique = Array.from(new Map(candidates.map((c) => [c.id, c])).values());
  if (unique.length === 0) return { status: 'NOT_FOUND' };

  const tokens = playerQuery.toLowerCase().split(/\s+/).filter(Boolean);
  const firstToken = tokens[0] || '';
  const lastToken = tokens[tokens.length - 1] || '';

  const scored = unique
    .map((c) => {
      const nameLower = c.name.toLowerCase().trim();
      const nameTokens = nameLower.split(/\s+/).filter(Boolean);
      const cFirst = nameTokens[0] || '';
      const cLast = nameTokens[nameTokens.length - 1] || '';

      let score = 0;
      const exactFull = nameLower === playerQuery.toLowerCase().trim();
      const initialPlusLastMatch =
        tokens.length >= 2 &&
        cLast === lastToken &&
        cFirst.length <= 3 &&
        firstToken.startsWith(cFirst[0]);
      const fullStartsWithInitial =
        tokens.length >= 2 &&
        cLast === lastToken &&
        firstToken.length <= 3 &&
        cFirst.startsWith(firstToken[0]);

      if (exactFull) score += 100;
      else if (initialPlusLastMatch || fullStartsWithInitial) score += 95;
      else if (cLast === lastToken) score += 60;
      else if (nameLower.includes(playerQuery.toLowerCase().trim())) score += 50;

      // Prefer real cricket nations over generic Cricsheet 'Registered' bucket
      if (c.country && c.country !== 'Registered' && c.country !== 'Unknown') {
        score += 50;
      }

      const formatCount = c.availableFormats?.length || 0;
      if (formatCount > 0) {
        score += 40 + formatCount * 10;
      }
      if (c.id.startsWith('cs-')) score += 10;
      if (c.playerImg) score += 5;

      return { candidate: c, score };
    })
    .sort((a, b) => b.score - a.score);

  const top = scored[0];
  if (top.score < 50) {
    return { status: 'NOT_FOUND' };
  }

  // Check if genuinely ambiguous (two distinct top candidates with identical high score and single-word query)
  const tiedTop = scored.filter((s) => s.score === top.score);
  if (tiedTop.length > 1 && tokens.length === 1) {
    return { status: 'AMBIGUOUS', options: tiedTop.slice(0, 3).map((s) => s.candidate) };
  }

  return { status: 'FOUND', player: top.candidate };
}

/**
 * Strips leading greeting words when followed by an actual question/command.
 */
export function stripGreetingPrefix(rawText: string): string {
  const cleaned = rawText
    .trim()
    .replace(
      /^(?:hey(?:\s+there)?|hi(?:\s+there)?|hello(?:\s+there)?|yo|krikbuzz|నమస్తే|నమస్కారం|హాయ్|హలో)(?:\s+krikbuzz)?[\s,!.:-]+/i,
      '',
    )
    .trim();
  return cleaned || rawText.trim();
}

export function getKolkataDateKey(input: Date | string): string | null {
  try {
    const d = typeof input === 'string' ? new Date(input) : input;
    if (Number.isNaN(d.getTime())) return null;
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  } catch {
    return null;
  }
}

function detectMatchCountIntent(query: string): MatchCountScope | null {
  const lower = query.toLowerCase();

  const asksListLive =
    /\b(which|what)\s+(?:cricket\s+)?matches\s+(?:are|is)\s+(?:live|playing|happening)\b/i.test(lower) ||
    /\blist\s+live\s+matches\b/i.test(lower) ||
    lower.includes('ఏ మ్యాచ్') && (lower.includes('లైవ్') || lower.includes('live'));

  if (asksListLive) {
    return 'LIVE_LIST';
  }

  const asksCount =
    lower.includes('how many') ||
    lower.includes('count') ||
    lower.includes('number of') ||
    lower.includes('are there any') ||
    lower.includes('any live match') ||
    lower.includes('any match live') ||
    /\benni\b/i.test(lower) ||
    lower.includes('ఎన్ని');

  const mentionsMatches =
    lower.includes('match') ||
    lower.includes('matches') ||
    lower.includes('game') ||
    lower.includes('games') ||
    lower.includes('మ్యాచ్');

  if (!asksCount || !mentionsMatches) {
    return null;
  }

  const hasLive =
    /\blive\b/i.test(lower) ||
    lower.includes('live lo') ||
    lower.includes('going on') ||
    lower.includes('happening now') ||
    lower.includes('లైవ్');

  const hasUpcoming =
    lower.includes('upcoming') ||
    lower.includes('scheduled') ||
    lower.includes('later today') ||
    lower.includes('yet to start') ||
    lower.includes('రాబోయే');

  const hasFinished =
    lower.includes('finished') ||
    lower.includes('completed') ||
    lower.includes('ended') ||
    lower.includes('over today') ||
    lower.includes('result') ||
    lower.includes('ముగిసిన');

  if (hasLive) return 'LIVE';
  if (hasUpcoming) return 'UPCOMING';
  if (hasFinished) return 'RESULT';
  return 'ALL_TODAY';
}

/**
 * Classifies user utterance BEFORE calling AI or fallback generators.
 */
export function classifyVoiceIntent(
  rawText: string,
  lang: VoiceLanguage,
  history: VoiceAiTurn[],
  userName?: string,
): VoiceIntent {
  const smallTalk = handleSmallTalkOrGreeting(rawText, lang, userName);
  if (smallTalk) {
    return { type: 'GREETING', reply: smallTalk };
  }

  const stripped = stripGreetingPrefix(rawText);
  const contextualQuery = resolveFollowUpQuery(stripped, history);

  const matchCountScope = detectMatchCountIntent(contextualQuery);
  if (matchCountScope) {
    return { type: 'MATCH_COUNT', scope: matchCountScope };
  }

  const navIntent = detectNavigationIntent(contextualQuery);
  if (navIntent && navIntent.route !== '/player-profile' && navIntent.route !== '/players') {
    return { type: 'NAVIGATION', intent: navIntent };
  }

  const playerLookup = detectPlayerLookupIntent(contextualQuery);
  if (playerLookup) {
    return {
      type: 'PLAYER_LOOKUP',
      playerQuery: playerLookup.playerQuery,
      subIntent: playerLookup.subIntent,
    };
  }

  if (navIntent) {
    return { type: 'NAVIGATION', intent: navIntent };
  }

  return { type: 'CRICKET_QA', query: contextualQuery };
}

/**
 * Summarizes real backend matches using Asia/Kolkata date awareness and strict deduplication.
 * Never counts demo/simulated matches or fabricates counts.
 */
export function summarizeMatchesForIntent(
  backendMatches: CricketMatch[] | null,
  scope: MatchCountScope,
  lang: VoiceLanguage,
  nowDate: Date = new Date(),
): string {
  if (!backendMatches) {
    return lang === 'te-IN'
      ? 'ప్రస్తుతం ఈరోజు లైవ్ మ్యాచ్‌ల సంఖ్యను నేను ధృవీకరించలేకపోతున్నాను. దయచేసి కాసేపట్లో మళ్లీ ప్రయత్నించండి.'
      : "I can't verify today's live match count right now. Please try again shortly.";
  }

  const realMatches: CricketMatch[] = [];
  const seen = new Set<string>();
  for (const m of backendMatches) {
    if (m.isSimulated || m.dataState === 'DEMO' || m.dataState === 'PROVIDER_UNAVAILABLE') {
      continue;
    }
    const dedupKey = m.id || `${m.series}::${m.teamA.code}::${m.teamB.code}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    realMatches.push(m);
  }

  if (realMatches.length === 0 && backendMatches.length === 0) {
    return lang === 'te-IN'
      ? 'ప్రస్తుతం ఏ మ్యాచ్‌లు లైవ్‌లో లేవు.'
      : 'No matches are live right now.';
  }

  if (realMatches.length === 0) {
    return lang === 'te-IN'
      ? 'ప్రస్తుతం ఈరోజు లైవ్ మ్యాచ్‌ల సంఖ్యను నేను ధృవీకరించలేకపోతున్నాను. దయచేసి కాసేపట్లో మళ్లీ ప్రయత్నించండి.'
      : "I can't verify today's live match count right now. Please try again shortly.";
  }

  const todayKolkata = getKolkataDateKey(nowDate);
  const isMatchToday = (m: CricketMatch): boolean => {
    const candidate = m.startTime && m.startTime !== m.status ? m.startTime : m.lastSyncedAt;
    if (!candidate || !todayKolkata) return false;
    const key = getKolkataDateKey(candidate);
    return key === todayKolkata;
  };

  const liveMatches = realMatches.filter((m) => m.status === 'LIVE');
  const upcomingToday = realMatches.filter((m) => {
    if (m.status !== 'UPCOMING') return false;
    const hasTimestamp = Boolean((m.startTime && m.startTime !== m.status) || m.lastSyncedAt);
    return hasTimestamp ? isMatchToday(m) : true;
  });
  const finishedToday = realMatches.filter((m) => m.status === 'RESULT' && isMatchToday(m));

  if (scope === 'LIVE_LIST') {
    if (liveMatches.length === 0) {
      return lang === 'te-IN' ? 'ప్రస్తుతం ఏ మ్యాచ్‌లు లైవ్‌లో లేవు.' : 'No matches are live right now.';
    }
    const names = liveMatches.slice(0, 4).map((m) => `${m.teamA.code} vs ${m.teamB.code}`).join(', ');
    return lang === 'te-IN'
      ? `ప్రస్తుతం ${liveMatches.length} మ్యాచ్‌లు లైవ్‌లో ఉన్నాయి: ${names}.`
      : `${liveMatches.length} ${liveMatches.length === 1 ? 'match is' : 'matches are'} live right now: ${names}.`;
  }

  if (scope === 'LIVE') {
    if (liveMatches.length === 0) {
      return lang === 'te-IN' ? 'ప్రస్తుతం ఏ మ్యాచ్‌లు లైవ్‌లో లేవు.' : 'No matches are live right now.';
    }
    if (liveMatches.length === 1) {
      const m = liveMatches[0];
      return lang === 'te-IN'
        ? `ఈరోజు 1 మ్యాచ్ లైవ్‌లో ఉంది: ${m.teamA.name} వర్సెస్ ${m.teamB.name}.`
        : `Today, 1 match is live: ${m.teamA.name} vs ${m.teamB.name}.`;
    }
    return lang === 'te-IN'
      ? `ఈరోజు ${liveMatches.length} మ్యాచ్‌లు లైవ్‌లో ఉన్నాయి.`
      : `Today, ${liveMatches.length} matches are live.`;
  }

  if (scope === 'UPCOMING') {
    if (upcomingToday.length === 0) {
      return lang === 'te-IN'
        ? 'ఈరోజు రాబోయే మ్యాచ్‌లు ఏవీ షెడ్యూల్ చేయబడలేదు.'
        : 'No upcoming matches are scheduled for today.';
    }
    return lang === 'te-IN'
      ? `ఈరోజు ${upcomingToday.length} రాబోయే మ్యాచ్‌లు ఉన్నాయి.`
      : `Today, ${upcomingToday.length} upcoming ${upcomingToday.length === 1 ? 'match is' : 'matches are'} scheduled.`;
  }

  if (scope === 'RESULT') {
    if (finishedToday.length === 0) {
      return lang === 'te-IN'
        ? 'ఈరోజు ఇంకా ఏ మ్యాచ్‌లు ముగియలేదు.'
        : 'No matches have finished today yet.';
    }
    return lang === 'te-IN'
      ? `ఈరోజు ${finishedToday.length} మ్యాచ్‌లు ముగిశాయి.`
      : `Today, ${finishedToday.length} ${finishedToday.length === 1 ? 'match has' : 'matches have'} finished.`;
  }

  // ALL_TODAY
  if (liveMatches.length === 0 && upcomingToday.length === 0) {
    return lang === 'te-IN'
      ? 'ప్రస్తుతం ఏ మ్యాచ్‌లు లైవ్‌లో లేవు లేదా రాబోయేవిగా లేవు.'
      : 'No matches are live right now.';
  }
  if (lang === 'te-IN') {
    return `ఈరోజు ${liveMatches.length} మ్యాచ్‌లు లైవ్‌లో ఉన్నాయి మరియు ${upcomingToday.length} మ్యాచ్‌లు రాబోతున్నాయి.`;
  }
  return `Today, ${liveMatches.length} ${liveMatches.length === 1 ? 'match is' : 'matches are'} live and ${upcomingToday.length} upcoming.`;
}

/**
 * Detects clear user intent to navigate to a dedicated Krikbuzz Live route.
 * Normal Q&A questions (e.g. "What is the current run rate?") return null
 * so the assistant answers in-place without unnecessary navigation.
 */
export function detectNavigationIntent(rawQuery: string): NavigationIntent | null {
  const text = rawQuery.trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  // 1. Player Comparison
  if (
    lower.includes('compare') ||
    lower.includes('comparison') ||
    lower.includes('పోల్చు') ||
    lower.includes('పోలిక')
  ) {
    return {
      route: '/player-comparison',
      label: 'Player Comparison',
      reason: 'Detected player comparison request.',
    };
  }

  // 2. Historical Records
  if (
    lower.includes('historical record') ||
    lower.includes('cricket record') ||
    lower.includes('open record') ||
    lower.includes('show record') ||
    lower.includes('all-time record') ||
    lower.includes('రికార్డు')
  ) {
    return {
      route: '/records',
      label: 'Cricket Records',
      reason: 'Detected historical cricket records request.',
    };
  }

  // 3. Tournament Standings / Leaderboard
  if (
    lower.includes('standings') ||
    lower.includes('points table') ||
    lower.includes('leaderboard') ||
    lower.includes('tournament ranking') ||
    lower.includes('ర్యాంకింగ్') ||
    lower.includes('పాయింట్ల')
  ) {
    return {
      route: '/leaderboard',
      label: 'Leaderboard & Standings',
      reason: 'Detected standings / leaderboard request.',
    };
  }

  // 4. Match Analysis / Analytics
  if (
    lower.includes('match analysis') ||
    lower.includes('match analytics') ||
    lower.includes('open analytics') ||
    lower.includes('show analytics') ||
    lower.includes('manhattan') ||
    lower.includes('worm chart') ||
    lower.includes('విశ్లేషణ')
  ) {
    return {
      route: '/match-analytics',
      label: 'Match Analytics',
      reason: 'Detected match analytics request.',
    };
  }

  const explicitOpenOrShow =
    lower.startsWith('show ') ||
    lower.startsWith('open ') ||
    lower.startsWith('go to ') ||
    lower.startsWith('take me to ') ||
    lower.includes('చూపించు') ||
    lower.includes('తెరువు');

  // 4b. International Players Directory
  if (
    lower.includes('international player') ||
    lower.includes('global player') ||
    lower.includes('all international cricketers')
  ) {
    return {
      route: '/international-players',
      label: 'International Players',
      reason: 'Detected International Players directory request.',
    };
  }

  // 5. Live Match Centre (check before generic player-name extraction)
  if (
    lower.includes('live match centre') ||
    lower.includes('live match center') ||
    lower.includes('open live') ||
    lower.includes('go to live') ||
    (explicitOpenOrShow && (lower.includes('live score') || lower.includes('match score') || lower.includes('స్కోర్'))) ||
    lower.includes('లైవ్ స్కోర్')
  ) {
    return {
      route: '/live-matches',
      label: 'Live Match Centre',
      reason: 'Detected Live Match Centre navigation request.',
    };
  }

  // 6. Player Statistics / Profile
  const hasPlayerKeyword =
    lower.includes('player stat') ||
    lower.includes('player profile') ||
    lower.includes('career stat') ||
    lower.includes('batting stat') ||
    lower.includes('bowling stat') ||
    lower.includes('ఆటగాడి') ||
    lower.includes('ప్రొఫైల్') ||
    lower.includes('గణాంకాలు');
  const playerQuery = extractPlayerQuery(text);

  if (hasPlayerKeyword || (explicitOpenOrShow && playerQuery)) {
    return {
      route: playerQuery ? '/player-profile' : '/players',
      label: playerQuery ? `Player Profile (${playerQuery})` : 'Player Performance',
      reason: 'Detected player statistics / profile navigation request.',
      playerQuery,
    };
  }

  return null;
}

export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function getSpeechRecognitionConstructor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  const ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  return typeof ctor === 'function' ? (ctor as new () => SpeechRecognitionLike) : null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}

export function speakText(
  text: string,
  lang: VoiceLanguage,
  callbacks?: { onStart?: () => void; onEnd?: () => void; onError?: () => void },
): boolean {
  if (!isSpeechSynthesisSupported() || !text.trim()) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const langPrefix = lang.split('-')[0].toLowerCase();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onstart = () => callbacks?.onStart?.();
    utterance.onend = () => callbacks?.onEnd?.();
    utterance.onerror = () => callbacks?.onError?.();

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    callbacks?.onError?.();
    return false;
  }
}
