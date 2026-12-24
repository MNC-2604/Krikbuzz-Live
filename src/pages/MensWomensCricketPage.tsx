import React, { useState } from 'react';
import { MOCK_MATCHES, MOCK_PLAYERS } from '@/data/mockCricketData';
import { MatchCard } from '@/components/MatchCard';
import { Link } from 'react-router-dom';

export const MensWomensCricketPage: React.FC = () => {
  const [division, setDivision] = useState<'ALL' | "Men's" | "Women's">('ALL');

  const matches = MOCK_MATCHES.filter((m) => division === 'ALL' || m.gender === division);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-display-md-mobile sm:text-display-md">
            Men&apos;s &amp; Women&apos;s Cricket
          </h1>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Unified coverage of Men&apos;s and Women&apos;s international &amp; franchise competitions.
          </p>
        </div>

        <div className="inline-flex rounded-lg p-1 bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline">
          {(['ALL', "Men's", "Women's"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDivision(d)}
              className={`px-3.5 py-1.5 rounded-md font-label text-label-sm transition-colors ${
                division === d
                  ? 'bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              {d === 'ALL' ? 'Combined' : d}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {matches.map((m) => (
          <MatchCard key={m.id} match={m} />
        ))}
      </div>

      <section className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-3">
        <h2 className="font-title text-headline-md">Spotlight Performers (Demo)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {MOCK_PLAYERS.slice(0, 6).map((p) => (
            <Link
              key={p.id}
              to={`/player-profile?id=${p.id}`}
              className="p-3.5 rounded-lg bg-light-surface dark:bg-dark-surface hover:border-light-primary border border-transparent transition-colors flex items-center justify-between"
            >
              <div>
                <p className="font-title text-title-md">{p.name}</p>
                <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {p.countryCode} • {p.role}
                </p>
              </div>
              <span className="font-mono text-mono-sm text-light-secondary">Form {p.formRating}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};
