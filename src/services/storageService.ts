import { AppSettings, FanChatMessage, MatchReminder } from '@/types/cricket';

const KEYS = {
  FAVORITE_TEAMS: 'krikbuzz-fav-teams',
  FAVORITE_PLAYERS: 'krikbuzz-fav-players',
  FAVORITE_MATCHES: 'krikbuzz-fav-matches',
  REMINDERS: 'krikbuzz-reminders',
  PREDICTIONS: 'krikbuzz-predictions',
  SETTINGS: 'krikbuzz-settings',
  FAN_CHAT: 'krikbuzz-fan-chat',
};

export const DEFAULT_SETTINGS: AppSettings = {
  notifications: {
    wickets: true,
    milestones: true,
    matchStart: true,
    predictionResults: false,
  },
  display: {
    compactCards: false,
    showWinProb: true,
    autoRefreshDemo: false,
    defaultFormat: 'ALL',
  },
  dataMode: 'simulated-local',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export const storageService = {
  getFavoriteTeams: (): string[] => readJson(KEYS.FAVORITE_TEAMS, ['IND', 'MI', 'IND-W']),
  setFavoriteTeams: (teams: string[]) => writeJson(KEYS.FAVORITE_TEAMS, teams),

  getFavoritePlayers: (): string[] => readJson(KEYS.FAVORITE_PLAYERS, ['dheeraj-varma', 'jasprit-bumrah']),
  setFavoritePlayers: (players: string[]) => writeJson(KEYS.FAVORITE_PLAYERS, players),

  getFavoriteMatches: (): string[] => readJson(KEYS.FAVORITE_MATCHES, ['ind-aus-t20-1']),
  setFavoriteMatches: (matches: string[]) => writeJson(KEYS.FAVORITE_MATCHES, matches),

  getReminders: (): MatchReminder[] => readJson(KEYS.REMINDERS, []),
  setReminders: (reminders: MatchReminder[]) => writeJson(KEYS.REMINDERS, reminders),

  getPredictions: (): Record<string, string> => readJson(KEYS.PREDICTIONS, {}),
  setPredictions: (preds: Record<string, string>) => writeJson(KEYS.PREDICTIONS, preds),

  getSettings: (): AppSettings => readJson(KEYS.SETTINGS, DEFAULT_SETTINGS),
  setSettings: (settings: AppSettings) => writeJson(KEYS.SETTINGS, settings),

  getFanChatMessages: (fallback: FanChatMessage[]): FanChatMessage[] => readJson(KEYS.FAN_CHAT, fallback),
  setFanChatMessages: (msgs: FanChatMessage[]) => writeJson(KEYS.FAN_CHAT, msgs),
};
