import React, { createContext, useContext, useEffect, useState } from 'react';
import { AppSettings, CricketMatch, MatchReminder } from '@/types/cricket';
import { MOCK_MATCHES } from '@/data/mockCricketData';
import { cricketApi } from '@/services/cricketApi';
import { stompService } from '@/services/stompClient';
import { storageService } from '@/services/storageService';

interface ToastItem {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning';
}

interface AppContextValue {
  matches: CricketMatch[];
  refreshMatches: () => Promise<void>;
  favoriteTeams: string[];
  toggleFavoriteTeam: (code: string) => void;
  favoritePlayers: string[];
  toggleFavoritePlayer: (id: string) => void;
  favoriteMatches: string[];
  toggleFavoriteMatch: (id: string) => void;
  reminders: MatchReminder[];
  toggleReminder: (matchId: string, matchTitle: string, startTime: string, minutesBefore?: 15 | 30 | 60) => void;
  hasReminder: (matchId: string) => boolean;
  userPredictions: Record<string, string>;
  submitPrediction: (marketId: string, optionId: string, label: string) => void;
  settings: AppSettings;
  updateSettings: (next: AppSettings) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  alertsOpen: boolean;
  setAlertsOpen: (open: boolean) => void;
  toasts: ToastItem[];
  showToast: (message: string, type?: 'info' | 'success' | 'warning') => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [matches, setMatches] = useState<CricketMatch[]>(MOCK_MATCHES);
  const [favoriteTeams, setFavoriteTeams] = useState<string[]>(() => storageService.getFavoriteTeams());
  const [favoritePlayers, setFavoritePlayers] = useState<string[]>(() => storageService.getFavoritePlayers());
  const [favoriteMatches, setFavoriteMatches] = useState<string[]>(() => storageService.getFavoriteMatches());
  const [reminders, setReminders] = useState<MatchReminder[]>(() => storageService.getReminders());
  const [userPredictions, setUserPredictions] = useState<Record<string, string>>(() =>
    storageService.getPredictions(),
  );
  const [settings, setSettings] = useState<AppSettings>(() => storageService.getSettings());
  const [searchOpen, setSearchOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => storageService.setFavoriteTeams(favoriteTeams), [favoriteTeams]);
  useEffect(() => storageService.setFavoritePlayers(favoritePlayers), [favoritePlayers]);
  useEffect(() => storageService.setFavoriteMatches(favoriteMatches), [favoriteMatches]);
  useEffect(() => storageService.setReminders(reminders), [reminders]);
  useEffect(() => storageService.setPredictions(userPredictions), [userPredictions]);
  useEffect(() => storageService.setSettings(settings), [settings]);

  const refreshMatches = async () => {
    const list = await cricketApi.getMatches();
    if (list.length > 0) {
      setMatches(list);
    }
  };

  useEffect(() => {
    let active = true;
    cricketApi.getMatches().then((list) => {
      if (active && list.length > 0) {
        setMatches(list);
      }
    });
    const client = stompService.connect({
      onConnect: () => {
        if (!active) return;
        stompService.subscribeJson<{ id: string }>('/topic/matches/updates', () => {
          cricketApi.getMatches().then((list) => {
            if (active && list.length > 0) setMatches(list);
          });
        });
      },
    });
    return () => {
      active = false;
      if (client.connected) stompService.disconnect();
    };
  }, []);

  const showToast = (message: string, type: 'info' | 'success' | 'warning' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  };

  const toggleFavoriteTeam = (code: string) => {
    setFavoriteTeams((prev) => {
      const exists = prev.includes(code);
      const next = exists ? prev.filter((c) => c !== code) : [...prev, code];
      showToast(exists ? `Removed ${code} from My Cricket` : `Added ${code} to My Cricket`, 'success');
      return next;
    });
  };

  const toggleFavoritePlayer = (id: string) => {
    setFavoritePlayers((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((p) => p !== id) : [...prev, id];
      showToast(exists ? 'Removed player from favourites' : 'Added player to favourites', 'success');
      return next;
    });
  };

  const toggleFavoriteMatch = (id: string) => {
    setFavoriteMatches((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((m) => m !== id) : [...prev, id];
      showToast(exists ? 'Unpinned match from My Cricket' : 'Pinned match to My Cricket', 'success');
      return next;
    });
  };

  const toggleReminder = (
    matchId: string,
    matchTitle: string,
    startTime: string,
    minutesBefore: 15 | 30 | 60 = 15,
  ) => {
    setReminders((prev) => {
      const exists = prev.some((r) => r.matchId === matchId);
      if (exists) {
        showToast(`Demo reminder cancelled for ${matchTitle}`, 'info');
        return prev.filter((r) => r.matchId !== matchId);
      }
      showToast(`Demo reminder set (${minutesBefore}m before) for ${matchTitle}`, 'success');
      return [
        ...prev,
        {
          matchId,
          matchTitle,
          startTime,
          minutesBefore,
          createdAt: new Date().toISOString(),
        },
      ];
    });
  };

  const hasReminder = (matchId: string) => reminders.some((r) => r.matchId === matchId);

  const submitPrediction = (marketId: string, optionId: string, label: string) => {
    setUserPredictions((prev) => ({ ...prev, [marketId]: optionId }));
    showToast(`Demo prediction locked: "${label}"`, 'success');
  };

  const updateSettings = (next: AppSettings) => {
    setSettings(next);
    showToast('Preferences saved locally', 'success');
  };

  return (
    <AppContext.Provider
      value={{
        matches,
        refreshMatches,
        favoriteTeams,
        toggleFavoriteTeam,
        favoritePlayers,
        toggleFavoritePlayer,
        favoriteMatches,
        toggleFavoriteMatch,
        reminders,
        toggleReminder,
        hasReminder,
        userPredictions,
        submitPrediction,
        settings,
        updateSettings,
        searchOpen,
        setSearchOpen,
        alertsOpen,
        setAlertsOpen,
        toasts,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
