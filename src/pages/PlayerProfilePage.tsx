import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MOCK_PLAYERS } from '@/data/mockCricketData';
import {
  BackendPlayerProfileDetailDto,
  BackendPlayerSummaryDto,
  cricketApi,
} from '@/services/cricketApi';
import { useApp } from '@/context/AppContext';

type ProfileTab = 'overview' | 'batting' | 'bowling' | 'records' | 'matches' | 'career';
const FORMAT_ORDER = ['TEST', 'ODI', 'T20I', 'IPL', 'DOMESTIC'] as const;

export const PlayerProfilePage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const id = params.get('id') || MOCK_PLAYERS[0].id;
  const tabParam = params.get('tab') as ProfileTab | null;
  const validTabs: ProfileTab[] = ['overview', 'batting', 'bowling', 'records', 'matches', 'career'];
  const [activeTab, setActiveTab] = useState<ProfileTab>(
    tabParam && validTabs.includes(tabParam) ? tabParam : 'overview',
  );

  useEffect(() => {
    if (tabParam && validTabs.includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);
  const [realPlayers, setRealPlayers] = useState<BackendPlayerSummaryDto[]>([]);
  const [realProfile, setRealProfile] = useState<BackendPlayerProfileDetailDto | null>(null);
  const [loadingReal, setLoadingReal] = useState(false);

  const { favoritePlayers, toggleFavoritePlayer } = useApp();
  const demoPlayer = MOCK_PLAYERS.find((p) => p.id === id);
  const isRealId = id.startsWith('cricapi-') || id.startsWith('cs-');
  const isDemo = Boolean(demoPlayer) || !isRealId;

  useEffect(() => {
    let active = true;
    cricketApi
      .getBackendPlayers()
      .then((rows) => {
        if (active) setRealPlayers(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isRealId) {
      setRealProfile(null);
      return;
    }
    let active = true;
    setLoadingReal(true);
    cricketApi
      .getBackendPlayerProfile(id, id.startsWith('cricapi-'))
      .then((prof) => {
        if (active) setRealProfile(prof);
      })
      .catch(() => {
        if (active) setRealProfile(null);
      })
      .finally(() => {
        if (active) setLoadingReal(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const activePlayer = demoPlayer || MOCK_PLAYERS[0];
  const displayName = realProfile?.fullName || realProfile?.name || activePlayer.name;
  const displayCountry = realProfile?.nationality || realProfile?.country || activePlayer.country;
  const displayRole = realProfile?.role || (realProfile ? 'Data unavailable' : activePlayer.role);
  const displayBatStyle =
    realProfile?.battingStyle || (realProfile ? 'Data unavailable' : activePlayer.battingStyle);
  const displayBowlStyle =
    realProfile?.bowlingStyle || (realProfile ? 'Data unavailable' : activePlayer.bowlingStyle);
  const currentId = realProfile?.id || activePlayer.id;
  const isFav = favoritePlayers.includes(currentId);

  const battingByFormat = useMemo(() => {
    if (!realProfile) return [];
    return FORMAT_ORDER.map((fmt) => ({
      format: fmt,
      row: realProfile.formatStats.find((s) => s.format === fmt && s.statGroup === 'BATTING') || null,
    }));
  }, [realProfile]);

  const bowlingByFormat = useMemo(() => {
    if (!realProfile) return [];
    return FORMAT_ORDER.map((fmt) => ({
      format: fmt,
      row: realProfile.formatStats.find((s) => s.format === fmt && s.statGroup === 'BOWLING') || null,
    }));
  }, [realProfile]);

  return (
    <div className="space-y-6">
      {/* Top Bar: Switch Player + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          value={currentId}
          onChange={(e) => setParams({ id: e.target.value })}
          aria-label="Switch player profile"
          className="rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-body-sm px-3 py-2"
        >
          {realPlayers.length > 0 && (
            <optgroup label="CricAPI Verified Players (Neon Cache)">
              {realPlayers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.country})
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label="Demo Sample Players (Simulated)">
            {MOCK_PLAYERS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.country}) — Demo
              </option>
            ))}
          </optgroup>
        </select>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toggleFavoritePlayer(currentId)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded font-label text-label-sm border ${
              isFav
                ? 'bg-light-soft-orange dark:bg-dark-soft-orange border-light-secondary text-light-on-soft-orange dark:text-dark-on-soft-orange'
                : 'bg-light-surface-card dark:bg-dark-surface-card border-light-outline dark:border-dark-outline'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">{isFav ? 'star' : 'star_outline'}</span>
            <span>{isFav ? 'Saved in My Cricket' : 'Follow Player'}</span>
          </button>
          <Link
            to={`/player-comparison?p1=${encodeURIComponent(currentId)}`}
            className="px-3.5 py-2 rounded bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary font-label text-label-sm"
          >
            Compare →
          </Link>
        </div>
      </div>

      {/* Hero Profile Card */}
      <section className="rounded-xl bg-light-deep-blue text-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          {realProfile?.playerImg ? (
            <img
              src={realProfile.playerImg}
              alt={displayName}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover shrink-0 border-2 border-white/25"
            />
          ) : (
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-light-secondary text-white font-title text-headline-lg flex items-center justify-center shrink-0">
              {displayName
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)}
            </div>
          )}
          <div>
            <span className="font-label text-[11px] uppercase px-2.5 py-0.5 rounded-full bg-white/15">
              {displayCountry} • {displayRole} •{' '}
              {realProfile ? `${realProfile.dataSource} (${realProfile.dataState})` : 'DEMO SAMPLE (NOT A REAL CRICKETER)'}
            </span>
            <h1 className="font-headline text-display-md-mobile sm:text-display-md mt-1">
              {loadingReal ? 'Loading profile...' : displayName}
            </h1>
            <p className="text-body-sm text-white/75 mt-0.5">
              {displayBatStyle} • {displayBowlStyle}
              {realProfile?.dateOfBirth ? ` • Born ${realProfile.dateOfBirth}` : !realProfile ? ` • Age ${activePlayer.age}` : ''}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 font-mono tabular-nums text-center bg-white/10 rounded-xl p-4">
          <div>
            <p className="text-[11px] text-white/70">FORMATS</p>
            <p className="text-headline-md font-bold">
              {realProfile
                ? new Set(realProfile.formatStats.map((s) => s.format)).size || '0'
                : activePlayer.formats.length}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-white/70">SYNCED MATCHES</p>
            <p className="text-headline-md font-bold">
              {realProfile ? realProfile.matchHistory.length : activePlayer.stats.matches}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-white/70">{realProfile ? 'SOURCE' : 'DEMO FORM'}</p>
            <p className="text-headline-md font-bold text-light-secondary">
              {realProfile ? 'NEON' : activePlayer.formRating}
            </p>
          </div>
        </div>
      </section>

      {/* Profile Tabs: Overview, Batting, Bowling, Records, Matches, Career */}
      <div className="flex items-center gap-2 border-b border-light-outline dark:border-dark-outline pb-2 overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'batting', label: 'Batting' },
            { id: 'bowling', label: 'Bowling' },
            { id: 'records', label: 'Records' },
            { id: 'matches', label: 'Matches' },
            { id: 'career', label: 'Career' },
          ] as Array<{ id: ProfileTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded font-label text-label-lg whitespace-nowrap transition-colors ${
              activeTab === tab.id
                ? 'bg-light-soft-blue dark:bg-dark-soft-blue text-light-on-soft-blue dark:text-dark-on-soft-blue'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-elevated dark:hover:bg-dark-surface-elevated'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Dedicated Player Biography Section */}
          <section
            aria-label="Player Biography"
            className="p-5 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline dark:border-dark-outline pb-3">
              <div>
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Player Biography
                </h2>
                <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Verified personal profile, debuts, teams, and honours
                </p>
              </div>
              <span className="font-label text-[11px] uppercase px-2.5 py-1 rounded-full bg-light-soft-blue dark:bg-dark-soft-blue text-light-on-soft-blue dark:text-dark-on-soft-blue">
                {realProfile
                  ? `Source: ${realProfile.biographySource || realProfile.dataSource}`
                  : 'Demo Sample (Simulated)'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {[
                { label: 'Full Name', val: displayName },
                {
                  label: 'Date of Birth & Age',
                  val: realProfile
                    ? realProfile.dateOfBirth
                      ? `${realProfile.dateOfBirth}${realProfile.age ? ` (${realProfile.age} yrs)` : ''}`
                      : 'Data unavailable'
                    : `${activePlayer.age} yrs (Demo)`,
                },
                {
                  label: 'Birthplace',
                  val: realProfile
                    ? realProfile.placeOfBirth || 'Data unavailable'
                    : 'Data unavailable',
                },
                {
                  label: 'Nationality',
                  val: realProfile
                    ? realProfile.nationality || realProfile.country || 'Data unavailable'
                    : activePlayer.country,
                },
                { label: 'Playing Role', val: displayRole },
                { label: 'Batting Style', val: displayBatStyle },
                { label: 'Bowling Style', val: displayBowlStyle },
                {
                  label: 'Height',
                  val: realProfile ? realProfile.height || 'Data unavailable' : 'Data unavailable',
                },
                {
                  label: 'Current / Primary Team',
                  val: realProfile
                    ? realProfile.currentTeam ||
                      (realProfile.country !== 'Registered' ? realProfile.country : 'Data unavailable')
                    : activePlayer.country,
                },
                {
                  label: 'Test Debut',
                  val: realProfile ? realProfile.testDebutDate || 'Data unavailable' : 'Data unavailable',
                },
                {
                  label: 'ODI Debut',
                  val: realProfile ? realProfile.odiDebutDate || 'Data unavailable' : 'Data unavailable',
                },
                {
                  label: 'T20I Debut',
                  val: realProfile ? realProfile.t20iDebutDate || 'Data unavailable' : 'Data unavailable',
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="p-3.5 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline"
                >
                  <p className="font-label text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {item.label}
                  </p>
                  <p className="font-body text-body-md font-semibold mt-0.5">{item.val}</p>
                </div>
              ))}
            </div>

            {/* Teams & Franchises Represented */}
            <div className="pt-2 space-y-2">
              <p className="font-label text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Teams &amp; Franchises Represented
              </p>
              {realProfile && realProfile.teamsRepresented.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {realProfile.teamsRepresented.map((t) => (
                    <span
                      key={t.team}
                      className="px-3 py-1 rounded-full bg-light-soft-blue dark:bg-dark-soft-blue text-light-on-soft-blue dark:text-dark-on-soft-blue font-label text-label-sm"
                    >
                      {t.team} ({t.firstMatchDate.slice(0, 4)}–{t.lastMatchDate.slice(0, 4)})
                    </span>
                  ))}
                </div>
              ) : !realProfile ? (
                <div className="flex flex-wrap gap-2">
                  {activePlayer.teams.map((t) => (
                    <span
                      key={t}
                      className="px-3 py-1 rounded-full bg-light-soft-blue dark:bg-dark-soft-blue text-light-on-soft-blue dark:text-dark-on-soft-blue font-label text-label-sm"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Data unavailable
                </p>
              )}
            </div>

            {/* Awards & Achievements */}
            <div className="pt-2 space-y-2">
              <p className="font-label text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Awards &amp; Achievements
              </p>
              {realProfile && (realProfile.awards.length > 0 || realProfile.playerOfMatchAwards > 0) ? (
                <div className="flex flex-wrap gap-2">
                  {realProfile.playerOfMatchAwards > 0 && (
                    <span className="px-3 py-1 rounded-full bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange font-label text-label-sm">
                      {realProfile.playerOfMatchAwards}× Player of the Match (Cricsheet)
                    </span>
                  )}
                  {realProfile.awards.map((award) => (
                    <span
                      key={award}
                      className="px-3 py-1 rounded-full bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange font-label text-label-sm"
                    >
                      {award}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Data unavailable
                </p>
              )}
            </div>
          </section>

          <div className="p-5 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline space-y-2">
            <h2 className="font-title text-title-md">
              {realProfile ? 'Provider Data Provenance' : 'Demo Profile Notice (Simulated)'}
            </h2>
            <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {realProfile ? realProfile.availability.note : activePlayer.aiSummary}
            </p>
          </div>
        </div>
      )}

      {/* BATTING TAB */}
      {activeTab === 'batting' && (
        <div className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline overflow-x-auto">
          {realProfile ? (
            realProfile.availability.formatStatsAvailable ? (
              <table className="w-full text-left text-body-sm">
                <thead className="bg-light-surface-elevated dark:bg-dark-surface-elevated font-label text-label-sm uppercase">
                  <tr>
                    <th className="px-4 py-3">Format</th>
                    <th className="px-4 py-3 text-right">Mat</th>
                    <th className="px-4 py-3 text-right">Inn</th>
                    <th className="px-4 py-3 text-right">Runs</th>
                    <th className="px-4 py-3 text-right">Avg</th>
                    <th className="px-4 py-3 text-right">SR</th>
                    <th className="px-4 py-3 text-right">HS</th>
                    <th className="px-4 py-3 text-right">50s</th>
                    <th className="px-4 py-3 text-right">100s</th>
                    <th className="px-4 py-3 text-right">4s</th>
                    <th className="px-4 py-3 text-right">6s</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline dark:divide-dark-outline font-mono tabular-nums">
                  {battingByFormat.map(({ format, row }) => (
                    <tr key={format}>
                      <td className="px-4 py-3 font-semibold">{format}</td>
                      <td className="px-4 py-3 text-right">{row?.matches ?? '—'}</td>
                      <td className="px-4 py-3 text-right">{row?.innings ?? '—'}</td>
                      <td className="px-4 py-3 text-right font-semibold">{row?.runs ?? '—'}</td>
                      <td className="px-4 py-3 text-right">{row?.average ?? '—'}</td>
                      <td className="px-4 py-3 text-right">{row?.strikeRate ?? '—'}</td>
                      <td className="px-4 py-3 text-right">{row?.highestScore ?? '—'}</td>
                      <td className="px-4 py-3 text-right">{row?.fifties ?? '—'}</td>
                      <td className="px-4 py-3 text-right">{row?.hundreds ?? '—'}</td>
                      <td className="px-4 py-3 text-right">{row?.fours ?? '—'}</td>
                      <td className="px-4 py-3 text-right">{row?.sixes ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-6 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Format-wise batting statistics (Test / ODI / T20I / IPL / Domestic) were not supplied by CricAPI for this player.
              </div>
            )
          ) : (
            <div className="p-6 space-y-2">
              <span className="font-label text-[11px] uppercase px-2 py-0.5 rounded bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange">
                Demo Sample Aggregate Only
              </span>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {activePlayer.name} (Simulated): {activePlayer.stats.matches} matches, {activePlayer.stats.runs} runs, Avg{' '}
                {activePlayer.stats.average}, SR {activePlayer.stats.strikeRate}, HS {activePlayer.stats.highScore},{' '}
                {activePlayer.stats.hundreds}x100 / {activePlayer.stats.fifties}x50.
              </p>
            </div>
          )}
        </div>
      )}

      {/* BOWLING TAB */}
      {activeTab === 'bowling' && (
        <div className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline overflow-x-auto">
          {realProfile ? (
            realProfile.availability.formatStatsAvailable ? (
              <table className="w-full text-left text-body-sm">
                <thead className="bg-light-surface-elevated dark:bg-dark-surface-elevated font-label text-label-sm uppercase">
                  <tr>
                    <th className="px-4 py-3">Format</th>
                    <th className="px-4 py-3 text-right">Mat</th>
                    <th className="px-4 py-3 text-right">Inn</th>
                    <th className="px-4 py-3 text-right">Overs</th>
                    <th className="px-4 py-3 text-right">Wkts</th>
                    <th className="px-4 py-3 text-right">Avg</th>
                    <th className="px-4 py-3 text-right">Econ</th>
                    <th className="px-4 py-3 text-right">SR</th>
                    <th className="px-4 py-3 text-right">Best</th>
                    <th className="px-4 py-3 text-right">4W / 5W</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline dark:divide-dark-outline font-mono tabular-nums">
                  {bowlingByFormat.map(({ format, row }) => (
                    <tr key={format}>
                      <td className="px-4 py-3 font-semibold">{format}</td>
                      <td className="px-4 py-3 text-right">{row?.matches ?? '—'}</td>
                      <td className="px-4 py-3 text-right">{row?.innings ?? '—'}</td>
                      <td className="px-4 py-3 text-right">{row?.overs ?? '—'}</td>
                      <td className="px-4 py-3 text-right font-semibold">{row?.wickets ?? '—'}</td>
                      <td className="px-4 py-3 text-right">{row?.average ?? '—'}</td>
                      <td className="px-4 py-3 text-right">{row?.economy ?? '—'}</td>
                      <td className="px-4 py-3 text-right">{row?.bowlingStrikeRate ?? '—'}</td>
                      <td className="px-4 py-3 text-right">{row?.bestFigures ?? '—'}</td>
                      <td className="px-4 py-3 text-right">
                        {row ? `${row.fourWickets ?? 0} / ${row.fiveWickets ?? 0}` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-6 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Format-wise bowling statistics were not supplied by CricAPI for this player.
              </div>
            )
          ) : (
            <div className="p-6 space-y-2">
              <span className="font-label text-[11px] uppercase px-2 py-0.5 rounded bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange">
                Demo Sample Aggregate Only
              </span>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {activePlayer.name} (Simulated): {activePlayer.stats.wickets} wickets, Econ {activePlayer.stats.economy}, Best{' '}
                {activePlayer.stats.bestBowling}.
              </p>
            </div>
          )}
        </div>
      )}

      {/* RECORDS TAB */}
      {activeTab === 'records' && (
        <div className="p-5 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline space-y-3">
          <h2 className="font-title text-title-md">Player Records &amp; Milestones</h2>
          {realProfile ? (
            realProfile.formatStats.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {realProfile.formatStats
                  .filter((s) => (s.runs && s.runs > 0) || (s.wickets && s.wickets > 0))
                  .map((s) => (
                    <div key={`${s.format}-${s.statGroup}`} className="p-4 rounded-lg bg-light-surface dark:bg-dark-surface">
                      <p className="font-label text-[11px] uppercase text-light-primary dark:text-dark-primary">
                        {s.format} • {s.statGroup}
                      </p>
                      <p className="font-mono text-title-md font-semibold mt-1">
                        {s.statGroup === 'BATTING'
                          ? `${s.runs ?? 0} runs (HS ${s.highestScore ?? '—'}, ${s.hundreds ?? 0}x100)`
                          : `${s.wickets ?? 0} wkts (Best ${s.bestFigures ?? '—'}, 5W: ${s.fiveWickets ?? 0})`}
                      </p>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No verified player records or awards are available from CricAPI free tier for this profile.
              </p>
            )
          ) : (
            <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Demo Sample Highlights ({activePlayer.name}): High Score {activePlayer.stats.highScore}, Best Bowling{' '}
              {activePlayer.stats.bestBowling}.
            </p>
          )}
        </div>
      )}

      {/* MATCHES TAB */}
      {activeTab === 'matches' && (
        <div className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline overflow-x-auto">
          {realProfile ? (
            realProfile.matchHistory.length > 0 ? (
              <table className="w-full text-left text-body-sm">
                <thead className="bg-light-surface-elevated dark:bg-dark-surface-elevated font-label text-label-sm uppercase">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Match</th>
                    <th className="px-4 py-3">Tournament</th>
                    <th className="px-4 py-3">Format</th>
                    <th className="px-4 py-3">Performance</th>
                    <th className="px-4 py-3">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline dark:divide-dark-outline">
                  {realProfile.matchHistory.slice(0, 10).map((m, idx) => (
                    <tr key={`${m.matchId}-${idx}`}>
                      <td className="px-4 py-3 font-mono text-mono-sm">{m.date}</td>
                      <td className="px-4 py-3 font-semibold">{m.opponent}</td>
                      <td className="px-4 py-3">{m.tournament}</td>
                      <td className="px-4 py-3 font-mono text-mono-sm">{m.format}</td>
                      <td className="px-4 py-3 font-mono font-semibold text-light-primary dark:text-dark-primary">
                        {m.performance}
                      </td>
                      <td className="px-4 py-3 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {m.result}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-6 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No synced match scorecard appearances found in Neon PostgreSQL for {realProfile.name} yet.
              </div>
            )
          ) : (
            <div className="p-6 space-y-2">
              <span className="font-label text-[11px] uppercase px-2 py-0.5 rounded bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange">
                Recent 5 Simulated Scores (Demo)
              </span>
              <p className="font-mono text-body-sm">{activePlayer.recentScores.join(' • ')}</p>
            </div>
          )}
        </div>
      )}

      {/* CAREER TAB */}
      {activeTab === 'career' && (
        <div className="p-5 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-title text-title-md">Career Timeline &amp; Progression</h2>
            {realProfile && realProfile.playerOfMatchAwards > 0 && (
              <span className="font-label text-[11px] uppercase px-2.5 py-0.5 rounded-full bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange">
                {realProfile.playerOfMatchAwards} Player of the Match Award(s)
              </span>
            )}
          </div>
          {realProfile ? (
            <div className="space-y-4">
              {realProfile.teamsRepresented.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {realProfile.teamsRepresented.map((t) => (
                    <div key={t.team} className="p-3.5 rounded-lg bg-light-surface dark:bg-dark-surface">
                      <p className="font-title text-title-sm">{t.team}</p>
                      <p className="font-mono text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                        {t.firstMatchDate} → {t.lastMatchDate} ({t.matchesPlayed} match{t.matchesPlayed === 1 ? '' : 'es'})
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No historical Cricsheet team stints imported for this player yet.
                </p>
              )}
              {realProfile.formatStats.some((s) => s.statGroup === 'BATTING' && (s.runs ?? 0) > 0) && (
                <div className="space-y-2">
                  <p className="font-label text-label-sm uppercase text-light-primary dark:text-dark-primary">
                    Verified Runs by Format ({realProfile.dataSource})
                  </p>
                  <div className="flex items-end gap-3 h-36 pt-3">
                    {battingByFormat
                      .filter((x) => x.row && (x.row.runs ?? 0) > 0)
                      .map(({ format, row }) => {
                        const runs = row?.runs ?? 0;
                        const maxRuns = Math.max(
                          ...battingByFormat.map((b) => b.row?.runs ?? 0),
                          1,
                        );
                        const pct = Math.max(15, Math.round((runs / maxRuns) * 100));
                        return (
                          <div key={format} className="flex-1 flex flex-col items-center gap-1">
                            <span className="font-mono text-mono-sm">{runs}</span>
                            <div
                              className="w-full max-w-[56px] rounded-t bg-light-primary dark:bg-dark-primary"
                              style={{ height: `${pct}%` }}
                            />
                            <span className="font-mono text-[11px]">{format}</span>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Demo Teams ({activePlayer.name}): {activePlayer.teams.join(' • ')}
              </p>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {isDemo ? 'Simulated demo progression — switch to a CricAPI player to inspect live cached provider data.' : ''}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
