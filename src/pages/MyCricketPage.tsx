import React from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { MOCK_COUNTRIES, MOCK_MATCHES, MOCK_PLAYERS } from '@/data/mockCricketData';
import { MatchCard } from '@/components/MatchCard';

export const MyCricketPage: React.FC = () => {
  const {
    favoriteTeams,
    toggleFavoriteTeam,
    favoritePlayers,
    toggleFavoritePlayer,
    favoriteMatches,
    reminders,
    toggleReminder,
  } = useApp();

  const savedMatches = MOCK_MATCHES.filter((m) => favoriteMatches.includes(m.id));
  const savedPlayers = MOCK_PLAYERS.filter((p) => favoritePlayers.includes(p.id));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-display-md-mobile sm:text-display-md">My Cricket Hub</h1>
        <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Your pinned matches, favourite teams &amp; players, and local demo reminders.
        </p>
      </div>

      {/* Favourite Teams */}
      <section className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-title text-headline-md">Favourite Teams ({favoriteTeams.length})</h2>
          <Link to="/countries" className="text-label-sm text-light-primary dark:text-dark-primary hover:underline">
            Manage Teams →
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          {MOCK_COUNTRIES.map((c) => {
            const active = favoriteTeams.includes(c.code);
            return (
              <button
                key={c.code}
                type="button"
                onClick={() => toggleFavoriteTeam(c.code)}
                className={`px-3.5 py-1.5 rounded-full font-label text-label-sm border transition-colors ${
                  active
                    ? 'bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary border-transparent'
                    : 'bg-light-surface dark:bg-dark-surface border-light-outline dark:border-dark-outline text-light-on-surface-variant'
                }`}
              >
                {active ? '★ ' : '+ '}
                {c.name} ({c.code})
              </button>
            );
          })}
        </div>
      </section>

      {/* Pinned Matches */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-title text-headline-md">Pinned Matches ({savedMatches.length})</h2>
          <Link to="/live-matches" className="text-label-sm text-light-primary dark:text-dark-primary hover:underline">
            Browse Matches →
          </Link>
        </div>
        {savedMatches.length === 0 ? (
          <div className="p-6 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-dashed border-light-outline dark:border-dark-outline text-body-sm text-light-on-surface-variant">
            No pinned matches yet. Tap the star icon on any match card to pin it here.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {savedMatches.map((m) => (
              <MatchCard key={m.id} match={m} />
            ))}
          </div>
        )}
      </section>

      {/* Followed Players & Demo Reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-headline-md">Followed Players ({savedPlayers.length})</h2>
            <Link to="/player-universe" className="text-label-sm text-light-primary dark:text-dark-primary hover:underline">
              Explore →
            </Link>
          </div>
          {savedPlayers.length === 0 ? (
            <p className="text-body-sm text-light-on-surface-variant">No players followed yet.</p>
          ) : (
            <div className="space-y-2">
              {savedPlayers.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-lg bg-light-surface dark:bg-dark-surface flex items-center justify-between"
                >
                  <Link to={`/player-profile?id=${p.id}`} className="font-title text-title-md hover:underline">
                    {p.name} <span className="text-body-sm text-light-on-surface-variant">({p.countryCode})</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleFavoritePlayer(p.id)}
                    className="text-label-sm text-light-live dark:text-dark-live"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-3">
          <h2 className="font-title text-headline-md">Match Reminders ({reminders.length} Demo)</h2>
          {reminders.length === 0 ? (
            <p className="text-body-sm text-light-on-surface-variant">
              No active demo reminders. Tap the bell icon on any upcoming match to schedule one.
            </p>
          ) : (
            <div className="space-y-2">
              {reminders.map((r) => (
                <div
                  key={r.matchId}
                  className="p-3 rounded-lg bg-light-surface dark:bg-dark-surface flex items-center justify-between"
                >
                  <div>
                    <p className="font-title text-title-md">{r.matchTitle}</p>
                    <p className="text-body-sm text-light-on-surface-variant">
                      {r.startTime} • {r.minutesBefore}m before
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleReminder(r.matchId, r.matchTitle, r.startTime)}
                    className="text-label-sm text-light-live dark:text-dark-live"
                  >
                    Cancel
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
