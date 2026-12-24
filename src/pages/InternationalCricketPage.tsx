import React, { useState } from 'react';
import { MOCK_COUNTRIES, MOCK_MATCHES } from '@/data/mockCricketData';
import { MatchCard } from '@/components/MatchCard';

export const InternationalCricketPage: React.FC = () => {
  const [formatTab, setFormatTab] = useState<'ALL' | 'TEST' | 'ODI' | 'T20I'>('ALL');
  const intlMatches = MOCK_MATCHES.filter(
    (m) => m.category === 'International' && (formatTab === 'ALL' || m.format === formatTab),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-display-md-mobile sm:text-display-md">
            International Cricket
          </h1>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Bilateral tours, ICC World Test Championship, and global rankings (Simulated Demo).
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {(['ALL', 'TEST', 'ODI', 'T20I'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFormatTab(tab)}
              className={`px-3.5 py-1.5 rounded-full font-label text-label-sm ${
                formatTab === tab
                  ? 'bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary'
                  : 'bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {intlMatches.map((m) => (
          <MatchCard key={m.id} match={m} />
        ))}
      </div>

      <section className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-4">
        <h2 className="font-title text-headline-md">ICC Team Standings Snapshot (Simulated)</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-body-sm">
            <thead className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant border-b border-light-outline dark:border-dark-outline">
              <tr>
                <th className="py-2.5 pr-4">Country</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Test</th>
                <th className="py-2.5 px-3 text-right">ODI</th>
                <th className="py-2.5 pl-3 text-right">T20I</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline dark:divide-dark-outline font-mono tabular-nums">
              {MOCK_COUNTRIES.slice(0, 6).map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5 pr-4 font-body font-semibold">{c.name}</td>
                  <td className="py-2.5 px-3 font-body text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {c.status}
                  </td>
                  <td className="py-2.5 px-3 text-right">{c.testRank ?? '—'}</td>
                  <td className="py-2.5 px-3 text-right">#{c.odiRank}</td>
                  <td className="py-2.5 pl-3 text-right text-light-primary dark:text-dark-primary">#{c.t20Rank}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
