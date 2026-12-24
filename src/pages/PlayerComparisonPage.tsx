import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MOCK_PLAYERS } from '@/data/mockCricketData';
import { BackendPlayerSummaryDto, cricketApi } from '@/services/cricketApi';

interface ComparablePlayer {
  id: string;
  name: string;
  country: string;
  matches: number;
  runs: number;
  average: number;
  strikeRate: number;
  wickets: number;
  formRating: number | null;
  isDemo: boolean;
}

export const PlayerComparisonPage: React.FC = () => {
  const [params] = useSearchParams();
  const [p1Id, setP1Id] = useState(params.get('p1') || MOCK_PLAYERS[0].id);
  const [p2Id, setP2Id] = useState(MOCK_PLAYERS[1].id);
  const [realPlayers, setRealPlayers] = useState<BackendPlayerSummaryDto[]>([]);

  useEffect(() => {
    let active = true;
    cricketApi
      .getBackendPlayers()
      .then((rows) => {
        if (active) setRealPlayers(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const allPlayers: ComparablePlayer[] = useMemo(() => {
    const real: ComparablePlayer[] = realPlayers.map((p) => ({
      id: p.id,
      name: p.name,
      country: p.country,
      matches: p.totalMatches ?? 0,
      runs: p.totalRuns ?? 0,
      average: 0,
      strikeRate: 0,
      wickets: p.totalWickets ?? 0,
      formRating: null,
      isDemo: false,
    }));
    const demo: ComparablePlayer[] = MOCK_PLAYERS.map((p) => ({
      id: p.id,
      name: p.name,
      country: p.countryCode,
      matches: p.stats.matches,
      runs: p.stats.runs,
      average: p.stats.average,
      strikeRate: p.stats.strikeRate,
      wickets: p.stats.wickets,
      formRating: p.formRating,
      isDemo: true,
    }));
    return [...real, ...demo];
  }, [realPlayers]);

  const p1 = allPlayers.find((p) => p.id === p1Id) || allPlayers[0];
  const p2 = allPlayers.find((p) => p.id === p2Id) || allPlayers[1] || allPlayers[0];

  const metrics: Array<{ label: string; v1: number; v2: number; suffix?: string }> = [
    { label: 'Matches', v1: p1.matches, v2: p2.matches },
    { label: 'Career Runs', v1: p1.runs, v2: p2.runs },
    { label: 'Batting Average', v1: p1.average, v2: p2.average },
    { label: 'Strike Rate', v1: p1.strikeRate, v2: p2.strikeRate },
    { label: 'Wickets', v1: p1.wickets, v2: p2.wickets },
    { label: 'Demo Form Rating', v1: p1.formRating ?? 0, v2: p2.formRating ?? 0, suffix: '/100' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-display-md-mobile sm:text-display-md">Player Comparison</h1>
        <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Side-by-side comparison across Neon-cached CricAPI players and clearly labelled demo sample players.
        </p>
      </div>

      {/* Selector Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border-2 border-light-primary dark:border-dark-primary">
          <label className="block font-label text-label-sm uppercase text-light-primary dark:text-dark-primary mb-1">
            Player A ({p1.isDemo ? 'Demo Sample' : 'CricAPI'})
          </label>
          <select
            value={p1.id}
            onChange={(e) => setP1Id(e.target.value)}
            aria-label="Select Player A"
            className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-body-md px-3 py-2"
          >
            {allPlayers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.country}) {p.isDemo ? '— Demo' : '— CricAPI'}
              </option>
            ))}
          </select>
        </div>

        <div className="p-4 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border-2 border-light-secondary">
          <label className="block font-label text-label-sm uppercase text-light-secondary mb-1">
            Player B ({p2.isDemo ? 'Demo Sample' : 'CricAPI'})
          </label>
          <select
            value={p2.id}
            onChange={(e) => setP2Id(e.target.value)}
            aria-label="Select Player B"
            className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-body-md px-3 py-2"
          >
            {allPlayers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.country}) {p.isDemo ? '— Demo' : '— CricAPI'}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Comparison Bars */}
      <div className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-5">
        {metrics.map((m) => {
          const total = m.v1 + m.v2 || 1;
          const pct1 = Math.round((m.v1 / total) * 100);
          return (
            <div key={m.label} className="space-y-1.5">
              <div className="flex items-center justify-between font-mono tabular-nums text-body-sm">
                <span className="font-semibold text-light-primary dark:text-dark-primary">
                  {m.v1.toLocaleString()}
                  {m.suffix || ''}
                </span>
                <span className="font-body text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {m.label}
                </span>
                <span className="font-semibold text-light-secondary">
                  {m.v2.toLocaleString()}
                  {m.suffix || ''}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-light-surface-elevated dark:bg-dark-surface-elevated overflow-hidden flex">
                <div className="bg-light-primary dark:bg-dark-primary" style={{ width: `${pct1}%` }} />
                <div className="bg-light-secondary flex-1" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
