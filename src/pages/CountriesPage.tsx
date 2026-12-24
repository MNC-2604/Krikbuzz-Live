import React, { useEffect, useMemo, useState } from 'react';
import { MOCK_COUNTRIES } from '@/data/mockCricketData';
import { BackendCountryCacheDto, cricketApi } from '@/services/cricketApi';
import { useApp } from '@/context/AppContext';

export const CountriesPage: React.FC = () => {
  const [region, setRegion] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [cachedCountries, setCachedCountries] = useState<BackendCountryCacheDto[]>([]);
  const { favoriteTeams, toggleFavoriteTeam } = useApp();

  useEffect(() => {
    let active = true;
    cricketApi
      .getBackendCountries(false)
      .then((rows) => {
        if (active) setCachedCountries(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MOCK_COUNTRIES.filter((c) => {
      const rOk = region === 'ALL' || c.region === region;
      const qOk = !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q);
      return rOk && qOk;
    });
  }, [region, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-display-md-mobile sm:text-display-md">
            Country &amp; Team Centre
          </h1>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Full Members, Associate nations, recent form, and favourites ({cachedCountries.length > 0 ? `${cachedCountries.length} CricAPI countries cached + Demo ICC rankings` : 'Simulated Demo'}).
          </p>
        </div>

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search country..."
          className="w-full sm:w-64 rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-body-sm px-3 py-2 focus:border-light-primary focus:ring-0"
        />
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {['ALL', 'Asia', 'Europe', 'Oceania', 'Africa', 'Americas'].map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRegion(r)}
            className={`px-3.5 py-1.5 rounded-full font-label text-label-sm whitespace-nowrap ${
              region === r
                ? 'bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary'
                : 'bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline'
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {filtered.map((c) => {
          const isFav = favoriteTeams.includes(c.code);
          return (
            <div
              key={c.id}
              className="p-5 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] text-light-primary dark:text-dark-primary">
                    {c.code} • {c.region}
                  </span>
                  <h2 className="font-title text-title-md">{c.name}</h2>
                  <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {c.status}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleFavoriteTeam(c.code)}
                  aria-label={`Toggle favourite ${c.name}`}
                  className={`w-8 h-8 rounded flex items-center justify-center ${
                    isFav
                      ? 'bg-light-soft-orange dark:bg-dark-soft-orange text-light-secondary'
                      : 'text-light-on-surface-variant hover:bg-light-surface-elevated dark:hover:bg-dark-surface-elevated'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {isFav ? 'star' : 'star_outline'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center font-mono text-mono-sm bg-light-surface dark:bg-dark-surface p-2.5 rounded-lg">
                <div>
                  <p className="text-[10px] text-light-on-surface-variant">TEST</p>
                  <p className="font-semibold">{c.testRank ? `#${c.testRank}` : '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] text-light-on-surface-variant">ODI</p>
                  <p className="font-semibold">#{c.odiRank}</p>
                </div>
                <div>
                  <p className="text-[10px] text-light-on-surface-variant">T20I</p>
                  <p className="font-semibold text-light-primary dark:text-dark-primary">#{c.t20Rank}</p>
                </div>
              </div>

              <div className="flex items-center justify-between text-body-sm">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Form</span>
                <div className="flex items-center gap-1 font-mono text-[11px]">
                  {c.recentForm.map((f, idx) => (
                    <span
                      key={idx}
                      className={`w-5 h-5 rounded-full flex items-center justify-center ${
                        f === 'W'
                          ? 'bg-light-soft-success dark:bg-dark-soft-success text-light-on-soft-success dark:text-dark-on-soft-success'
                          : f === 'L'
                          ? 'bg-light-live-container dark:bg-dark-live-container text-light-on-live-container dark:text-dark-on-live-container'
                          : 'bg-light-surface-elevated dark:bg-dark-surface-elevated'
                      }`}
                    >
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
