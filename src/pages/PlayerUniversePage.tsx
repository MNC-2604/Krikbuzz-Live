import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MOCK_PLAYERS } from '@/data/mockCricketData';
import { BackendPlayerSummaryDto, cricketApi } from '@/services/cricketApi';
import { useApp } from '@/context/AppContext';

interface DirectoryPlayerCard {
  id: string;
  name: string;
  country: string;
  team: string;
  role: string;
  formats: string[];
  matches: number | null;
  runs: number | null;
  wickets: number | null;
  formRating: number | null;
  playerImg: string | null;
  isDemo: boolean;
}

export const PlayerUniversePage: React.FC = () => {
  const [role, setRole] = useState<string>('ALL');
  const [country, setCountry] = useState<string>('ALL');
  const [format, setFormat] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [backendPlayers, setBackendPlayers] = useState<BackendPlayerSummaryDto[]>([]);
  const [historicalTotals, setHistoricalTotals] = useState<{ players: number; matches: number } | null>(null);
  const [searchingProvider, setSearchingProvider] = useState(false);
  const { favoritePlayers, toggleFavoritePlayer, showToast } = useApp();

  useEffect(() => {
    let active = true;
    cricketApi
      .getBackendPlayers()
      .then((rows) => {
        if (active) setBackendPlayers(rows);
      })
      .catch(() => {});
    cricketApi
      .getHistoricalStats()
      .then((st) => {
        if (active) {
          setHistoricalTotals({
            players: st.totalUniquePlayers,
            matches: st.totalHistoricalMatches,
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleProviderSearch = async () => {
    const q = query.trim();
    if (!q) return;
    setSearchingProvider(true);
    try {
      const rows = await cricketApi.getBackendPlayers({ search: q, sync: true });
      setBackendPlayers((prev) => {
        const map = new Map(prev.map((p) => [p.id, p]));
        rows.forEach((r) => map.set(r.id, r));
        return Array.from(map.values());
      });
      if (rows.length === 0) {
        showToast(`No CricAPI players found for "${q}"`, 'info');
      } else {
        showToast(`Loaded ${rows.length} CricAPI player(s) (cached in Neon)`, 'success');
      }
    } catch {
      showToast('Backend offline — showing local demo players', 'warning');
    } finally {
      setSearchingProvider(false);
    }
  };

  const allPlayers: DirectoryPlayerCard[] = useMemo(() => {
    const realCards: DirectoryPlayerCard[] = backendPlayers.map((p) => ({
      id: p.id,
      name: p.name,
      country: p.country,
      team: p.currentTeam || p.country,
      role: p.role || 'Unspecified',
      formats: p.availableFormats,
      matches: p.totalMatches,
      runs: p.totalRuns,
      wickets: p.totalWickets,
      formRating: null,
      playerImg: p.playerImg,
      isDemo: false,
    }));

    const demoCards: DirectoryPlayerCard[] = MOCK_PLAYERS.map((p) => ({
      id: p.id,
      name: p.name,
      country: p.country,
      team: p.teams[0] || p.country,
      role: p.role,
      formats: p.formats,
      matches: p.stats.matches,
      runs: p.stats.runs,
      wickets: p.stats.wickets,
      formRating: p.formRating,
      playerImg: null,
      isDemo: true,
    }));

    return [...realCards, ...demoCards];
  }, [backendPlayers]);

  const countries = useMemo(() => {
    const set = new Set<string>(allPlayers.map((p) => p.country).filter(Boolean));
    return ['ALL', ...Array.from(set).sort()];
  }, [allPlayers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allPlayers.filter((p) => {
      const rOk = role === 'ALL' || p.role.toLowerCase().includes(role.toLowerCase());
      const cOk = country === 'ALL' || p.country === country;
      const fOk = format === 'ALL' || p.formats.includes(format);
      const qOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.country.toLowerCase().includes(q) ||
        p.team.toLowerCase().includes(q);
      return rOk && cOk && fOk && qOk;
    });
  }, [allPlayers, role, country, format, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-display-md-mobile sm:text-display-md">Player Universe</h1>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {historicalTotals
              ? `${historicalTotals.players.toLocaleString()} unique players across ${historicalTotals.matches.toLocaleString()} Cricsheet matches (ODC-By) + Demo sample profiles.`
              : 'Browse Neon-cached CricAPI players and clearly labelled demo sample profiles.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search player, country, or team..."
            aria-label="Search player directory"
            className="flex-1 sm:w-64 rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-body-sm px-3 py-2 focus:border-light-primary focus:ring-0"
          />
          <button
            type="button"
            onClick={() => void handleProviderSearch()}
            disabled={searchingProvider || !query.trim()}
            className="px-3.5 py-2 rounded bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary font-label text-label-sm disabled:opacity-50 whitespace-nowrap"
          >
            {searchingProvider ? 'Searching...' : 'Search CricAPI'}
          </button>
        </div>
      </div>

      {/* Filters Row: Role + Country + Format */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {['ALL', 'Batter', 'Bowler', 'All-Rounder', 'Wicketkeeper'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRole(r)}
              className={`px-3.5 py-1.5 rounded-full font-label text-label-sm whitespace-nowrap ${
                role === r
                  ? 'bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary'
                  : 'bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            aria-label="Filter players by country"
            className="rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-body-sm px-3 py-1.5"
          >
            {countries.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All Countries' : c}
              </option>
            ))}
          </select>

          <select
            value={format}
            onChange={(e) => setFormat(e.target.value)}
            aria-label="Filter players by format"
            className="rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-body-sm px-3 py-1.5"
          >
            {['ALL', 'TEST', 'ODI', 'T20I', 'IPL', 'DOMESTIC'].map((f) => (
              <option key={f} value={f}>
                {f === 'ALL' ? 'All Formats' : f}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-center space-y-2">
          <p className="font-title text-title-md">No players match your current filters</p>
          <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Try clearing a filter or clicking &ldquo;Search CricAPI&rdquo; to query the live player directory.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((p) => {
            const isFav = favoritePlayers.includes(p.id);
            return (
              <div
                key={p.id}
                className="p-5 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {p.playerImg ? (
                      <img
                        src={p.playerImg}
                        alt={p.name}
                        className="w-12 h-12 rounded-full object-cover shrink-0 border border-light-outline dark:border-dark-outline"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-light-primary dark:bg-dark-deep-blue text-white font-title text-title-md flex items-center justify-center shrink-0">
                        {p.name
                          .split(' ')
                          .map((n) => n[0])
                          .join('')
                          .slice(0, 2)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h2 className="font-title text-title-md truncate">{p.name}</h2>
                        <span
                          className={`font-label text-[10px] uppercase px-2 py-0.5 rounded-full ${
                            p.isDemo
                              ? 'bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange'
                              : 'bg-light-soft-success dark:bg-dark-soft-success text-light-on-soft-success dark:text-dark-on-soft-success'
                          }`}
                        >
                          {p.isDemo ? 'DEMO SAMPLE' : 'CRICAPI'}
                        </span>
                      </div>
                      <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {p.country} • {p.role}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFavoritePlayer(p.id)}
                    aria-label={`Favourite ${p.name}`}
                    className={`w-8 h-8 rounded flex items-center justify-center shrink-0 ${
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

                <div className="grid grid-cols-3 gap-2 text-center bg-light-surface dark:bg-dark-surface p-3 rounded-lg font-mono tabular-nums">
                  <div>
                    <p className="text-[10px] text-light-on-surface-variant uppercase">Matches</p>
                    <p className="text-title-md font-semibold">{p.matches ?? '—'}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-light-on-surface-variant uppercase">
                      {p.role.toLowerCase().includes('bowl') ? 'Wickets' : 'Runs'}
                    </p>
                    <p className="text-title-md font-semibold">
                      {p.role.toLowerCase().includes('bowl') ? (p.wickets ?? '—') : (p.runs ?? '—')}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-light-on-surface-variant uppercase">
                      {p.isDemo ? 'Demo Form' : 'Formats'}
                    </p>
                    <p className="text-title-md font-semibold text-light-secondary">
                      {p.isDemo ? `${p.formRating}/100` : p.formats.length || '—'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-light-outline dark:border-dark-outline">
                  <Link
                    to={`/player-profile?id=${encodeURIComponent(p.id)}`}
                    className="text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                  >
                    View Profile →
                  </Link>
                  <Link
                    to={`/player-comparison?p1=${encodeURIComponent(p.id)}`}
                    className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary"
                  >
                    Compare
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
