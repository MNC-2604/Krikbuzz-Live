import React, { useState } from 'react';
import { MOCK_COUNTRIES } from '@/data/mockCricketData';

export const HeadToHeadPage: React.FC = () => {
  const [teamA, setTeamA] = useState('IND');
  const [teamB, setTeamB] = useState('AUS');
  const [format, setFormat] = useState<'ALL' | 'TEST' | 'ODI' | 'T20I'>('ALL');

  const seed = (teamA.charCodeAt(0) + teamB.charCodeAt(0) * 3 + format.length * 7) % 30;
  const formatBase = format === 'ALL' ? 120 : format === 'TEST' ? 48 : format === 'ODI' ? 62 : 30;
  const totalMatches = teamA === teamB ? 0 : formatBase + seed;
  const teamAWins = teamA === teamB ? 0 : Math.round(totalMatches * 0.46);
  const draws = teamA === teamB ? 0 : format === 'ODI' || format === 'T20I' ? 3 : Math.round(totalMatches * 0.14);
  const teamBWins = Math.max(0, totalMatches - teamAWins - draws);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-display-md-mobile sm:text-display-md">
          Head-to-Head Analytics
        </h1>
        <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Historical rivalry breakdowns and format-wise win/loss splits (Simulated Demo).
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-xl p-4">
        <select
          value={teamA}
          onChange={(e) => setTeamA(e.target.value)}
          className="rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline px-3 py-2 text-body-sm"
        >
          {MOCK_COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name} ({c.code})
            </option>
          ))}
        </select>

        <select
          value={teamB}
          onChange={(e) => setTeamB(e.target.value)}
          className="rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline px-3 py-2 text-body-sm"
        >
          {MOCK_COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name} ({c.code})
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          {(['ALL', 'TEST', 'ODI', 'T20I'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFormat(f)}
              className={`flex-1 py-2 rounded font-mono text-mono-sm ${
                format === f
                  ? 'bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary'
                  : 'bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-title text-headline-md">
            {teamA} vs {teamB} ({format} • Simulated)
          </h2>
          <span className="font-mono text-mono-sm text-light-on-surface-variant">{totalMatches} Matches</span>
        </div>

        <div className="grid grid-cols-3 gap-4 text-center font-mono tabular-nums">
          <div className="p-4 rounded-lg bg-light-soft-blue dark:bg-dark-soft-blue">
            <p className="text-label-sm text-light-primary dark:text-dark-primary">{teamA} WINS</p>
            <p className="text-display-md-mobile font-bold mt-1">{teamAWins}</p>
          </div>
          <div className="p-4 rounded-lg bg-light-surface dark:bg-dark-surface">
            <p className="text-label-sm text-light-on-surface-variant">DRAWS / NR</p>
            <p className="text-display-md-mobile font-bold mt-1">{draws}</p>
          </div>
          <div className="p-4 rounded-lg bg-light-soft-orange dark:bg-dark-soft-orange">
            <p className="text-label-sm text-light-secondary">{teamB} WINS</p>
            <p className="text-display-md-mobile font-bold mt-1">{teamBWins}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
