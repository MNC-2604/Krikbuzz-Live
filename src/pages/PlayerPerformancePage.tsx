import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MOCK_PLAYERS } from '@/data/mockCricketData';

export const PlayerPerformancePage: React.FC = () => {
  const [selectedId, setSelectedId] = useState(MOCK_PLAYERS[0].id);
  const [format, setFormat] = useState<'T20I' | 'ODI' | 'TEST'>('T20I');

  const player = MOCK_PLAYERS.find((p) => p.id === selectedId) || MOCK_PLAYERS[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-display-md-mobile sm:text-display-md">
            Player Performance
          </h1>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Impact scores, recent innings form, and phase-wise strike metrics (Simulated Demo).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            aria-label="Select player"
            className="rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-body-sm px-3 py-2"
          >
            {MOCK_PLAYERS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.countryCode})
              </option>
            ))}
          </select>

          <div className="inline-flex rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-1">
            {(['T20I', 'ODI', 'TEST'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFormat(f)}
                className={`px-3 py-1 rounded font-mono text-mono-sm ${
                  format === f
                    ? 'bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary'
                    : ''
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Form Index', value: `${player.formRating}/100`, accent: 'text-light-secondary' },
          { label: 'Career Runs', value: player.stats.runs.toLocaleString(), accent: 'text-light-primary dark:text-dark-primary' },
          { label: 'Strike Rate', value: player.stats.strikeRate.toFixed(1), accent: '' },
          { label: 'Average', value: player.stats.average.toFixed(1), accent: '' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="p-4 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline"
          >
            <p className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {kpi.label}
            </p>
            <p className={`font-title text-headline-lg mt-1 tabular-nums ${kpi.accent}`}>{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-3">
          <h2 className="font-title text-headline-md">Recent 5-Match Trend ({format} • Demo)</h2>
          <div className="flex items-end gap-3 h-40 pt-4">
            {player.recentScores.map((sc, i) => {
              const numeric = parseInt(sc.replace(/[^0-9]/g, ''), 10) || 30;
              const pct = Math.min(100, Math.max(20, numeric));
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-1.5">
                  <span className="font-mono text-mono-sm tabular-nums">{sc}</span>
                  <div
                    className="w-full max-w-[48px] rounded-t bg-light-primary dark:bg-dark-primary"
                    style={{ height: `${pct}%` }}
                  />
                  <span className="font-mono text-[11px] text-light-on-surface-variant">M{i + 1}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <span className="font-label text-[11px] uppercase px-2.5 py-0.5 rounded-full bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange">
              Simulated AI Scouting Note
            </span>
            <h2 className="font-title text-headline-md">{player.name}</h2>
            <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {player.aiSummary}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to={`/player-profile?id=${player.id}`}
              className="px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary font-label text-label-sm"
            >
              Full Profile
            </Link>
            <Link
              to={`/player-comparison?p1=${player.id}`}
              className="px-4 py-2 rounded border border-light-outline dark:border-dark-outline font-label text-label-sm"
            >
              Compare Player
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
