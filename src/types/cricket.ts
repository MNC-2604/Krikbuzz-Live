export type ThemeMode = 'light' | 'dark' | 'system';

export type MatchFormat = 'T20I' | 'ODI' | 'TEST' | 'T20' | 'LIST A' | 'FC' | 'U19' | 'CLUB';
export type MatchStatus = 'LIVE' | 'UPCOMING' | 'RESULT';
export type DataSourceState = 'LIVE' | 'DELAYED' | 'DEMO' | 'PROVIDER_UNAVAILABLE';
export type CricketCategory = 'International' | 'Domestic' | 'Franchise' | 'Women' | 'Youth' | 'Club';

export interface TeamInfo {
  id: string;
  code: string;
  name: string;
  shortName: string;
  color: string;
  flagCode?: string;
}

export interface MatchScore {
  runs: number;
  wickets: number;
  overs: string;
  runRate?: string;
  inningsLabel?: string;
}

export interface CricketMatch {
  id: string;
  series: string;
  format: MatchFormat;
  category: CricketCategory;
  gender: "Men's" | "Women's";
  status: MatchStatus;
  statusNote: string;
  venue: string;
  city: string;
  country: string;
  startTime: string;
  teamA: TeamInfo;
  teamB: TeamInfo;
  scoreA?: MatchScore;
  scoreB?: MatchScore;
  winProbability?: {
    teamA: number;
    teamB: number;
    draw?: number;
  };
  currentRunRate?: string;
  requiredRunRate?: string;
  recentBalls?: string[];
  featured?: boolean;
  dataState?: DataSourceState;
  lastSyncedAt?: string | null;
  providerMessage?: string | null;
  isSimulated: boolean;
}

export interface PlayerProfile {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  role: 'Batter' | 'Bowler' | 'All-Rounder' | 'Wicketkeeper';
  battingStyle: string;
  bowlingStyle: string;
  age: number;
  teams: string[];
  formats: MatchFormat[];
  iccRank?: {
    t20i?: number;
    odi?: number;
    test?: number;
  };
  stats: {
    matches: number;
    runs: number;
    average: number;
    strikeRate: number;
    hundreds: number;
    fifties: number;
    wickets: number;
    economy: number;
    bestBowling: string;
    highScore: string;
  };
  formRating: number;
  recentScores: string[];
  aiSummary: string;
  isSimulated: true;
}

export interface TournamentInfo {
  id: string;
  name: string;
  shortName: string;
  format: MatchFormat;
  category: CricketCategory;
  region: string;
  season: string;
  status: 'ONGOING' | 'UPCOMING' | 'COMPLETED';
  teamsCount: number;
  matchesCount: number;
  leader: string;
  pointsTable: {
    pos: number;
    team: string;
    code: string;
    played: number;
    won: number;
    lost: number;
    nrr: string;
    pts: number;
  }[];
  isSimulated: true;
}

export interface CountryInfo {
  id: string;
  name: string;
  code: string;
  region: 'Asia' | 'Europe' | 'Oceania' | 'Americas' | 'Africa';
  status: 'Full Member' | 'Associate';
  testRank: number | null;
  odiRank: number;
  t20Rank: number;
  captain: string;
  coach: string;
  recentForm: ('W' | 'L' | 'D')[];
  isSimulated: true;
}

export interface CricketRecord {
  id: string;
  title: string;
  category: 'Batting' | 'Bowling' | 'Team' | 'Partnership';
  format: 'TEST' | 'ODI' | 'T20I' | 'ALL';
  holder: string;
  country: string;
  value: string;
  context: string;
  year: string;
  isSimulated: true;
}

export interface PredictionMarket {
  id: string;
  matchId: string;
  matchLabel: string;
  question: string;
  closesIn: string;
  options: {
    id: string;
    label: string;
    odds: string;
    communityPct: number;
  }[];
  pointsReward: number;
  isSimulated: true;
}

export interface LeaderboardEntry {
  rank: number;
  username: string;
  initials: string;
  country: string;
  points: number;
  accuracy: number;
  streak: number;
  badge: string;
  isSimulated: true;
}

export interface FanChatMessage {
  id: string;
  room: string;
  author: string;
  initials: string;
  badge?: string;
  text: string;
  timestamp: string;
  likes: number;
  isUser?: boolean;
}

export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  category: 'Match Report' | 'Analysis' | 'Video Highlight' | 'Breaking' | 'Feature';
  format: MatchFormat | 'GLOBAL';
  readTime: string;
  publishedAt: string;
  author: string;
  isHighlight?: boolean;
  duration?: string;
  isSimulated: true;
}

export interface SyncEndpoint {
  id: string;
  name: string;
  provider: string;
  category: 'Live Scores' | 'Player Telemetry' | 'AI Inference' | 'Notifications';
  status: 'disconnected' | 'sandbox-mock';
  lastSync: string;
  latencyMs: number | null;
  endpointUrl: string;
}

export interface AppSettings {
  notifications: {
    wickets: boolean;
    milestones: boolean;
    matchStart: boolean;
    predictionResults: boolean;
  };
  display: {
    compactCards: boolean;
    showWinProb: boolean;
    autoRefreshDemo: boolean;
    defaultFormat: MatchFormat | 'ALL';
  };
  dataMode: 'simulated-local';
}

export interface MatchReminder {
  matchId: string;
  matchTitle: string;
  startTime: string;
  minutesBefore: 15 | 30 | 60;
  createdAt: string;
}

/**
 * Backend API Integration Contract (Prepared for Backend Integration)
 * All methods currently resolve from local simulated datasets with explicit `isSimulated: true` metadata.
 */
export interface KrikbuzzApiContract {
  readonly integrationStatus: 'disconnected';
  getMatches(filter?: { format?: string; status?: string; category?: string }): Promise<CricketMatch[]>;
  getPlayers(query?: string): Promise<PlayerProfile[]>;
  getTournaments(): Promise<TournamentInfo[]>;
  getNews(): Promise<NewsArticle[]>;
  queryAskAi(prompt: string): Promise<{ reply: string; isSimulated: true; disclaimer: string }>;
}

export type DeliveryOutcomeType =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '6'
  | 'W'
  | 'WD'
  | 'NB'
  | 'B'
  | 'LB';

export type StreamMode = 'demo' | 'live-ws';

export type StreamConnectionStatus =
  | 'simulated-active'
  | 'live-connected'
  | 'reconnecting'
  | 'paused'
  | 'ws-disconnected';

export interface BatterCreaseStats {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  sr: string;
}

export interface BowlerSpellStats {
  name: string;
  overs: string;
  legalBallsBowled: number;
  maidens: number;
  runs: number;
  wickets: number;
  econ: string;
}

export interface FallOfWicket {
  wicketNumber: number;
  score: number;
  overBall: string;
  batterName: string;
  dismissal: string;
}

export interface ExtrasSummary {
  wide: number;
  noBall: number;
  bye: number;
  legBye: number;
  total: number;
}

export interface DeliveryEvent {
  sequence: number;
  matchId: string;
  innings: number;
  maxOvers: number | null;
  targetRuns: number | null;
  firstInningsScore?: number | null;
  over: number;
  ball: number;
  legalBallsInInnings: number;
  overBall: string;
  isLegalDelivery: boolean;
  isOverComplete: boolean;
  inningsComplete: boolean;
  inningsStatusNote: string;
  outcome: DeliveryOutcomeType;
  runsScored: number;
  batRuns: number;
  extras: {
    type: 'WD' | 'NB' | 'B' | 'LB' | 'NONE';
    runs: number;
  };
  extrasSummary: ExtrasSummary;
  isWicket: boolean;
  wicketInfo?: string;
  fallOfWickets: FallOfWicket[];
  totalScore: {
    runs: number;
    wickets: number;
    overs: string;
    crr: string;
    rrr: string | null;
  };
  striker: BatterCreaseStats;
  nonStriker: BatterCreaseStats;
  bowler: BowlerSpellStats;
  commentary: string;
  /** ISO 8601 timestamp of the actual delivery event (from provider or simulated clock) */
  deliveryTimestamp: string;
  /** Optional ISO 8601 timestamp when the client received the event */
  receivedAt?: string;
  isSimulated: boolean;
}

