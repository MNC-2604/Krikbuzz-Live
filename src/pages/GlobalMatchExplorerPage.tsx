import React, { useMemo, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { MatchCard } from '@/components/MatchCard';
import { CricketCategory, MatchFormat, MatchStatus } from '@/types/cricket';

export const GlobalMatchExplorerPage: React.FC = () => {
  const { matches } = useApp();
  const [format, setFormat] = useState<'ALL' | MatchFormat>('ALL');
  const [category, setCategory] = useState<'ALL' | CricketCategory>('ALL');
  const [status, setStatus] = useState<'ALL' | MatchStatus>('ALL');
  const [gender, setGender] = useState<'ALL' | "Men's" | "Women's">('ALL');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((m) => {
      if (format !== 'ALL' && m.format !== format) return false;
      if (category !== 'ALL' && m.category !== category) return false;
      if (status !== 'ALL' && m.status !== status) return false;
      if (gender !== 'ALL' && m.gender !== gender) return false;
      if (
        q &&
        !m.series.toLowerCase().includes(q) &&
        !m.teamA.name.toLowerCase().includes(q) &&
        !m.teamB.name.toLowerCase().includes(q) &&
        !m.country.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [matches, format, category, status, gender, query]);

  const resetAll = () => {
    setFormat('ALL');
    setCategory('ALL');
    setStatus('ALL');
    setGender('ALL');
    setQuery('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-display-md-mobile sm:text-display-md">
            Global Match Explorer
          </h1>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Multi-dimensional filter engine across International, Domestic, Franchise, Youth, and Club tiers.
          </p>
        </div>
        <button
          type="button"
          onClick={resetAll}
          className="px-3.5 py-2 rounded border border-light-outline dark:border-dark-outline text-label-sm hover:bg-light-surface-elevated dark:hover:bg-dark-surface-elevated"
        >
          Reset Filters
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Team, series, or country..."
          className="rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-body-sm px-3 py-2 focus:border-light-primary focus:ring-0"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as 'ALL' | CricketCategory)}
          className="rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-body-sm px-3 py-2"
        >
          <option value="ALL">All Tiers</option>
          <option value="International">International</option>
          <option value="Domestic">Domestic</option>
          <option value="Franchise">Franchise</option>
          <option value="Women">Women</option>
          <option value="Youth">Youth &amp; U19</option>
          <option value="Club">Club &amp; Academy</option>
        </select>
        <select
          value={format}
          onChange={(e) => setFormat(e.target.value as 'ALL' | MatchFormat)}
          className="rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-body-sm px-3 py-2"
        >
          <option value="ALL">All Formats</option>
          <option value="T20I">T20I</option>
          <option value="ODI">ODI</option>
          <option value="TEST">Test</option>
          <option value="T20">Franchise T20</option>
          <option value="FC">First-Class</option>
          <option value="U19">U19</option>
          <option value="CLUB">Club</option>
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as 'ALL' | MatchStatus)}
          className="rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-body-sm px-3 py-2"
        >
          <option value="ALL">All Statuses</option>
          <option value="LIVE">Live Now</option>
          <option value="UPCOMING">Upcoming</option>
          <option value="RESULT">Completed</option>
        </select>
        <select
          value={gender}
          onChange={(e) => setGender(e.target.value as 'ALL' | "Men's" | "Women's")}
          className="rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-body-sm px-3 py-2"
        >
          <option value="ALL">Men&apos;s &amp; Women&apos;s</option>
          <option value="Men's">Men&apos;s Cricket</option>
          <option value="Women's">Women&apos;s Cricket</option>
        </select>
      </div>

      <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Showing {filtered.length} of {matches.length} fixtures
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filtered.map((m) => (
          <MatchCard key={m.id} match={m} />
        ))}
      </div>
    </div>
  );
};
