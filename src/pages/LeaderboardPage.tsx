import React, { useEffect, useState } from 'react';
import { MOCK_LEADERBOARD } from '@/data/mockCricketData';
import { useApp } from '@/context/AppContext';
import { cricketApi, BackendLeaderboardEntryDto } from '@/services/cricketApi';

export const LeaderboardPage: React.FC = () => {
  const [period, setPeriod] = useState<'weekly' | 'season' | 'alltime'>('weekly');
  const [liveEntries, setLiveEntries] = useState<BackendLeaderboardEntryDto[] | null>(null);
  const { userPredictions } = useApp();

  useEffect(() => {
    cricketApi
      .getBackendLeaderboard()
      .then((rows) => {
        if (rows.length > 0) setLiveEntries(rows);
      })
      .catch(() => {});
  }, []);

  const bonusPts = Object.keys(userPredictions).length * 200;
  const periodFactor = period === 'weekly' ? 0.25 : period === 'season' ? 1 : 2.4;
  const scaledLeaderboard = liveEntries
    ? liveEntries.map((e) => ({
        rank: e.rank,
        username: e.username,
        badge: e.correctPredictions > 0 ? `${e.correctPredictions} Exact` : 'Predictor',
        accuracy: e.totalPredictions > 0 ? Math.round((e.correctPredictions / e.totalPredictions) * 100) : 0,
        streak: e.correctPredictions,
        displayPoints: e.points,
      }))
    : MOCK_LEADERBOARD.map((e) => {
        const basePts = Math.round(e.points * periodFactor);
        const isMe = e.username.startsWith('You');
        return { ...e, displayPoints: isMe ? basePts + bonusPts : basePts };
      });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-display-md-mobile sm:text-display-md">Leaderboard</h1>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Community prediction rankings &amp; accuracy streaks (Simulated Demo).
          </p>
        </div>

        <div className="inline-flex rounded-lg p-1 bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline">
          {(['weekly', 'season', 'alltime'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-3.5 py-1.5 rounded-md font-label text-label-sm capitalize ${
                period === p
                  ? 'bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              {p === 'alltime' ? 'All-Time' : p}
            </button>
          ))}
        </div>
      </div>

      {/* Top 3 Podium */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {scaledLeaderboard.slice(0, 3).map((entry) => (
          <div
            key={entry.rank}
            className={`p-5 rounded-xl border ${
              entry.rank === 1
                ? 'bg-light-deep-blue text-white border-light-primary'
                : 'bg-light-surface-card dark:bg-dark-surface-card border-light-outline dark:border-dark-outline'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-headline-md font-bold">#{entry.rank}</span>
              <span className="font-label text-[11px] uppercase px-2.5 py-0.5 rounded-full bg-light-secondary text-white">
                {entry.badge}
              </span>
            </div>
            <h2 className="font-title text-title-md mt-3">{entry.username}</h2>
            <p className="font-mono text-headline-lg mt-1 tabular-nums">
              {entry.displayPoints.toLocaleString()} pts
            </p>
            <p className={`text-body-sm mt-1 ${entry.rank === 1 ? 'text-white/75' : 'text-light-on-surface-variant'}`}>
              {entry.accuracy}% accuracy • {entry.streak} streak
            </p>
          </div>
        ))}
      </div>

      {/* Full Table */}
      <div className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline overflow-x-auto">
        <table className="w-full text-left text-body-sm">
          <thead className="bg-light-surface-elevated dark:bg-dark-surface-elevated font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <tr>
              <th className="px-4 py-3">Rank</th>
              <th className="px-4 py-3">Predictor</th>
              <th className="px-4 py-3">Tier</th>
              <th className="px-4 py-3 text-right">Accuracy</th>
              <th className="px-4 py-3 text-right">Streak</th>
              <th className="px-4 py-3 text-right">Points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline dark:divide-dark-outline font-mono tabular-nums">
            {scaledLeaderboard.map((e) => {
              const isMe = e.username.startsWith('You');
              return (
                <tr key={e.rank} className={isMe ? 'bg-light-soft-blue/40 dark:bg-dark-soft-blue/40' : ''}>
                  <td className="px-4 py-3 font-bold">#{e.rank}</td>
                  <td className="px-4 py-3 font-body font-semibold">{e.username}</td>
                  <td className="px-4 py-3 font-body">{e.badge}</td>
                  <td className="px-4 py-3 text-right">{e.accuracy}%</td>
                  <td className="px-4 py-3 text-right text-light-secondary">{e.streak}x</td>
                  <td className="px-4 py-3 text-right font-bold text-light-primary dark:text-dark-primary">
                    {e.displayPoints.toLocaleString()}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
