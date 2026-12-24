import React, { useState } from 'react';
import { MOCK_RECORDS } from '@/data/mockCricketData';

export const RecordsPage: React.FC = () => {
  const [category, setCategory] = useState<'ALL' | 'Batting' | 'Bowling' | 'Team'>('ALL');
  const [format, setFormat] = useState<'ALL' | 'TEST' | 'ODI' | 'T20I'>('ALL');

  const records = MOCK_RECORDS.filter(
    (r) =>
      (category === 'ALL' || r.category === category) &&
      (format === 'ALL' || r.format === format),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-display-md-mobile sm:text-display-md">
          Cricket Records Centre
        </h1>
        <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          All-time batting, bowling, and team milestones (Demo Reference Dataset).
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {(['ALL', 'Batting', 'Bowling', 'Team'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-3.5 py-1.5 rounded-full font-label text-label-sm ${
                category === c
                  ? 'bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary'
                  : 'bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {(['ALL', 'TEST', 'ODI', 'T20I'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFormat(f)}
              className={`px-3 py-1 rounded font-mono text-mono-sm ${
                format === f
                  ? 'bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange'
                  : 'bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {records.map((rec) => (
          <div
            key={rec.id}
            className="p-5 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="font-label text-[11px] uppercase px-2 py-0.5 rounded bg-light-soft-blue dark:bg-dark-soft-blue text-light-on-soft-blue dark:text-dark-on-soft-blue">
                {rec.category}
              </span>
              <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {rec.format} • {rec.year}
              </span>
            </div>
            <h2 className="font-title text-title-md">{rec.title}</h2>
            <p className="font-title text-display-md-mobile text-light-primary dark:text-dark-primary tabular-nums">
              {rec.value}
            </p>
            <p className="text-body-sm font-semibold">
              {rec.holder} ({rec.country})
            </p>
            <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {rec.context}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
