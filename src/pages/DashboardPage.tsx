import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MOCK_LEADERBOARD, MOCK_NEWS } from '@/data/mockCricketData';
import { useApp } from '@/context/AppContext';
import { MatchCard } from '@/components/MatchCard';

export const DashboardPage: React.FC = () => {
  const { matches } = useApp();
  const [selectedBallIndex, setSelectedBallIndex] = useState<number>(5);
  const featured = matches[0];
  const otherMatches = matches.slice(1, 4);

  const ballCommentary = [
    '18.1: Starc to Yadav, 1 run — punched to deep cover',
    '18.2: Starc to Pandya, 4 runs — whipped past deep mid-wicket',
    '18.3: Starc to Pandya, 6 runs — towering slog over cow corner!',
    '18.4: Starc to Pandya, WICKET — caught at long-on!',
    '18.5: Starc to Jadeja, 2 runs — tucked into the vacant leg-side gap',
    '18.6: Starc to Jadeja, 4 runs — crisp drive through extra cover',
  ];

  return (
    <div className="space-y-5">
      {/* Live Status Strip */}
      <section className="flex flex-wrap items-center justify-between gap-2 bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-lg px-4 py-2.5">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-live-container dark:bg-dark-live-container text-light-on-live-container dark:text-dark-on-live-container font-label text-label-sm uppercase">
            <span className="w-2 h-2 rounded-full bg-light-live dark:bg-dark-live animate-pulse" />
            4 Live Now (Demo)
          </span>
          <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            IND vs AUS (3rd T20I) • ENG vs SA (2nd Test) • IND-W vs AUS-W (1st ODI)
          </span>
        </div>
        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
          SIMULATED TELEMETRY • MCG
        </span>
      </section>

      {/* Asymmetrical 12-Column Broadcast Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT 8 COLUMNS */}
        <div className="lg:col-span-8 space-y-5">
          {/* Featured Live Match Broadcast Hero */}
          <section className="rounded-xl bg-light-surface-card dark:bg-gradient-to-br dark:from-dark-surface-elevated dark:via-dark-surface-card dark:to-dark-surface-secondary border border-light-outline dark:border-dark-outline p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-light-outline dark:border-dark-outline pb-3.5">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="font-label text-label-sm uppercase px-3 py-1 rounded-full bg-light-secondary text-white">
                  Live • {featured.format}
                </span>
                <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {featured.series} • {featured.venue}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  TARGET 218
                </span>
                <Link
                  to={`/match-analytics?match=${featured.id}`}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-light-primary dark:bg-dark-deep-blue text-white font-label text-label-sm hover:opacity-90"
                >
                  <span className="material-symbols-outlined text-[16px]">analytics</span>
                  <span>Full Scorecard</span>
                </Link>
              </div>
            </div>

            {/* Large Cricket Scoreboard */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              <div className="md:col-span-5 flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-lg bg-light-primary dark:bg-dark-deep-blue flex items-center justify-center shrink-0">
                  <span className="font-title text-title-md text-white">{featured.teamA.code}</span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-title text-title-md">{featured.teamA.name}</span>
                    <span className="font-label text-label-sm uppercase text-light-on-soft-orange dark:text-dark-secondary">
                      Batting
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <h1 className="font-title text-display-lg-mobile sm:text-display-lg tabular-nums">
                      {featured.scoreA?.runs}/{featured.scoreA?.wickets}
                    </h1>
                    <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      ({featured.scoreA?.overs} ov)
                    </span>
                  </div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    CRR {featured.currentRunRate} • RRR {featured.requiredRunRate}
                  </span>
                </div>
              </div>

              <div className="md:col-span-3 flex flex-col items-start md:items-center justify-center gap-1">
                <span className="font-label text-label-lg px-3 py-1 rounded-full bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange text-center">
                  IND need 24 off 10
                </span>
                <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  2nd Innings • Win Prob {featured.winProbability?.teamA}%
                </span>
              </div>

              <div className="md:col-span-4 flex items-center md:justify-end gap-3.5">
                <div className="flex flex-col md:items-end">
                  <span className="font-title text-title-md">{featured.teamB.name}</span>
                  <div className="flex items-baseline gap-2">
                    <span className="font-title text-headline-lg tabular-nums">
                      {featured.scoreB?.runs}/{featured.scoreB?.wickets}
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      ({featured.scoreB?.overs} ov)
                    </span>
                  </div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    1st Innings
                  </span>
                </div>
                <div className="w-12 h-12 rounded-lg bg-light-surface-elevated dark:bg-dark-surface-elevated border border-light-outline dark:border-dark-outline flex items-center justify-center shrink-0">
                  <span className="font-label text-label-lg">{featured.teamB.code}</span>
                </div>
              </div>
            </div>

            {/* Active Crease & Bowler */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-light-outline dark:border-dark-outline">
              <div className="rounded-md bg-light-surface dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline p-3 flex items-center justify-between gap-2">
                <div>
                  <p className="font-title text-title-md">D. Varma *</p>
                  <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    7x4 • 5x6 • SR 210.2
                  </p>
                </div>
                <span className="font-title text-headline-md text-light-on-soft-orange dark:text-dark-secondary tabular-nums">
                  82 (39)
                </span>
              </div>
              <div className="rounded-md bg-light-surface dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline p-3 flex items-center justify-between gap-2">
                <div>
                  <p className="font-title text-title-md">H. Pandya</p>
                  <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    2x4 • 3x6 • SR 221.4
                  </p>
                </div>
                <span className="font-title text-headline-md tabular-nums">31 (14)</span>
              </div>
              <div className="rounded-md bg-light-surface dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline p-3 flex items-center justify-between gap-2">
                <div>
                  <p className="font-title text-title-md">M. Starc</p>
                  <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    ECON 11.40 • 146 km/h
                  </p>
                </div>
                <span className="font-mono text-mono-md tabular-nums">3.2-0-38-1</span>
              </div>
            </div>

            {/* Interactive Ball-by-Ball Timeline */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-light-surface dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline px-4 py-3">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  19th Over
                </span>
                <div className="flex items-center gap-2">
                  {(featured.recentBalls || []).map((ball, idx) => {
                    const isSelected = selectedBallIndex === idx;
                    const baseStyle =
                      ball === '6'
                        ? 'bg-light-secondary text-white'
                        : ball === '4'
                        ? 'bg-light-primary dark:bg-dark-deep-blue text-white'
                        : ball === 'W'
                        ? 'bg-light-live-container dark:bg-dark-live-container text-light-on-live-container dark:text-dark-on-live-container'
                        : 'bg-light-surface-elevated dark:bg-dark-surface-elevated text-light-on-surface dark:text-dark-on-surface';
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedBallIndex(idx)}
                        className={`w-8 h-8 rounded-full font-mono text-mono-sm flex items-center justify-center tabular-nums transition-transform ${baseStyle} ${
                          isSelected ? 'ring-2 ring-light-primary dark:ring-dark-primary scale-110' : ''
                        }`}
                      >
                        {ball}
                      </button>
                    );
                  })}
                </div>
              </div>
              <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {ballCommentary[selectedBallIndex]}
              </span>
            </div>
          </section>

          {/* Win Probability + Phase Comparison */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <article className="md:col-span-7 rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 flex flex-col justify-between gap-4">
              <header className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-title text-headline-md">Win Probability</h2>
                  <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Simulated ball-by-ball momentum shift
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-mono-sm text-light-on-soft-success dark:text-dark-on-soft-success bg-light-soft-success dark:bg-dark-soft-success px-2.5 py-0.5 rounded-full tabular-nums">
                    IND 64%
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-soft-orange dark:text-dark-on-soft-orange bg-light-soft-orange dark:bg-dark-soft-orange px-2.5 py-0.5 rounded-full tabular-nums">
                    AUS 36%
                  </span>
                </div>
              </header>

              <svg viewBox="0 0 520 170" className="w-full h-auto" role="img" aria-label="Win probability chart">
                <line x1="0" y1="85" x2="520" y2="85" style={{ stroke: 'var(--chart-grid)' }} strokeDasharray="4 4" strokeWidth="1.5" />
                <line x1="0" y1="35" x2="520" y2="35" style={{ stroke: 'var(--chart-grid)' }} strokeWidth="1" />
                <line x1="0" y1="135" x2="520" y2="135" style={{ stroke: 'var(--chart-grid)' }} strokeWidth="1" />
                <path d="M 12 95 L 68 80 L 124 88 L 180 68 L 236 74 L 292 92 L 348 64 L 404 52 L 460 36 L 485 32 L 485 150 L 12 150 Z" style={{ fill: 'var(--chart-area)' }} opacity="0.7" />
                <path d="M 12 95 L 68 80 L 124 88 L 180 68 L 236 74 L 292 92 L 348 64 L 404 52 L 460 36 L 485 32" fill="none" style={{ stroke: 'var(--chart-primary)' }} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M 12 75 L 68 90 L 124 82 L 180 102 L 236 96 L 292 78 L 348 106 L 404 118 L 460 134 L 485 138" fill="none" style={{ stroke: 'var(--chart-secondary)' }} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="5 3" />
                <circle cx="292" cy="92" r="4.5" style={{ fill: 'var(--chart-secondary)', stroke: 'var(--chart-dot-stroke)' }} strokeWidth="2" />
                <circle cx="485" cy="32" r="5.5" style={{ fill: 'var(--chart-primary)', stroke: 'var(--chart-dot-stroke)' }} strokeWidth="2" />
                <text x="12" y="164" style={{ fill: 'var(--chart-label)' }} fontFamily="Red Hat Mono" fontSize="11">OV 1</text>
                <text x="145" y="164" style={{ fill: 'var(--chart-label)' }} fontFamily="Red Hat Mono" fontSize="11">PP (6)</text>
                <text x="275" y="164" style={{ fill: 'var(--chart-label)' }} fontFamily="Red Hat Mono" fontSize="11">OV 12</text>
                <text x="455" y="164" style={{ fill: 'var(--chart-label-accent)' }} fontFamily="Red Hat Mono" fontSize="11" fontWeight="600">18.2 OV</text>
              </svg>

              <footer className="flex items-center justify-between pt-2 border-t border-light-outline dark:border-dark-outline text-body-sm">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Projected Total: <strong className="text-light-on-surface dark:text-dark-on-surface tabular-nums">221</strong>
                </span>
                <span className="font-mono text-mono-sm text-light-on-soft-success dark:text-dark-on-soft-success tabular-nums">
                  +11% LAST 2 OV
                </span>
              </footer>
            </article>

            <article className="md:col-span-5 rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 flex flex-col justify-between gap-4">
              <header className="flex items-center justify-between">
                <h2 className="font-title text-headline-md">Phase Comparison</h2>
                <span className="font-label text-label-sm text-light-on-soft-blue dark:text-dark-on-soft-blue bg-light-soft-blue dark:bg-dark-soft-blue px-2.5 py-0.5 rounded-full">
                  IND vs AUS
                </span>
              </header>
              <div className="space-y-3.5 text-body-sm">
                {[
                  { phase: 'Powerplay (1–6)', ind: '62/1', aus: '58/2', pct: 55 },
                  { phase: 'Middle (7–15)', ind: '92/2', aus: '98/2', pct: 48 },
                  { phase: 'Death (16–18.2)', ind: '40/1', aus: '61/1', pct: 68 },
                ].map((row) => (
                  <div key={row.phase} className="space-y-1">
                    <div className="flex justify-between font-mono tabular-nums">
                      <span className="text-light-primary dark:text-dark-primary font-semibold">{row.ind}</span>
                      <span className="font-body text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {row.phase}
                      </span>
                      <span className="text-light-secondary font-semibold">{row.aus}</span>
                    </div>
                    <div className="h-2 rounded-full bg-light-surface-elevated dark:bg-dark-surface-elevated overflow-hidden flex">
                      <div className="bg-light-primary dark:bg-dark-primary" style={{ width: `${row.pct}%` }} />
                      <div className="bg-light-secondary flex-1" />
                    </div>
                  </div>
                ))}
              </div>
              <Link
                to="/match-analytics"
                className="w-full py-2 rounded bg-light-surface-elevated dark:bg-dark-surface-elevated text-center font-label text-label-sm text-light-primary dark:text-dark-primary hover:bg-light-soft-blue dark:hover:bg-dark-soft-blue"
              >
                Open Full Phase Telemetry →
              </Link>
            </article>
          </div>

          {/* More Live & Upcoming Matches */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-headline-md">Active &amp; Upcoming Fixtures</h2>
              <Link to="/live-matches" className="font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline">
                View All →
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {otherMatches.map((m) => (
                <MatchCard key={m.id} match={m} compact />
              ))}
            </div>
          </section>
        </div>

        {/* RIGHT 4 COLUMNS: Sidebar */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Top Predictors Leaderboard Snapshot */}
          <div className="rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-headline-md">Leaderboard (Demo)</h2>
              <Link to="/leaderboard" className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline">
                Full Table →
              </Link>
            </div>
            <div className="space-y-2">
              {MOCK_LEADERBOARD.slice(0, 4).map((entry) => (
                <div
                  key={entry.rank}
                  className="p-2.5 rounded-md bg-light-surface dark:bg-dark-surface flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-light-soft-blue dark:bg-dark-soft-blue text-light-primary dark:text-dark-primary font-mono text-[12px] flex items-center justify-center shrink-0">
                      #{entry.rank}
                    </span>
                    <span className="font-medium text-body-sm truncate">{entry.username}</span>
                  </div>
                  <span className="font-mono text-mono-sm tabular-nums text-light-secondary shrink-0">
                    {entry.points.toLocaleString()} pts
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Latest News & Highlights */}
          <div className="rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-headline-md">News &amp; Highlights</h2>
              <Link to="/news" className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline">
                Browse →
              </Link>
            </div>
            <div className="space-y-3">
              {MOCK_NEWS.slice(0, 3).map((item) => (
                <Link
                  key={item.id}
                  to="/news"
                  className="block p-3 rounded-md bg-light-surface dark:bg-dark-surface hover:bg-light-surface-elevated dark:hover:bg-dark-surface-elevated transition-colors"
                >
                  <div className="flex items-center justify-between text-[11px] font-label text-light-primary dark:text-dark-primary mb-1">
                    <span>{item.category}</span>
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">{item.readTime}</span>
                  </div>
                  <p className="font-title text-body-md leading-snug">{item.title}</p>
                </Link>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
