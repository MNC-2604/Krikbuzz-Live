import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MOCK_TOURNAMENTS } from '@/data/mockCricketData';
import { useApp } from '@/context/AppContext';
import { MatchCard } from '@/components/MatchCard';
import { CricketCategory } from '@/types/cricket';

const CATEGORIES: Array<{
  label: string;
  value: 'ALL' | CricketCategory;
  icon: string;
  to?: string;
}> = [
  { label: 'All Cricket', value: 'ALL', icon: 'home' },
  { label: 'International', value: 'International', icon: 'public', to: '/international' },
  { label: 'Domestic', value: 'Domestic', icon: 'stadium', to: '/domestic' },
  { label: 'Franchise T20', value: 'Franchise', icon: 'emoji_events', to: '/tournaments' },
  { label: "Women's", value: 'Women', icon: 'diversity_3', to: '/mens-womens' },
  { label: 'Youth & U19', value: 'Youth', icon: 'school', to: '/youth-junior' },
  { label: 'Club & Academy', value: 'Club', icon: 'sports_cricket', to: '/club-academy' },
];

function getBalancedGridClass(count: number): string {
  if (count === 1) return 'grid grid-cols-1 gap-4';
  if (count === 2 || count === 4) return 'grid grid-cols-1 md:grid-cols-2 gap-4';
  return 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4';
}

export const GlobalCricketHomePage: React.FC = () => {
  const { matches } = useApp();
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | CricketCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return matches.filter((m) => {
      const catOk = selectedCategory === 'ALL' || m.category === selectedCategory;
      const qOk =
        !q ||
        m.series.toLowerCase().includes(q) ||
        m.teamA.name.toLowerCase().includes(q) ||
        m.teamB.name.toLowerCase().includes(q) ||
        m.venue.toLowerCase().includes(q) ||
        m.country.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [matches, selectedCategory, searchQuery]);

  const liveMatches = filteredMatches.filter((m) => m.status === 'LIVE');
  const upcomingOrResult = filteredMatches.filter((m) => m.status !== 'LIVE');

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: matches.length };
    for (const m of matches) {
      counts[m.category] = (counts[m.category] || 0) + 1;
    }
    return counts;
  }, [matches]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Ecosystem Sidebar (3 cols on Desktop, sticky for visual balance) */}
      <aside aria-label="World cricket navigation" className="lg:col-span-3 lg:sticky lg:top-[84px] space-y-4">
        <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Cricket Ecosystem
            </h2>
            <span className="font-mono text-[11px] text-light-primary dark:text-dark-primary">
              28 Hubs
            </span>
          </div>

          <div className="relative">
            <span className="material-symbols-outlined text-[18px] absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant">
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter global matches..."
              aria-label="Filter global matches"
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-body-sm focus:border-light-primary dark:focus:border-dark-primary focus:ring-0"
            />
          </div>

          <div className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.value;
              const count = categoryCounts[cat.value] ?? 0;
              return (
                <div key={cat.value} className="flex items-center gap-1 shrink-0 lg:shrink">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory(cat.value)}
                    className={`flex-1 px-3 py-2 rounded text-left font-label text-label-sm whitespace-nowrap transition-colors flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-light-soft-blue dark:bg-dark-soft-blue text-light-on-soft-blue dark:text-dark-on-soft-blue'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-elevated dark:hover:bg-dark-surface-elevated'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                        {cat.icon}
                      </span>
                      <span>{cat.label}</span>
                    </span>
                    <span className="font-mono text-[11px] opacity-75 tabular-nums">{count}</span>
                  </button>
                  {cat.to && (
                    <Link
                      to={cat.to}
                      title={`Open ${cat.label} Hub`}
                      aria-label={`Open ${cat.label} Hub`}
                      className="hidden lg:inline-flex items-center justify-center w-7 h-8 rounded text-light-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary hover:bg-light-surface-elevated dark:hover:bg-dark-surface-elevated"
                    >
                      <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Intelligence & Live Quick Explorers (visible on tablet & desktop) */}
        <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-lg p-4 space-y-2.5">
          <h3 className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Intelligence &amp; Live
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5 text-body-sm">
            <Link
              to="/my-cricket"
              className="px-2.5 py-2 rounded hover:bg-light-surface dark:hover:bg-dark-surface flex items-center justify-between gap-2 transition-colors"
            >
              <span className="font-medium text-light-primary dark:text-dark-primary">
                My Cricket &amp; Reminders
              </span>
              <span className="material-symbols-outlined text-[16px] text-light-primary dark:text-dark-primary">
                star
              </span>
            </Link>
            <Link
              to="/news"
              className="px-2.5 py-2 rounded hover:bg-light-surface dark:hover:bg-dark-surface flex items-center justify-between gap-2 transition-colors"
            >
              <span className="font-medium text-light-on-soft-orange dark:text-dark-on-soft-orange">
                News &amp; Highlights
              </span>
              <span className="material-symbols-outlined text-[16px] text-light-secondary">
                newspaper
              </span>
            </Link>
            <Link
              to="/formats"
              className="px-2.5 py-2 rounded hover:bg-light-surface dark:hover:bg-dark-surface flex items-center justify-between gap-2 transition-colors"
            >
              <span>Format Explorer</span>
              <span className="font-mono text-[11px] text-light-primary dark:text-dark-primary">
                Test / ODI / T20
              </span>
            </Link>
            <Link
              to="/countries"
              className="px-2.5 py-2 rounded hover:bg-light-surface dark:hover:bg-dark-surface flex items-center justify-between gap-2 transition-colors"
            >
              <span>Country &amp; Team Centre</span>
              <span className="font-mono text-[11px] text-light-secondary">Rankings</span>
            </Link>
            <Link
              to="/records"
              className="px-2.5 py-2 rounded hover:bg-light-surface dark:hover:bg-dark-surface flex items-center justify-between gap-2 transition-colors"
            >
              <span>Cricket Records</span>
              <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                All-Time
              </span>
            </Link>
          </div>
        </div>
      </aside>

      {/* Main Content (9 cols) */}
      <div className="lg:col-span-9 space-y-6 min-w-0">
        {/* Hero Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-headline text-display-md-mobile sm:text-display-md">
                Global Cricket Home
              </h1>
              <span className="font-label text-label-sm px-2.5 py-1 rounded-full bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange">
                Sample / Demo Global Feed
              </span>
            </div>
            <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
              Discover cricket across every continent, age group, gender, format, and competition tier.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/match-explorer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline dark:border-dark-outline bg-light-surface-card dark:bg-dark-surface-card font-label text-label-lg hover:border-light-primary transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">explore</span>
              <span>Match Explorer</span>
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary font-label text-label-lg hover:opacity-95 transition-opacity"
            >
              <span>Broadcast Dashboard</span>
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </Link>
          </div>
        </div>

        {/* Live Now Worldwide */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-light-live dark:bg-dark-live animate-pulse" />
              <h2 className="font-title text-headline-md">
                Live Now Worldwide ({liveMatches.length})
              </h2>
            </div>
            <Link
              to="/match-explorer"
              className="font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
            >
              Explore All Matches →
            </Link>
          </div>

          {liveMatches.length === 0 ? (
            <div className="p-6 rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-center text-body-md text-light-on-surface-variant">
              No live simulated matches match your current filter.
            </div>
          ) : (
            <div className={getBalancedGridClass(liveMatches.length)}>
              {liveMatches.map((match) => (
                <MatchCard key={match.id} match={match} />
              ))}
            </div>
          )}
        </section>

        {/* Upcoming & Recent Fixtures */}
        {upcomingOrResult.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title text-headline-md">
                Upcoming &amp; Completed Fixtures ({upcomingOrResult.length})
              </h2>
              <Link
                to="/live-matches"
                className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
              >
                Full Schedule →
              </Link>
            </div>
            <div className={getBalancedGridClass(upcomingOrResult.length)}>
              {upcomingOrResult.map((match) => (
                <MatchCard key={match.id} match={match} />
              ))}
            </div>
          </section>
        )}

        {/* Trending Tournaments & Player/AI Intelligence */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-title text-title-md">Trending Tournaments</h3>
              <Link to="/tournaments" className="text-label-sm text-light-primary dark:text-dark-primary hover:underline">
                View All →
              </Link>
            </div>
            <div className="space-y-2 text-body-sm">
              {MOCK_TOURNAMENTS.map((t) => (
                <Link
                  key={t.id}
                  to="/tournaments"
                  className="p-2.5 rounded bg-light-surface dark:bg-dark-surface hover:bg-light-soft-blue/60 dark:hover:bg-dark-soft-blue/60 flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="font-medium truncate">{t.name}</span>
                  <span className="font-mono text-light-primary dark:text-dark-primary shrink-0">
                    {t.format}
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-title text-title-md">Player &amp; AI Intelligence</h3>
              <Link to="/player-universe" className="text-label-sm text-light-primary dark:text-dark-primary hover:underline">
                Universe →
              </Link>
            </div>
            <div className="space-y-2 text-body-sm">
              <Link
                to="/player-profile"
                className="p-2.5 rounded bg-light-surface dark:bg-dark-surface hover:bg-light-soft-orange/50 dark:hover:bg-dark-soft-orange/40 flex items-center justify-between gap-2 transition-colors"
              >
                <span className="truncate">Featured Profile: Dheeraj Varma</span>
                <span className="font-mono text-light-secondary shrink-0">SR 148.4</span>
              </Link>
              <Link
                to="/player-comparison"
                className="p-2.5 rounded bg-light-surface dark:bg-dark-surface hover:bg-light-soft-blue/60 dark:hover:bg-dark-soft-blue/60 flex items-center justify-between gap-2 transition-colors"
              >
                <span className="truncate">Head-to-Head &amp; Player Comparison</span>
                <span className="font-mono text-light-primary dark:text-dark-primary shrink-0">Compare →</span>
              </Link>
              <Link
                to="/ai-player-intelligence"
                className="p-2.5 rounded bg-light-surface dark:bg-dark-surface hover:bg-light-soft-blue/60 dark:hover:bg-dark-soft-blue/60 flex items-center justify-between gap-2 transition-colors"
              >
                <span className="truncate">AI Player Intelligence Lab</span>
                <span className="font-mono text-light-on-soft-success dark:text-dark-on-soft-success shrink-0">
                  Simulated
                </span>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
