import React, { useState } from 'react';
import { MOCK_MATCHES } from '@/data/mockCricketData';
import { MatchCard } from '@/components/MatchCard';
import { MatchFormat } from '@/types/cricket';

const FORMAT_DETAILS: Array<{
  format: MatchFormat;
  title: string;
  overs: string;
  ballColor: string;
  description: string;
}> = [
  { format: 'TEST', title: 'Test Cricket', overs: '5 Days • Unlimited', ballColor: 'Red / Pink', description: 'The pinnacle 5-day multi-innings format testing endurance, seam movement, and tactical patience.' },
  { format: 'ODI', title: 'One Day International', overs: '50 Overs / side', ballColor: 'White', description: 'Balanced 50-over contest blending powerplay aggression, middle-overs consolidation, and death-over execution.' },
  { format: 'T20I', title: 'T20 International', overs: '20 Overs / side', ballColor: 'White', description: 'High-tempo 3-hour sprint built around boundary percentages, matchups, and death-over yorkers.' },
  { format: 'T20', title: 'Franchise T20 Leagues', overs: '20 Overs / side', ballColor: 'White', description: 'Global franchise competitions including IPL, BBL, SA20, and WPL.' },
  { format: 'FC', title: 'First-Class Domestic', overs: '4 Days', ballColor: 'Red', description: 'Premier domestic red-ball competitions such as Ranji Trophy, Sheffield Shield, and County Championship.' },
  { format: 'U19', title: 'Youth & U19 Pathway', overs: '50 / 20 Overs', ballColor: 'White / Red', description: 'Next-generation international and national pathway cricket.' },
];

export const FormatExplorerPage: React.FC = () => {
  const [selectedFormat, setSelectedFormat] = useState<'ALL' | MatchFormat>('ALL');

  const matches =
    selectedFormat === 'ALL'
      ? MOCK_MATCHES
      : MOCK_MATCHES.filter((m) => m.format === selectedFormat);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-display-md-mobile sm:text-display-md">
          Cricket Format Explorer
        </h1>
        <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Compare rules, match lengths, and simulated fixtures across every official cricket format.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {FORMAT_DETAILS.map((item) => {
          const active = selectedFormat === item.format;
          return (
            <button
              key={item.format}
              type="button"
              onClick={() => setSelectedFormat(active ? 'ALL' : item.format)}
              className={`text-left p-5 rounded-xl border transition-all ${
                active
                  ? 'bg-light-soft-blue dark:bg-dark-soft-blue border-light-primary dark:border-dark-primary'
                  : 'bg-light-surface-card dark:bg-dark-surface-card border-light-outline dark:border-dark-outline hover:border-light-primary/50'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-mono-sm px-2.5 py-0.5 rounded bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary">
                  {item.format}
                </span>
                <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {item.overs}
                </span>
              </div>
              <h2 className="font-title text-title-md">{item.title}</h2>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                {item.description}
              </p>
              <p className="text-[11px] font-mono text-light-secondary mt-3">
                Ball: {item.ballColor}
              </p>
            </button>
          );
        })}
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-title text-headline-md">
            {selectedFormat === 'ALL' ? 'All Format Fixtures (Demo)' : `${selectedFormat} Fixtures (Demo)`}
          </h2>
          {selectedFormat !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedFormat('ALL')}
              className="text-label-sm text-light-primary dark:text-dark-primary hover:underline"
            >
              Show All Formats
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {matches.map((m) => (
            <MatchCard key={m.id} match={m} />
          ))}
        </div>
      </section>
    </div>
  );
};
