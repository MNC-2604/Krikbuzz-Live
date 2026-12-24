import React, { useState } from 'react';
import { MOCK_MATCHES } from '@/data/mockCricketData';
import { MatchCard } from '@/components/MatchCard';

export const ClubAcademyPage: React.FC = () => {
  const [tier, setTier] = useState<'ALL' | 'Club' | 'School' | 'Academy'>('ALL');
  const clubMatches = MOCK_MATCHES.filter(
    (m) =>
      (m.category === 'Club' || m.format === 'CLUB') &&
      (tier === 'ALL' || tier === 'Club'),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-display-md-mobile sm:text-display-md">
            Club, School &amp; Academy Cricket
          </h1>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Grassroots leagues, inter-school shields, and high-performance academies (Demo).
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {(['ALL', 'Club', 'School', 'Academy'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTier(t)}
              className={`px-3.5 py-1.5 rounded-full font-label text-label-sm ${
                tier === t
                  ? 'bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary'
                  : 'bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {clubMatches.length === 0 ? (
        <div className="p-6 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-body-sm text-light-on-surface-variant">
          No simulated {tier} fixtures in the current demo dataset.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {clubMatches.map((m) => (
            <MatchCard key={m.id} match={m} />
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {[
          {
            name: 'Shivaji Park Gymkhana Academy',
            city: 'Mumbai, India',
            focus: 'Red-Ball & White-Ball High Performance',
            badge: 'Certified Demo Hub',
          },
          {
            name: 'Melbourne Metropolitan Cricket Academy',
            city: 'Melbourne, Australia',
            focus: 'Biomechanics & Pace Bowling Lab',
            badge: 'Certified Demo Hub',
          },
        ].map((ac) => (
          <div
            key={ac.name}
            className="p-5 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline space-y-2"
          >
            <span className="font-label text-[11px] uppercase px-2 py-0.5 rounded-full bg-light-soft-blue dark:bg-dark-soft-blue text-light-on-soft-blue dark:text-dark-on-soft-blue">
              {ac.badge}
            </span>
            <h2 className="font-title text-title-md">{ac.name}</h2>
            <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {ac.city} • {ac.focus}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
