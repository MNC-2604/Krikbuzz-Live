import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { MOCK_COUNTRIES, MOCK_PLAYERS, MOCK_TOURNAMENTS } from '@/data/mockCricketData';

export const APP_ROUTES_INDEX = [
  { path: '/', label: 'Global Cricket Home', category: 'Core' },
  { path: '/dashboard', label: 'Dashboard', category: 'Core' },
  { path: '/live-matches', label: 'Live Matches', category: 'Matches' },
  { path: '/match-analytics', label: 'Match Analytics', category: 'Matches' },
  { path: '/match-explorer', label: 'Global Match Explorer', category: 'Explorer' },
  { path: '/formats', label: 'Cricket Format Explorer', category: 'Explorer' },
  { path: '/international', label: 'International Cricket', category: 'Explorer' },
  { path: '/domestic', label: 'Domestic Cricket', category: 'Explorer' },
  { path: '/mens-womens', label: "Men's & Women's Cricket", category: 'Explorer' },
  { path: '/youth-junior', label: 'Youth & Junior Cricket', category: 'Explorer' },
  { path: '/club-academy', label: 'Club, School & Academy', category: 'Explorer' },
  { path: '/tournaments', label: 'Tournament Centre', category: 'Explorer' },
  { path: '/countries', label: 'Country & Team Centre', category: 'Explorer' },
  { path: '/records', label: 'Cricket Records Centre', category: 'Explorer' },
  { path: '/player-universe', label: 'Player Universe', category: 'Players' },
  { path: '/international-players', label: 'International Players', category: 'Players' },
  { path: '/players', label: 'Player Performance', category: 'Players' },
  { path: '/player-profile', label: 'Player Profile (Dheeraj Varma)', category: 'Players' },
  { path: '/player-comparison', label: 'Player Comparison', category: 'Players' },
  { path: '/head-to-head', label: 'Head-to-Head Analytics', category: 'Players' },
  { path: '/ai-player-intelligence', label: 'AI Player Intelligence', category: 'Players' },
  { path: '/predictions', label: 'Predictions', category: 'Community' },
  { path: '/leaderboard', label: 'Leaderboard', category: 'Community' },
  { path: '/fan-chat', label: 'Fan Chat', category: 'Community' },
  { path: '/ask-ai', label: 'Ask Krikbuzz AI', category: 'AI' },
  { path: '/my-cricket', label: 'My Cricket Hub', category: 'Personal' },
  { path: '/news', label: 'News & Highlights', category: 'Media' },
  { path: '/automation-sync', label: 'Automation & Data Sync', category: 'System' },
  { path: '/settings', label: 'Settings', category: 'System' },
];

export const GlobalSearchModal: React.FC = () => {
  const { matches, searchOpen, setSearchOpen } = useApp();
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (!searchOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, setSearchOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return {
      screens: APP_ROUTES_INDEX.filter(
        (r) => !q || r.label.toLowerCase().includes(q) || r.category.toLowerCase().includes(q),
      ).slice(0, 6),
      matches: matches.filter(
        (m) =>
          !q ||
          m.series.toLowerCase().includes(q) ||
          m.teamA.name.toLowerCase().includes(q) ||
          m.teamB.name.toLowerCase().includes(q),
      ).slice(0, 4),
      players: MOCK_PLAYERS.filter(
        (p) => !q || p.name.toLowerCase().includes(q) || p.country.toLowerCase().includes(q),
      ).slice(0, 4),
      tournaments: MOCK_TOURNAMENTS.filter((t) => !q || t.name.toLowerCase().includes(q)).slice(0, 3),
      countries: MOCK_COUNTRIES.filter((c) => !q || c.name.toLowerCase().includes(q)).slice(0, 3),
    };
  }, [query]);

  if (!searchOpen) return null;

  const go = (path: string) => {
    setSearchOpen(false);
    setQuery('');
    navigate(path);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center p-4 pt-16 sm:pt-24"
      onClick={() => setSearchOpen(false)}
    >
      <div
        className="w-full max-w-2xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-light-outline dark:border-dark-outline">
          <span className="material-symbols-outlined text-light-on-surface-variant dark:text-dark-on-surface-variant">
            search
          </span>
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search matches, players, screens, countries, tournaments..."
            className="w-full bg-transparent border-none focus:ring-0 text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="px-2 py-1 rounded text-label-sm bg-light-surface-elevated dark:bg-dark-surface-elevated text-light-on-surface-variant dark:text-dark-on-surface-variant"
          >
            ESC
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-5">
          {results.screens.length > 0 && (
            <div>
              <p className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant mb-2">
                Screens &amp; Sections
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {results.screens.map((s) => (
                  <button
                    key={s.path}
                    type="button"
                    onClick={() => go(s.path)}
                    className="flex items-center justify-between px-3 py-2 rounded bg-light-surface-elevated/70 dark:bg-dark-surface-elevated/60 hover:bg-light-soft-blue dark:hover:bg-dark-soft-blue text-left transition-colors"
                  >
                    <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                      {s.label}
                    </span>
                    <span className="text-body-sm text-light-primary dark:text-dark-primary">
                      {s.category}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.matches.length > 0 && (
            <div>
              <p className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant mb-2">
                Simulated Matches
              </p>
              <div className="space-y-1.5">
                {results.matches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => go(`/match-analytics?match=${m.id}`)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded hover:bg-light-surface-elevated dark:hover:bg-dark-surface-elevated text-left"
                  >
                    <span className="text-body-md font-medium">
                      {m.teamA.name} vs {m.teamB.name}
                    </span>
                    <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {m.format} • {m.status}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.players.length > 0 && (
            <div>
              <p className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant mb-2">
                Players
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {results.players.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => go(`/player-profile?id=${p.id}`)}
                    className="flex items-center justify-between px-3 py-2 rounded hover:bg-light-surface-elevated dark:hover:bg-dark-surface-elevated text-left"
                  >
                    <span className="font-medium text-body-md">{p.name}</span>
                    <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {p.countryCode} • {p.role}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
