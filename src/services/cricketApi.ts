import {
  MOCK_COUNTRIES,
  MOCK_LEADERBOARD,
  MOCK_MATCHES,
  MOCK_NEWS,
  MOCK_PLAYERS,
  MOCK_PREDICTIONS,
  MOCK_RECORDS,
  MOCK_SYNC_ENDPOINTS,
  MOCK_TOURNAMENTS,
} from '@/data/mockCricketData';
import { apiClient } from '@/services/apiClient';
import {
  CountryInfo,
  CricketMatch,
  CricketRecord,
  DataSourceState,
  KrikbuzzApiContract,
  LeaderboardEntry,
  NewsArticle,
  PlayerProfile,
  PredictionMarket,
  SyncEndpoint,
  TournamentInfo,
} from '@/types/cricket';

export interface BackendProviderStatusDto {
  providerName: string;
  configured: boolean;
  enabled: boolean;
  state: DataSourceState;
  freePlanDailyLimit: number;
  hitsUsedToday: number;
  remainingHitsToday: number;
  lastSyncAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  ballByBallAvailableOnPlan: boolean;
}

export interface BackendHealthResponse {
  status: string;
  service: string;
  profile: string;
  timestamp: string;
  websocketEndpoint: string;
  databaseConfigured: boolean;
}

export interface BackendBallDeliveryDto {
  matchId: string;
  sequenceNumber: number;
  inningsNumber: number;
  overNumber: number;
  ballNumber: number;
  overBall: string;
  outcome: string;
  runsScored: number;
  batRuns: number;
  extraType: string;
  extraRuns: number;
  legalDelivery: boolean;
  wicket: boolean;
  strikerName: string;
  nonStrikerName: string;
  bowlerName: string;
  totalScoreRuns: number;
  totalScoreWickets: number;
  oversDisplay: string;
  runRate: string;
  inningsCompleted: boolean;
  resultNote: string | null;
  commentary: string;
  deliveryTimestamp: string;
}

export interface BackendCommentaryDto {
  id: string;
  matchId: string;
  sequenceNumber: number;
  overBall: string;
  commentary: string;
  aiGenerated: boolean;
  source: string;
  createdAt: string;
}

export interface BackendChatMessageDto {
  id: string;
  matchId: string;
  username: string;
  message: string;
  timestamp: string;
  moderationSource: string;
}

export interface BackendBatterScorecardLine {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: string;
}

export interface BackendBowlerScorecardLine {
  name: string;
  overs: string;
  runs: number;
  wickets: number;
  economy: string;
}

export interface BackendInningsScorecardDto {
  inningsNumber: number;
  battingTeamCode: string;
  totalRuns: number;
  wickets: number;
  overs: string;
  runRate: string;
  targetRuns: number | null;
  completed: boolean;
  resultNote: string | null;
  batters: BackendBatterScorecardLine[];
  bowlers: BackendBowlerScorecardLine[];
}

export interface BackendScorecardDto {
  matchId: string;
  series: string;
  status: string;
  innings: BackendInningsScorecardDto[];
}

export interface BackendPlayerSummaryDto {
  id: string;
  name: string;
  country: string;
  currentTeam: string | null;
  role: string | null;
  battingStyle: string | null;
  bowlingStyle: string | null;
  playerImg: string | null;
  dataState: string;
  availableFormats: string[];
  totalMatches: number | null;
  totalRuns: number | null;
  totalWickets: number | null;
  lastSyncedAt: string | null;
}

export interface BackendFormatStatDto {
  format: string;
  statGroup: string;
  matches: number | null;
  innings: number | null;
  runs: number | null;
  average: string | null;
  strikeRate: string | null;
  highestScore: string | null;
  fifties: number | null;
  hundreds: number | null;
  fours: number | null;
  sixes: number | null;
  overs: string | null;
  wickets: number | null;
  economy: string | null;
  bowlingStrikeRate: string | null;
  bestFigures: string | null;
  fourWickets: number | null;
  fiveWickets: number | null;
  catches: number | null;
  stumpings: number | null;
  runOuts: number | null;
}

export interface BackendPlayerMatchAppearanceDto {
  matchId: string;
  opponent: string;
  date: string;
  tournament: string;
  format: string;
  result: string;
  inningsNumber: number;
  entryType: string;
  performance: string;
}

export interface BackendPlayerTeamStintDto {
  team: string;
  firstMatchDate: string;
  lastMatchDate: string;
  matchesPlayed: number;
}

export interface BackendPlayerProfileDetailDto {
  id: string;
  name: string;
  fullName: string | null;
  country: string;
  nationality: string | null;
  currentTeam: string | null;
  role: string | null;
  battingStyle: string | null;
  bowlingStyle: string | null;
  dateOfBirth: string | null;
  age: number | null;
  placeOfBirth: string | null;
  height: string | null;
  playerImg: string | null;
  intlDebut: string | null;
  domesticDebut: string | null;
  testDebutDate: string | null;
  odiDebutDate: string | null;
  t20iDebutDate: string | null;
  awards: string[];
  biographySource: string | null;
  dataState: string;
  dataSource: string;
  lastSyncedAt: string | null;
  formatStats: BackendFormatStatDto[];
  matchHistory: BackendPlayerMatchAppearanceDto[];
  teamsRepresented: BackendPlayerTeamStintDto[];
  playerOfMatchAwards: number;
  availability: {
    bioVerified: boolean;
    formatStatsAvailable: boolean;
    syncedMatchAppearances: number;
    debutsAvailable: boolean;
    teamsTimelineAvailable: boolean;
    awardsAvailable: boolean;
    headToHeadAvailable: boolean;
    note: string;
  };
}

export interface BackendCountryCacheDto {
  id: string;
  name: string;
  flagUrl: string | null;
  lastSyncedAt: string | null;
}

export interface BackendAskMatchResponse {
  matchId: string;
  question: string;
  answer: string;
  aiGenerated: boolean;
  source: string;
  informationAvailable: boolean;
  contextUsed: string[];
}

export interface BackendPredictionDto {
  id: string;
  matchId: string;
  inningsNumber: number;
  overNumber: number;
  bucket: string;
  scored: boolean;
  actualRuns: number | null;
  pointsAwarded: number;
  createdAt: string;
}

export interface BackendLeaderboardEntryDto {
  rank: number;
  userId: string;
  username: string;
  points: number;
  correctPredictions: number;
  totalPredictions: number;
}

class CricketApiService implements KrikbuzzApiContract {
  public readonly integrationStatus = 'disconnected' as const;

  async checkHealth(): Promise<BackendHealthResponse> {
    return apiClient.request<BackendHealthResponse>('/api/health');
  }

  async getProviderStatus(): Promise<BackendProviderStatusDto> {
    return apiClient.request<BackendProviderStatusDto>('/api/provider/status');
  }

  async getBackendMatchesStrict(status?: string): Promise<CricketMatch[] | null> {
    try {
      const q = status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : '';
      const backendMatches = await apiClient.request<
        Array<{
          id: string;
          series: string;
          format: string;
          category: string;
          status: 'LIVE' | 'UPCOMING' | 'RESULT';
          teamACode: string;
          teamAName: string;
          teamBCode: string;
          teamBName: string;
          venue: string;
          dataState?: DataSourceState;
          lastSyncedAt?: string | null;
          startTimeUtc?: string | null;
          matchDate?: string | null;
          providerMessage?: string | null;
          innings: Array<{
            inningsNumber: number;
            battingTeamCode: string;
            totalRuns: number;
            wickets: number;
            overs: string;
            runRate: string;
            resultNote: string | null;
          }>;
        }>
      >(`/api/matches${q}`);

      return backendMatches.map((m) => {
        const inn1 = m.innings[0];
        const inn2 = m.innings[1];
        const dataState: DataSourceState = m.dataState || 'DEMO';
        return {
          id: m.id,
          series: m.series,
          format: (m.format as CricketMatch['format']) || 'T20I',
          category: (m.category as CricketMatch['category']) || 'International',
          gender: "Men's",
          status: m.status,
          statusNote: m.providerMessage || inn2?.resultNote || inn1?.resultNote || m.venue || 'Live Backend Feed',
          venue: m.venue || 'Stadium',
          city: '',
          country: '',
          startTime: m.startTimeUtc || m.matchDate || m.status,
          teamA: { id: m.teamACode.toLowerCase(), code: m.teamACode, name: m.teamAName, shortName: m.teamACode, color: '#2447E8' },
          teamB: { id: m.teamBCode.toLowerCase(), code: m.teamBCode, name: m.teamBName, shortName: m.teamBCode, color: '#FF7138' },
          scoreA: inn1 ? { runs: inn1.totalRuns, wickets: inn1.wickets, overs: inn1.overs, runRate: inn1.runRate } : undefined,
          scoreB: inn2 ? { runs: inn2.totalRuns, wickets: inn2.wickets, overs: inn2.overs, runRate: inn2.runRate } : undefined,
          dataState,
          lastSyncedAt: m.lastSyncedAt ?? null,
          providerMessage: m.providerMessage ?? null,
          isSimulated: dataState === 'DEMO',
        };
      });
    } catch {
      return null;
    }
  }

  async getMatches(filter?: { format?: string; status?: string; category?: string }): Promise<CricketMatch[]> {
    const backendMatches = await this.getBackendMatchesStrict(filter?.status);
    if (backendMatches && backendMatches.length > 0) {
      return backendMatches;
    }

    let items = [...MOCK_MATCHES];
    if (filter?.format && filter.format !== 'ALL') {
      items = items.filter((m) => m.format === filter.format);
    }
    if (filter?.status && filter.status !== 'ALL') {
      items = items.filter((m) => m.status === filter.status);
    }
    if (filter?.category && filter.category !== 'ALL') {
      items = items.filter((m) => m.category === filter.category);
    }
    return items;
  }

  async getMatchById(matchId: string) {
    return apiClient.request(`/api/matches/${encodeURIComponent(matchId)}`);
  }

  async getMatchScorecard(matchId: string): Promise<BackendScorecardDto> {
    return apiClient.request<BackendScorecardDto>(`/api/matches/${encodeURIComponent(matchId)}/scorecard`);
  }

  async getBallsSince(matchId: string, since = 0): Promise<BackendBallDeliveryDto[]> {
    return apiClient.request<BackendBallDeliveryDto[]>(
      `/api/matches/${encodeURIComponent(matchId)}/balls?since=${since}`,
    );
  }

  async getMatchCommentary(matchId: string): Promise<BackendCommentaryDto[]> {
    return apiClient.request<BackendCommentaryDto[]>(
      `/api/matches/${encodeURIComponent(matchId)}/commentary`,
    );
  }

  async askMatch(matchId: string, question: string): Promise<BackendAskMatchResponse> {
    return apiClient.request<BackendAskMatchResponse>(
      `/api/matches/${encodeURIComponent(matchId)}/ask`,
      {
        method: 'POST',
        body: JSON.stringify({ question }),
      },
    );
  }

  async submitOverPrediction(
    matchId: string,
    inningsNumber: number,
    overNumber: number,
    bucket: string,
  ): Promise<BackendPredictionDto> {
    return apiClient.request<BackendPredictionDto>(
      `/api/matches/${encodeURIComponent(matchId)}/predictions`,
      {
        method: 'POST',
        body: JSON.stringify({ inningsNumber, overNumber, bucket }),
      },
    );
  }

  async getMyMatchPredictions(matchId: string): Promise<BackendPredictionDto[]> {
    return apiClient.request<BackendPredictionDto[]>(
      `/api/matches/${encodeURIComponent(matchId)}/my-prediction`,
    );
  }

  async getBackendLeaderboard(): Promise<BackendLeaderboardEntryDto[]> {
    return apiClient.request<BackendLeaderboardEntryDto[]>('/api/leaderboard');
  }

  async getMyLeaderboardEntry(): Promise<BackendLeaderboardEntryDto> {
    return apiClient.request<BackendLeaderboardEntryDto>('/api/leaderboard/me');
  }

  async getMatchChat(matchId: string): Promise<BackendChatMessageDto[]> {
    return apiClient.request<BackendChatMessageDto[]>(
      `/api/matches/${encodeURIComponent(matchId)}/chat`,
    );
  }

  async sendMatchChat(matchId: string, message: string): Promise<BackendChatMessageDto> {
    return apiClient.request<BackendChatMessageDto>(
      `/api/matches/${encodeURIComponent(matchId)}/chat`,
      {
        method: 'POST',
        body: JSON.stringify({ message }),
      },
    );
  }

  async getBackendPlayers(params?: {
    search?: string;
    country?: string;
    role?: string;
    format?: string;
    sync?: boolean;
  }): Promise<BackendPlayerSummaryDto[]> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.country && params.country !== 'ALL') qs.set('country', params.country);
    if (params?.role && params.role !== 'ALL') qs.set('role', params.role);
    if (params?.format && params.format !== 'ALL') qs.set('format', params.format);
    if (params?.sync) qs.set('sync', 'true');
    const q = qs.toString() ? `?${qs.toString()}` : '';
    return apiClient.request<BackendPlayerSummaryDto[]>(`/api/players${q}`);
  }

  async getInternationalPlayers(params?: {
    search?: string;
    country?: string;
    format?: string;
    status?: string;
    gender?: string;
    role?: string;
    page?: number;
    size?: number;
  }): Promise<{
    items: Array<{
      id: string;
      name: string;
      fullName: string | null;
      country: string;
      gender: string | null;
      activeStatus: string | null;
      role: string | null;
      battingStyle: string | null;
      bowlingStyle: string | null;
      playerImg: string | null;
      dataState: string;
      biographySource: string | null;
      availableFormats: string[];
      totalMatches: number;
      totalRuns: number;
      totalWickets: number;
      lastIntlMatchDate: string | null;
    }>;
    totalCount: number;
    page: number;
    size: number;
    totalPages: number;
    countries: Array<{ country: string; playerCount: number }>;
    coverage?: {
      totalInternationalPlayers: number;
      totalCountries: number;
      menCount: number;
      womenCount: number;
      recentlyActiveCount: number;
      historicalCount: number;
      exhibitionOnlyCount: number;
      testCount: number;
      odiCount: number;
      t20iCount: number;
      bioVerifiedCount: number;
      withPhotosCount: number;
      withStatsCount: number;
    };
    sourceAttribution: string;
  }> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.country && params.country !== 'ALL') qs.set('country', params.country);
    if (params?.format && params.format !== 'ALL') qs.set('format', params.format);
    if (params?.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params?.gender && params.gender !== 'ALL') qs.set('gender', params.gender);
    if (params?.role && params.role !== 'ALL') qs.set('role', params.role);
    if (typeof params?.page === 'number') qs.set('page', String(params.page));
    if (typeof params?.size === 'number') qs.set('size', String(params.size));
    const q = qs.toString() ? `?${qs.toString()}` : '';
    return apiClient.request(`/api/players/international${q}`);
  }

  async getBackendPlayerProfile(playerId: string, refresh = false): Promise<BackendPlayerProfileDetailDto> {
    return apiClient.request<BackendPlayerProfileDetailDto>(
      `/api/players/${encodeURIComponent(playerId)}?refresh=${refresh}`,
    );
  }

  async getBackendCountries(sync = false): Promise<BackendCountryCacheDto[]> {
    return apiClient.request<BackendCountryCacheDto[]>(`/api/countries?sync=${sync}`);
  }

  async getPlayerAiIntelligence(playerId: string): Promise<{
    playerId: string;
    playerName: string;
    summary: string;
    aiGenerated: boolean;
    source: string;
    tags: string[];
    contextUsed: string[];
  }> {
    return apiClient.request(`/api/players/${encodeURIComponent(playerId)}/ai-intelligence`, {
      method: 'POST',
    });
  }

  async getHistoricalStats(): Promise<{
    totalUniquePlayers: number;
    totalHistoricalMatches: number;
    totalPerformances: number;
    totalTeams: number;
    playersWithBattingStats: number;
    playersWithBowlingStats: number;
    playersWithMatchHistory: number;
    attribution: string;
  }> {
    return apiClient.request('/api/historical/stats');
  }

  async getHistoricalTeams(): Promise<
    Array<{ team: string; matches_played: number; first_match_date: string; last_match_date: string }>
  > {
    return apiClient.request('/api/historical/teams');
  }

  async getPlayers(query?: string): Promise<PlayerProfile[]> {
    if (!query?.trim()) return MOCK_PLAYERS;
    const q = query.toLowerCase();
    return MOCK_PLAYERS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.country.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q),
    );
  }

  async getTournaments(): Promise<TournamentInfo[]> {
    return MOCK_TOURNAMENTS;
  }

  async getCountries(): Promise<CountryInfo[]> {
    return MOCK_COUNTRIES;
  }

  async getRecords(): Promise<CricketRecord[]> {
    return MOCK_RECORDS;
  }

  async getPredictions(): Promise<PredictionMarket[]> {
    return MOCK_PREDICTIONS;
  }

  async getLeaderboard(): Promise<LeaderboardEntry[]> {
    return MOCK_LEADERBOARD;
  }

  async getNews(): Promise<NewsArticle[]> {
    return MOCK_NEWS;
  }

  getSyncEndpoints(): SyncEndpoint[] {
    return MOCK_SYNC_ENDPOINTS;
  }

  async queryAskAi(prompt: string): Promise<{ reply: string; isSimulated: true; disclaimer: string }> {
    const q = prompt.toLowerCase();
    const disclaimer =
      'Simulated AI Response (Backend AI Gateway Disconnected — generated from local demo dataset, not live telemetry).';

    if (q.includes('dheeraj') || q.includes('varma')) {
      return {
        reply:
          'Dheeraj Varma (Simulated Profile): 98 matches, 4,280 runs at 51.6 avg and 148.4 SR. Recent form rating is 94/100 with a 162.8 SR against spin in middle overs.',
        isSimulated: true,
        disclaimer,
      };
    }

    if (q.includes('ind') || q.includes('aus') || q.includes('mcg') || q.includes('win')) {
      return {
        reply:
          'IND vs AUS 3rd T20I (Simulated Demo Match): India is 194/4 (18.2 ov) chasing 218, needing 24 runs off 10 balls (RRR 14.40). Simulated win probability currently favours India at 64%.',
        isSimulated: true,
        disclaimer,
      };
    }

    return {
      reply: `Simulated Krikbuzz AI analysis for "${prompt}": Based on local demo data, India (64% win prob) and England (58% win prob at Lord's) lead our featured simulated fixtures. Connect the backend AI endpoint for live inference.`,
      isSimulated: true,
      disclaimer,
    };
  }
}

export const cricketApi = new CricketApiService();
