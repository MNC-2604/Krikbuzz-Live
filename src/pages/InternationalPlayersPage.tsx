import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cricketApi } from '@/services/cricketApi';

interface InternationalPlayerItem {
  id: string;
  name: string;
  fullName: string | null;
  country: string;
  gender: string | null;
  activeStatus: string | null;
  role: string | null;
  battingStyle: string | null;
  bowlingStyle: string | null;
  playerImg: string | null;
  dataState: string;
  biographySource: string | null;
  availableFormats: string[];
  totalMatches: number;
  totalRuns: number;
  totalWickets: number;
  lastIntlMatchDate: string | null;
}

const FEATURED_NATIONS = [
  'ALL',
  'India',
  'Australia',
  'England',
  'Pakistan',
  'New Zealand',
  'South Africa',
  'Sri Lanka',
  'Bangladesh',
  'Afghanistan',
  'West Indies',
  'Ireland',
  'Zimbabwe',
];

const CLASSIFICATION_TOOLTIP =
  'Based on the last recorded Cricsheet international appearance date (2024+ = Recently Active, pre-2024 = Historical, none = Exhibition-only). This does not confirm official retirement.';

export const InternationalPlayersPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [country, setCountry] = useState('ALL');
  const [format, setFormat] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [gender, setGender] = useState('ALL');
  const [role, setRole] = useState('ALL');
  const [page, setPage] = useState(0);

  const [items, setItems] = useState<InternationalPlayerItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [countries, setCountries] = useState<Array<{ country: string; playerCount: number }>>([]);
  const [coverage, setCoverage] = useState<{
    totalInternationalPlayers: number;
    totalCountries: number;
    menCount: number;
    womenCount: number;
    recentlyActiveCount: number;
    historicalCount: number;
    exhibitionOnlyCount: number;
    testCount: number;
    odiCount: number;
    t20iCount: number;
    bioVerifiedCount: number;
    withPhotosCount: number;
    withStatsCount: number;
  } | null>(null);
  const [showCoverage, setShowCoverage] = useState(true);
  const [attribution, setAttribution] = useState(
    'Match & career statistics sourced from Cricsheet (ODC-By); biographies from Wikidata (CC0); player portraits from Wikimedia Commons.',
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(0);
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    cricketApi
      .getInternationalPlayers({
        search: debouncedSearch || undefined,
        country,
        format,
        status,
        gender,
        role,
        page,
        size: 24,
      })
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setTotalCount(res.totalCount);
        setTotalPages(res.totalPages);
        if (res.countries.length > 0) setCountries(res.countries);
        if (res.coverage) setCoverage(res.coverage);
        if (res.sourceAttribution) setAttribution(res.sourceAttribution);
      })
      .catch(() => {
        if (!active) return;
        setError('Unable to load international players from the Neon backend right now.');
        setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [debouncedSearch, country, format, status, gender, role, page]);

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setCountry('ALL');
    setFormat('ALL');
    setStatus('ALL');
    setGender('ALL');
    setRole('ALL');
    setPage(0);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-headline text-display-md-mobile sm:text-display-md">
              International Players
            </h1>
            <span className="font-label text-[11px] uppercase px-2.5 py-0.5 rounded-full bg-light-soft-blue dark:bg-dark-soft-blue text-light-on-soft-blue dark:text-dark-on-soft-blue">
              Global Database • {totalCount.toLocaleString()} Indexed
            </span>
          </div>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
            Discover current, retired, and historical men&apos;s and women&apos;s international cricketers across nations.
          </p>
        </div>

        <Link
          to="/player-universe"
          className="px-3.5 py-2 rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline font-label text-label-sm hover:border-light-primary transition-colors"
        >
          View Full Player Universe →
        </Link>
      </div>

      {/* Country Quick Chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {FEATURED_NATIONS.map((nation) => {
          const active = country === nation;
          return (
            <button
              key={nation}
              type="button"
              onClick={() => {
                setCountry(nation);
                setPage(0);
              }}
              className={`px-3 py-1.5 rounded-full font-label text-label-sm whitespace-nowrap transition-colors ${
                active
                  ? 'bg-light-primary text-white'
                  : 'bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-light-primary'
              }`}
            >
              {nation === 'ALL' ? 'All Nations' : nation}
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 p-4 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search international player..."
          aria-label="Search international player"
          className="lg:col-span-2 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-body-sm px-3 py-2"
        />

        <select
          value={country}
          onChange={(e) => {
            setCountry(e.target.value);
            setPage(0);
          }}
          aria-label="Filter by country"
          className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-body-sm px-3 py-2"
        >
          <option value="ALL">All Countries</option>
          {countries.map((c) => (
            <option key={c.country} value={c.country}>
              {c.country} ({c.playerCount})
            </option>
          ))}
        </select>

        <select
          value={format}
          onChange={(e) => {
            setFormat(e.target.value);
            setPage(0);
          }}
          aria-label="Filter by format"
          className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-body-sm px-3 py-2"
        >
          <option value="ALL">All Formats</option>
          <option value="TEST">Test</option>
          <option value="ODI">ODI</option>
          <option value="T20I">T20I</option>
        </select>

        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(0);
          }}
          title={CLASSIFICATION_TOOLTIP}
          aria-label="Filter by appearance classification"
          className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-body-sm px-3 py-2"
        >
          <option value="ALL">All Classifications</option>
          <option value="RECENTLY_ACTIVE">Recently Active (2024+)</option>
          <option value="HISTORICAL">Historical (Pre-2024)</option>
          <option value="EXHIBITION_ONLY">Exhibition-only</option>
        </select>

        <div className="flex gap-2">
          <select
            value={gender}
            onChange={(e) => {
              setGender(e.target.value);
              setPage(0);
            }}
            aria-label="Filter by men's or women's cricket"
            className="flex-1 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-body-sm px-2.5 py-2"
          >
            <option value="ALL">Men &amp; Women</option>
            <option value="Men">Men&apos;s</option>
            <option value="Women">Women&apos;s</option>
          </select>
          <select
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(0);
            }}
            aria-label="Filter by playing role"
            className="flex-1 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-body-sm px-2.5 py-2"
          >
            <option value="ALL">All Roles</option>
            <option value="Bat">Batter</option>
            <option value="Bowl">Bowler</option>
            <option value="All">All-Rounder</option>
            <option value="WK">Wicketkeeper</option>
          </select>
        </div>
      </div>

      {/* Coverage & Attribution Notice */}
      <div className="px-4 py-2.5 rounded-lg bg-light-soft-orange/60 dark:bg-dark-soft-orange/30 border border-light-secondary/30 flex flex-wrap items-center justify-between gap-2 text-body-sm">
        <span className="text-light-on-surface dark:text-dark-on-surface">{attribution}</span>
        <button
          type="button"
          onClick={() => setShowCoverage((v) => !v)}
          className="font-label text-[11px] uppercase text-light-primary dark:text-dark-primary underline shrink-0"
        >
          {showCoverage ? 'Hide Coverage Dashboard' : 'Show Coverage Dashboard'}
        </button>
      </div>

      {/* Global Coverage Dashboard (Country-wise, Gender-wise, Format-wise) */}
      {showCoverage && coverage && (
        <section
          aria-label="Global International Coverage Dashboard"
          className="p-4 sm:p-5 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-title text-title-md">Global Coverage Dashboard</h2>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center gap-1.5 flex-wrap">
                <span>
                  {coverage.totalInternationalPlayers.toLocaleString()} international players across {coverage.totalCountries} teams
                </span>
                <span
                  title={CLASSIFICATION_TOOLTIP}
                  aria-label={CLASSIFICATION_TOOLTIP}
                  className="inline-flex items-center gap-1 text-[11px] font-label text-light-primary dark:text-dark-primary cursor-help"
                >
                  <span className="material-symbols-outlined text-[15px]">info</span>
                  <span>Appearance-based (does not confirm retirement)</span>
                </span>
              </p>
            </div>
            <span className="font-label text-[11px] uppercase px-2.5 py-1 rounded-full bg-light-soft-blue dark:bg-dark-soft-blue text-light-on-soft-blue dark:text-dark-on-soft-blue">
              Stats: {coverage.withStatsCount.toLocaleString()} • Bios/Photos: {coverage.bioVerifiedCount.toLocaleString()}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Gender-wise Coverage */}
            <div className="p-3.5 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline space-y-2">
              <p className="font-label text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Gender Coverage
              </p>
              <div className="flex items-center justify-between font-mono text-body-sm">
                <span>Men&apos;s: <strong>{coverage.menCount.toLocaleString()}</strong></span>
                <span>Women&apos;s: <strong>{coverage.womenCount.toLocaleString()}</strong></span>
              </div>
              <div className="h-2 rounded-full bg-light-surface-elevated dark:bg-dark-surface-elevated overflow-hidden flex">
                <div
                  className="bg-light-primary h-full"
                  style={{
                    width: `${coverage.totalInternationalPlayers ? Math.round((coverage.menCount / coverage.totalInternationalPlayers) * 100) : 0}%`,
                  }}
                />
                <div className="bg-light-secondary h-full flex-1" />
              </div>
              <div
                title={CLASSIFICATION_TOOLTIP}
                className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                <span>Recently Active (2024+): {coverage.recentlyActiveCount.toLocaleString()}</span>
                <span>Historical (&lt;2024): {coverage.historicalCount.toLocaleString()}</span>
                {coverage.exhibitionOnlyCount > 0 && (
                  <span>Exhibition-only: {coverage.exhibitionOnlyCount.toLocaleString()}</span>
                )}
              </div>
            </div>

            {/* Format-wise Coverage */}
            <div className="p-3.5 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline space-y-2">
              <p className="font-label text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Format Coverage
              </p>
              <div className="grid grid-cols-3 gap-2 text-center font-mono">
                <div className="p-2 rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline">
                  <p className="text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">TEST</p>
                  <p className="text-body-md font-bold text-light-primary dark:text-dark-primary">
                    {coverage.testCount.toLocaleString()}
                  </p>
                </div>
                <div className="p-2 rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline">
                  <p className="text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">ODI</p>
                  <p className="text-body-md font-bold text-light-primary dark:text-dark-primary">
                    {coverage.odiCount.toLocaleString()}
                  </p>
                </div>
                <div className="p-2 rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline">
                  <p className="text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">T20I</p>
                  <p className="text-body-md font-bold text-light-secondary">
                    {coverage.t20iCount.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>

            {/* Top Country Coverage */}
            <div className="p-3.5 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline space-y-2">
              <p className="font-label text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Top Nations ({countries.length} total)
              </p>
              <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                {countries.slice(0, 12).map((c) => (
                  <button
                    key={c.country}
                    type="button"
                    onClick={() => {
                      setCountry(c.country);
                      setPage(0);
                    }}
                    className="px-2 py-0.5 rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-[11px] font-mono hover:border-light-primary"
                  >
                    {c.country}: {c.playerCount}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="p-5 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-live/40 text-center space-y-2"
        >
          <p className="font-title text-body-md text-light-live">{error}</p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 rounded-lg bg-light-primary text-white font-label text-label-sm"
          >
            Retry / Reset Filters
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="h-44 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline animate-pulse p-4"
            />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && items.length === 0 && (
        <div className="p-8 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-center space-y-3">
          <p className="font-title text-headline-md">No matching international players found</p>
          <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Try clearing a format, status, or role filter, or search by surname (e.g. Smith, Root, Babar, Kohli).
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 rounded-lg bg-light-secondary text-white font-label text-label-sm"
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* Player Cards Grid */}
      {!loading && !error && items.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {items.map((p) => {
            const displayName = p.fullName || p.name;
            const coverageLabel =
              p.availableFormats.length > 0 && p.playerImg
                ? 'Verified'
                : p.availableFormats.length > 0 || p.playerImg
                  ? 'Partial'
                  : 'Bio Only';

            return (
              <Link
                key={p.id}
                to={`/player-profile?id=${encodeURIComponent(p.id)}`}
                className="group rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-4 hover:border-light-primary transition-all flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  {p.playerImg ? (
                    <img
                      src={p.playerImg}
                      alt={displayName}
                      loading="lazy"
                      className="w-12 h-12 rounded-xl object-cover shrink-0 border border-light-outline dark:border-dark-outline"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-light-primary to-light-secondary text-white font-title text-body-md flex items-center justify-center shrink-0">
                      {displayName
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-label uppercase text-light-primary dark:text-dark-primary truncate">
                        {p.country}
                      </span>
                      <span
                        title={CLASSIFICATION_TOOLTIP}
                        className={`text-[10px] font-label uppercase px-2 py-0.5 rounded-full shrink-0 ${
                          p.activeStatus === 'RECENTLY_ACTIVE'
                            ? 'bg-light-soft-blue dark:bg-dark-soft-blue text-light-on-soft-blue dark:text-dark-on-soft-blue'
                            : 'bg-light-surface-elevated dark:bg-dark-surface-elevated text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        {p.activeStatus === 'RECENTLY_ACTIVE'
                          ? 'Recently Active'
                          : p.activeStatus === 'HISTORICAL'
                            ? 'Historical'
                            : p.activeStatus === 'EXHIBITION_ONLY'
                              ? 'Exhibition-only'
                              : coverageLabel}
                      </span>
                    </div>

                    <h2 className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-dark-primary truncate mt-0.5">
                      {displayName}
                    </h2>
                    <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {p.role || 'Data unavailable'}
                      {p.gender ? ` • ${p.gender}'s` : ''}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-light-outline dark:border-dark-outline">
                  <div className="flex flex-wrap gap-1">
                    {p.availableFormats.length > 0 ? (
                      p.availableFormats.slice(0, 4).map((fmt) => (
                        <span
                          key={fmt}
                          className="px-2 py-0.5 rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-[10px] font-mono"
                        >
                          {fmt}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Format stats unavailable
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center font-mono text-body-sm bg-light-surface dark:bg-dark-surface rounded-lg py-1.5 px-2">
                    <div>
                      <p className="text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">MAT</p>
                      <p className="font-semibold">{p.totalMatches}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">RUNS</p>
                      <p className="font-semibold">{p.totalRuns.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">WKTS</p>
                      <p className="font-semibold">{p.totalWickets}</p>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {!loading && totalPages > 1 && (
        <div className="flex items-center justify-between gap-3 pt-2">
          <button
            type="button"
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="px-4 py-2 rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline font-label text-label-sm disabled:opacity-40"
          >
            ← Previous
          </button>
          <span className="font-mono text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Page {page + 1} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-4 py-2 rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline font-label text-label-sm disabled:opacity-40"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
};
