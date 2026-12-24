import React, { useMemo, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { MatchCard } from '@/components/MatchCard';
import { BallByBallLiveCentre } from '@/components/BallByBallLiveCentre';
import { MatchFormat, MatchStatus } from '@/types/cricket';

export const LiveMatchesPage: React.FC = () => {
  const { matches } = useApp();
  const [statusFilter, setStatusFilter] = useState<'ALL' | MatchStatus>('ALL');
  const [formatFilter, setFormatFilter] = useState<'ALL' | MatchFormat>('ALL');
  const [query, setQuery] = useState('');
  const liveMatches = useMemo(() => matches.filter((m) => m.status === 'LIVE'), [matches]);
  const [selectedLiveId, setSelectedLiveId] = useState('');

  const selectedLiveMatch =
    liveMatches.find((m) => m.id === selectedLiveId) || liveMatches[0] || matches[0];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((m) => {
      const sOk = statusFilter === 'ALL' || m.status === statusFilter;
      const fOk = formatFilter === 'ALL' || m.format === formatFilter;
      const qOk =
        !q ||
        m.series.toLowerCase().includes(q) ||
        m.teamA.name.toLowerCase().includes(q) ||
        m.teamB.name.toLowerCase().includes(q);
      return sOk && fOk && qOk;
    });
  }, [matches, statusFilter, formatFilter, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-display-md-mobile sm:text-display-md">Live Matches</h1>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Real-time style match centre powered by local simulated demo feeds.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <span className="material-symbols-outlined text-[18px] absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant">
            search
          </span>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search team or series..."
            className="w-full pl-9 pr-3 py-2 rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-body-sm focus:border-light-primary focus:ring-0"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(['ALL', 'LIVE', 'UPCOMING', 'RESULT'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-full font-label text-label-sm whitespace-nowrap transition-colors ${
                statusFilter === st
                  ? 'bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary'
                  : 'bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              {st === 'ALL' ? 'All Matches' : st}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(['ALL', 'T20I', 'ODI', 'TEST', 'T20', 'FC'] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => setFormatFilter(fmt)}
              className={`px-3 py-1 rounded font-mono text-mono-sm whitespace-nowrap transition-colors ${
                formatFilter === fmt
                  ? 'bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange'
                  : 'bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              {fmt}
            </button>
          ))}
        </div>
      </div>

      {/* Ball-by-Ball Live Match Centre */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-light-live dark:bg-dark-live animate-pulse" />
            <h2 className="font-title text-headline-md">Ball-by-Ball Live Commentary</h2>
          </div>
          <select
            value={selectedLiveMatch.id}
            onChange={(e) => setSelectedLiveId(e.target.value)}
            aria-label="Select live match for ball-by-ball commentary"
            className="w-full sm:w-80 rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-body-sm px-3 py-1.5 focus:border-light-primary focus:ring-0"
          >
            {liveMatches.map((m) => (
              <option key={m.id} value={m.id}>
                {m.teamA.code} vs {m.teamB.code} — {m.series}
              </option>
            ))}
          </select>
        </div>
        <BallByBallLiveCentre match={selectedLiveMatch} />
      </div>

      {/* Match Grid */}
      {filtered.length === 0 ? (
        <div className="p-8 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-center">
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No simulated matches match the selected filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((match) => (
            <MatchCard key={match.id} match={match} />
          ))}
        </div>
      )}
    </div>
  );
};
