import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { BackendScorecardDto, cricketApi } from '@/services/cricketApi';
import { BallByBallLiveCentre } from '@/components/BallByBallLiveCentre';

export const MatchAnalyticsPage: React.FC = () => {
  const { matches } = useApp();
  const [params, setParams] = useSearchParams();
  const initialId = params.get('match') || matches[0]?.id || '';
  const [selectedId, setSelectedId] = useState(initialId);
  const [activeTab, setActiveTab] = useState<'telemetry' | 'scorecard' | 'overs'>('telemetry');
  const [backendScorecard, setBackendScorecard] = useState<BackendScorecardDto | null>(null);

  const match = matches.find((m) => m.id === selectedId) || matches[0];

  useEffect(() => {
    if (!match?.id || match.isSimulated) {
      setBackendScorecard(null);
      return;
    }
    let active = true;
    cricketApi
      .getMatchScorecard(match.id)
      .then((sc) => {
        if (active && sc && Array.isArray(sc.innings)) {
          setBackendScorecard(sc);
        } else if (active) {
          setBackendScorecard(null);
        }
      })
      .catch(() => {
        if (active) setBackendScorecard(null);
      });
    return () => {
      active = false;
    };
  }, [match?.id]);

  if (!match) return null;

  const handleSelect = (id: string) => {
    setSelectedId(id);
    setParams({ match: id });
  };

  return (
    <div className="space-y-6">
      {/* Header + Match Selector */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-display-md-mobile sm:text-display-md">Match Analytics</h1>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Simulated win probability, Manhattan run-rate, and innings telemetry.
          </p>
        </div>

        <select
          value={match.id}
          onChange={(e) => handleSelect(e.target.value)}
          aria-label="Select match for analytics"
          className="w-full sm:w-80 rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-body-sm px-3 py-2 focus:border-light-primary focus:ring-0"
        >
          {matches.map((m) => (
            <option key={m.id} value={m.id}>
              {m.teamA.code} vs {m.teamB.code} — {m.format} ({m.status})
            </option>
          ))}
        </select>
      </div>

      {/* Summary Banner */}
      <div className="rounded-xl bg-light-deep-blue text-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-label text-label-sm uppercase px-2.5 py-0.5 rounded-full bg-light-secondary text-white">
            {match.status} • {match.format} ({match.dataState && match.dataState !== 'DEMO' ? match.dataState : 'Demo'})
          </span>
          <h2 className="font-title text-headline-lg mt-2">
            {match.teamA.name} vs {match.teamB.name}
          </h2>
          <p className="text-body-sm text-white/75">
            {match.series} • {match.venue}
          </p>
        </div>
        <div className="flex items-center gap-6 font-mono tabular-nums">
          <div>
            <p className="text-[11px] uppercase text-white/60">{match.teamA.code}</p>
            <p className="text-headline-lg">
              {match.scoreA ? `${match.scoreA.runs}/${match.scoreA.wickets}` : '—'}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase text-white/60">{match.teamB.code}</p>
            <p className="text-headline-lg">
              {match.scoreB ? `${match.scoreB.runs}/${match.scoreB.wickets}` : '—'}
            </p>
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-light-outline dark:border-dark-outline pb-2 overflow-x-auto no-scrollbar">
        {[
          { id: 'telemetry', label: 'Win Prob & Manhattan' },
          { id: 'scorecard', label: 'Batting & Bowling Card' },
          { id: 'overs', label: 'Over-by-Over Log' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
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

      {activeTab === 'telemetry' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-3">
            <h3 className="font-title text-headline-md">Run Rate Worm (Simulated)</h3>
            <svg viewBox="0 0 480 180" className="w-full h-auto">
              <line x1="20" y1="150" x2="460" y2="150" style={{ stroke: 'var(--chart-grid)' }} strokeWidth="1.5" />
              <line x1="20" y1="90" x2="460" y2="90" style={{ stroke: 'var(--chart-grid)' }} strokeDasharray="4 4" />
              <path d="M 20 145 L 90 120 L 160 102 L 230 88 L 300 72 L 370 54 L 440 34" fill="none" style={{ stroke: 'var(--chart-primary)' }} strokeWidth="3" strokeLinecap="round" />
              <path d="M 20 145 L 90 128 L 160 110 L 230 96 L 300 78 L 370 62 L 440 42" fill="none" style={{ stroke: 'var(--chart-secondary)' }} strokeWidth="2.5" strokeDasharray="5 3" strokeLinecap="round" />
              <text x="20" y="168" style={{ fill: 'var(--chart-label)' }} fontFamily="Red Hat Mono" fontSize="11">OV 1</text>
              <text x="220" y="168" style={{ fill: 'var(--chart-label)' }} fontFamily="Red Hat Mono" fontSize="11">OV 10</text>
              <text x="415" y="168" style={{ fill: 'var(--chart-label-accent)' }} fontFamily="Red Hat Mono" fontSize="11">OV 19</text>
            </svg>
          </div>

          <div className="rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-3">
            <h3 className="font-title text-headline-md">Manhattan Runs Per Over (Demo)</h3>
            <div className="h-44 flex items-end gap-2 pt-4">
              {[8, 12, 6, 14, 11, 9, 7, 15, 10, 13, 18, 16].map((runs, idx) => (
                <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                  <div
                    className={`w-full rounded-t ${
                      runs >= 14 ? 'bg-light-secondary' : 'bg-light-primary dark:bg-dark-primary'
                    }`}
                    style={{ height: `${Math.min(100, runs * 5)}%` }}
                  />
                  <span className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {idx + 8}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'scorecard' && (
        <div className="space-y-4">
          {backendScorecard && backendScorecard.innings.some((i) => i.batters.length > 0 || i.bowlers.length > 0) ? (
            backendScorecard.innings.map((inn) => (
              <div
                key={inn.inningsNumber}
                className="rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline overflow-x-auto"
              >
                <div className="px-4 py-3 bg-light-surface-elevated dark:bg-dark-surface-elevated border-b border-light-outline dark:border-dark-outline flex items-center justify-between gap-2">
                  <span className="font-title text-title-sm">
                    Innings {inn.inningsNumber} • {inn.battingTeamCode}
                  </span>
                  <span className="font-mono text-mono-sm font-semibold">
                    {inn.totalRuns}/{inn.wickets} ({inn.overs} ov, RR {inn.runRate})
                  </span>
                </div>
                {inn.batters.length > 0 && (
                  <table className="w-full text-left text-body-sm">
                    <thead className="bg-light-surface-elevated/60 dark:bg-dark-surface-elevated/60 font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <tr>
                        <th className="px-4 py-2.5">Batter</th>
                        <th className="px-4 py-2.5 text-right">R</th>
                        <th className="px-4 py-2.5 text-right">B</th>
                        <th className="px-4 py-2.5 text-right">4s</th>
                        <th className="px-4 py-2.5 text-right">6s</th>
                        <th className="px-4 py-2.5 text-right">SR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline dark:divide-dark-outline font-mono tabular-nums">
                      {inn.batters.map((b, idx) => (
                        <tr key={`${b.name}-${idx}`}>
                          <td className="px-4 py-2.5 font-body font-semibold">{b.name}</td>
                          <td className="px-4 py-2.5 text-right font-semibold">{b.runs}</td>
                          <td className="px-4 py-2.5 text-right">{b.balls}</td>
                          <td className="px-4 py-2.5 text-right">{b.fours}</td>
                          <td className="px-4 py-2.5 text-right">{b.sixes}</td>
                          <td className="px-4 py-2.5 text-right text-light-primary dark:text-dark-primary">
                            {b.strikeRate}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {inn.bowlers.length > 0 && (
                  <table className="w-full text-left text-body-sm border-t border-light-outline dark:border-dark-outline">
                    <thead className="bg-light-surface-elevated/60 dark:bg-dark-surface-elevated/60 font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <tr>
                        <th className="px-4 py-2.5">Bowler</th>
                        <th className="px-4 py-2.5 text-right">O</th>
                        <th className="px-4 py-2.5 text-right">R</th>
                        <th className="px-4 py-2.5 text-right">W</th>
                        <th className="px-4 py-2.5 text-right">ECON</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline dark:divide-dark-outline font-mono tabular-nums">
                      {inn.bowlers.map((bw, idx) => (
                        <tr key={`${bw.name}-${idx}`}>
                          <td className="px-4 py-2.5 font-body font-semibold">{bw.name}</td>
                          <td className="px-4 py-2.5 text-right">{bw.overs}</td>
                          <td className="px-4 py-2.5 text-right">{bw.runs}</td>
                          <td className="px-4 py-2.5 text-right font-semibold">{bw.wickets}</td>
                          <td className="px-4 py-2.5 text-right">{bw.economy}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ))
          ) : (
            <div className="rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline overflow-x-auto">
              <table className="w-full text-left text-body-sm">
                <thead className="bg-light-surface-elevated dark:bg-dark-surface-elevated font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <tr>
                    <th className="px-4 py-3">Batter (Simulated Demo)</th>
                    <th className="px-4 py-3">Dismissal</th>
                    <th className="px-4 py-3 text-right">R</th>
                    <th className="px-4 py-3 text-right">B</th>
                    <th className="px-4 py-3 text-right">4s</th>
                    <th className="px-4 py-3 text-right">6s</th>
                    <th className="px-4 py-3 text-right">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline dark:divide-dark-outline font-mono tabular-nums">
                  {[
                    { name: 'Dheeraj Varma *', out: 'not out', r: 82, b: 39, f: 7, s: 5, sr: '210.2' },
                    { name: 'S. Yadav', out: 'c Maxwell b Zampa', r: 44, b: 24, f: 4, s: 3, sr: '183.3' },
                    { name: 'H. Pandya', out: 'c David b Starc', r: 31, b: 14, f: 2, s: 3, sr: '221.4' },
                    { name: 'R. Jadeja *', out: 'not out', r: 14, b: 7, f: 2, s: 0, sr: '200.0' },
                  ].map((b) => (
                    <tr key={b.name}>
                      <td className="px-4 py-3 font-body font-semibold">{b.name}</td>
                      <td className="px-4 py-3 font-body text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {b.out}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">{b.r}</td>
                      <td className="px-4 py-3 text-right">{b.b}</td>
                      <td className="px-4 py-3 text-right">{b.f}</td>
                      <td className="px-4 py-3 text-right">{b.s}</td>
                      <td className="px-4 py-3 text-right text-light-primary dark:text-dark-primary">{b.sr}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'overs' && <BallByBallLiveCentre match={match} />}
    </div>
  );
};
