import React, { useState } from 'react';
import { MOCK_MATCHES, MOCK_TOURNAMENTS } from '@/data/mockCricketData';
import { MatchCard } from '@/components/MatchCard';

export const DomesticCricketPage: React.FC = () => {
  const [region, setRegion] = useState<'ALL' | 'India' | 'England' | 'Australia'>('ALL');
  const domesticMatches = MOCK_MATCHES.filter(
    (m) =>
      (m.category === 'Domestic' || m.category === 'Franchise') &&
      (region === 'ALL' || m.country === region),
  );
  const ranji = MOCK_TOURNAMENTS.find((t) => t.id === 'ranji-2026');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-display-md-mobile sm:text-display-md">
            Domestic Cricket
          </h1>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Ranji Trophy, Sheffield Shield, County Championship, and List-A competitions (Demo).
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {(['ALL', 'India', 'England', 'Australia'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRegion(r)}
              className={`px-3 py-1.5 rounded-full font-label text-label-sm ${
                region === r
                  ? 'bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary'
                  : 'bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {domesticMatches.length === 0 ? (
        <div className="p-6 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-body-sm text-light-on-surface-variant">
          No simulated {region} domestic fixtures in the current demo dataset.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {domesticMatches.map((m) => (
            <MatchCard key={m.id} match={m} />
          ))}
        </div>
      )}

      {ranji && (
        <section className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-headline-md">{ranji.name} — Elite Standings (Demo)</h2>
            <span className="font-mono text-mono-sm text-light-secondary">{ranji.format}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-body-sm">
              <thead className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant border-b border-light-outline dark:border-dark-outline">
                <tr>
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-4">State / Team</th>
                  <th className="py-2 px-3 text-right">P</th>
                  <th className="py-2 px-3 text-right">W</th>
                  <th className="py-2 px-3 text-right">NRR</th>
                  <th className="py-2 pl-3 text-right">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline dark:divide-dark-outline font-mono tabular-nums">
                {ranji.pointsTable.map((row) => (
                  <tr key={row.code}>
                    <td className="py-2.5 pr-3">{row.pos}</td>
                    <td className="py-2.5 pr-4 font-body font-semibold">{row.team}</td>
                    <td className="py-2.5 px-3 text-right">{row.played}</td>
                    <td className="py-2.5 px-3 text-right">{row.won}</td>
                    <td className="py-2.5 px-3 text-right">{row.nrr}</td>
                    <td className="py-2.5 pl-3 text-right font-bold text-light-primary dark:text-dark-primary">
                      {row.pts}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
