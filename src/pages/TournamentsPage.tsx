import React, { useState } from 'react';
import { MOCK_TOURNAMENTS } from '@/data/mockCricketData';

export const TournamentsPage: React.FC = () => {
  const [selectedId, setSelectedId] = useState(MOCK_TOURNAMENTS[0].id);
  const active = MOCK_TOURNAMENTS.find((t) => t.id === selectedId) || MOCK_TOURNAMENTS[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-display-md-mobile sm:text-display-md">Tournament Centre</h1>
        <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Global competitions, points tables, and net run-rate standings (Simulated Demo).
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {MOCK_TOURNAMENTS.map((t) => {
          const isSelected = t.id === active.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              className={`text-left p-5 rounded-xl border transition-all ${
                isSelected
                  ? 'bg-light-soft-blue dark:bg-dark-soft-blue border-light-primary dark:border-dark-primary'
                  : 'bg-light-surface-card dark:bg-dark-surface-card border-light-outline dark:border-dark-outline'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-light-primary text-white">
                  {t.format}
                </span>
                <span className="font-label text-[11px] uppercase text-light-secondary">{t.status}</span>
              </div>
              <h2 className="font-title text-title-md">{t.name}</h2>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                {t.teamsCount} Teams • {t.matchesCount} Matches • Leader: {t.leader}
              </p>
            </button>
          );
        })}
      </div>

      <section className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-title text-headline-md">{active.name} — Points Table (Demo)</h2>
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Season {active.season} • {active.region}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-body-sm">
            <thead className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant border-b border-light-outline dark:border-dark-outline">
              <tr>
                <th className="py-2.5 pr-3">Pos</th>
                <th className="py-2.5 pr-4">Team</th>
                <th className="py-2.5 px-3 text-right">P</th>
                <th className="py-2.5 px-3 text-right">W</th>
                <th className="py-2.5 px-3 text-right">L</th>
                <th className="py-2.5 px-3 text-right">NRR</th>
                <th className="py-2.5 pl-3 text-right">Pts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline dark:divide-dark-outline font-mono tabular-nums">
              {active.pointsTable.map((row) => (
                <tr key={row.code}>
                  <td className="py-3 pr-3">{row.pos}</td>
                  <td className="py-3 pr-4 font-body font-semibold">{row.team}</td>
                  <td className="py-3 px-3 text-right">{row.played}</td>
                  <td className="py-3 px-3 text-right">{row.won}</td>
                  <td className="py-3 px-3 text-right">{row.lost}</td>
                  <td className="py-3 px-3 text-right">{row.nrr}</td>
                  <td className="py-3 pl-3 text-right font-bold text-light-primary dark:text-dark-primary">
                    {row.pts}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
