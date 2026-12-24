import React, { useState } from 'react';
import { MOCK_MATCHES } from '@/data/mockCricketData';
import { MatchCard } from '@/components/MatchCard';

export const YouthJuniorCricketPage: React.FC = () => {
  const [ageGroup, setAgeGroup] = useState<'ALL' | 'U19' | 'U16' | 'U14'>('ALL');
  const youthMatches = MOCK_MATCHES.filter(
    (m) =>
      (m.category === 'Youth' || m.format === 'U19') &&
      (ageGroup === 'ALL' || m.format === ageGroup),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-display-md-mobile sm:text-display-md">
            Youth &amp; Junior Cricket
          </h1>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            ICC U19 World Cup, Cooch Behar Trophy, and national age-group pathways (Demo).
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {(['ALL', 'U19', 'U16', 'U14'] as const).map((grp) => (
            <button
              key={grp}
              type="button"
              onClick={() => setAgeGroup(grp)}
              className={`px-3.5 py-1.5 rounded-full font-label text-label-sm ${
                ageGroup === grp
                  ? 'bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary'
                  : 'bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline'
              }`}
            >
              {grp}
            </button>
          ))}
        </div>
      </div>

      {youthMatches.length === 0 ? (
        <div className="p-6 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-body-sm text-light-on-surface-variant">
          No simulated {ageGroup} fixtures in the current demo dataset.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {youthMatches.map((m) => (
            <MatchCard key={m.id} match={m} />
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { title: 'ICC U19 Pathway', stat: '16 Teams', note: 'Simulated Youth ODI Championship' },
          { title: 'Cooch Behar Trophy', stat: '38 Associations', note: '4-Day U19 Multi-Day' },
          { title: 'Vijay Merchant U16', stat: '420+ Matches', note: 'National Talent Pipeline' },
        ].map((card) => (
          <div
            key={card.title}
            className="p-5 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline"
          >
            <p className="font-label text-label-sm text-light-primary dark:text-dark-primary uppercase">
              {card.title}
            </p>
            <p className="font-title text-headline-lg mt-1">{card.stat}</p>
            <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
              {card.note}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
