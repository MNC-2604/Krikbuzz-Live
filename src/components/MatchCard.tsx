import React from 'react';
import { Link } from 'react-router-dom';
import { CricketMatch } from '@/types/cricket';
import { useApp } from '@/context/AppContext';

interface MatchCardProps {
  match: CricketMatch;
  compact?: boolean;
}

export const MatchCard: React.FC<MatchCardProps> = ({ match, compact = false }) => {
  const { favoriteMatches, toggleFavoriteMatch, hasReminder, toggleReminder, settings } = useApp();
  const isFav = favoriteMatches.includes(match.id);
  const reminded = hasReminder(match.id);

  return (
    <article className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-lg p-4 sm:p-5 hover:border-light-primary/50 dark:hover:border-dark-primary/50 transition-colors duration-state-change flex flex-col justify-between gap-3.5 h-full">
      {/* Header */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            {match.status === 'LIVE' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-light-live-container dark:bg-dark-live-container text-light-on-live-container dark:text-dark-on-live-container font-label text-[11px] uppercase shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-light-live dark:bg-dark-live animate-pulse" />
                {match.dataState === 'LIVE'
                  ? 'LIVE'
                  : match.dataState === 'DELAYED'
                  ? 'LIVE (DELAYED)'
                  : match.dataState === 'PROVIDER_UNAVAILABLE'
                  ? 'PROVIDER UNAVAILABLE'
                  : 'LIVE (DEMO)'}
              </span>
            ) : match.status === 'UPCOMING' ? (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-soft-blue dark:bg-dark-soft-blue text-light-on-soft-blue dark:text-dark-on-soft-blue font-label text-[11px] uppercase shrink-0">
                UPCOMING
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-soft-success dark:bg-dark-soft-success text-light-on-soft-success dark:text-dark-on-soft-success font-label text-[11px] uppercase shrink-0">
                RESULT
              </span>
            )}
            <span className="px-2 py-0.5 rounded bg-light-surface-elevated dark:bg-dark-surface-elevated text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-[11px] shrink-0">
              {match.format}
            </span>
            <span className="text-[11px] font-label text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {match.category}
            </span>
          </div>
          <p className="text-body-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant mt-2 leading-snug">
            {match.series}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => toggleFavoriteMatch(match.id)}
            aria-label={isFav ? 'Unpin match' : 'Pin match to My Cricket'}
            className={`w-8 h-8 rounded flex items-center justify-center transition-colors ${
              isFav
                ? 'bg-light-soft-orange dark:bg-dark-soft-orange text-light-secondary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-elevated dark:hover:bg-dark-surface-elevated'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              {isFav ? 'star' : 'star_outline'}
            </span>
          </button>
          {match.status === 'UPCOMING' && (
            <button
              type="button"
              onClick={() =>
                toggleReminder(match.id, `${match.teamA.code} vs ${match.teamB.code}`, match.startTime)
              }
              aria-label={reminded ? 'Cancel match reminder' : 'Set demo match reminder'}
              className={`w-8 h-8 rounded flex items-center justify-center transition-colors ${
                reminded
                  ? 'bg-light-soft-blue dark:bg-dark-soft-blue text-light-primary dark:text-dark-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-elevated dark:hover:bg-dark-surface-elevated'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">
                {reminded ? 'notifications_active' : 'notifications_none'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Teams & Scores */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-7 h-7 rounded-full flex items-center justify-center text-white font-label text-[10px] shrink-0"
              style={{ backgroundColor: match.teamA.color }}
            >
              {match.teamA.code.slice(0, 3)}
            </span>
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface leading-tight">
              {match.teamA.name}
            </span>
          </div>
          {match.scoreA ? (
            <span className="font-mono text-mono-md tabular-nums font-semibold text-light-on-surface dark:text-dark-on-surface shrink-0 whitespace-nowrap">
              {match.scoreA.runs}/{match.scoreA.wickets}{' '}
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant text-mono-sm font-normal">
                ({match.scoreA.overs})
              </span>
            </span>
          ) : (
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0 whitespace-nowrap">
              {match.startTime}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-7 h-7 rounded-full flex items-center justify-center text-white font-label text-[10px] shrink-0"
              style={{ backgroundColor: match.teamB.color }}
            >
              {match.teamB.code.slice(0, 3)}
            </span>
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface leading-tight">
              {match.teamB.name}
            </span>
          </div>
          {match.scoreB ? (
            <span className="font-mono text-mono-md tabular-nums font-semibold text-light-on-surface dark:text-dark-on-surface shrink-0 whitespace-nowrap">
              {match.scoreB.runs}/{match.scoreB.wickets}{' '}
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant text-mono-sm font-normal">
                ({match.scoreB.overs})
              </span>
            </span>
          ) : (
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0 whitespace-nowrap">
              Yet to bat
            </span>
          )}
        </div>
      </div>

      {/* Win Probability (if enabled & available) */}
      {!compact && settings.display.showWinProb && match.winProbability && (
        <div className="pt-1">
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1.5">
            <span className="text-light-primary dark:text-dark-primary font-semibold whitespace-nowrap">
              {match.teamA.code} {match.winProbability.teamA}%
            </span>
            <span className="text-center truncate">
              {match.winProbability.draw ? `Draw ${match.winProbability.draw}%` : 'Win Prob (Demo)'}
            </span>
            <span className="text-light-secondary font-semibold whitespace-nowrap">
              {match.teamB.code} {match.winProbability.teamB}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-light-surface-elevated dark:bg-dark-surface-elevated overflow-hidden flex">
            <div
              className="bg-light-primary dark:bg-dark-primary h-full"
              style={{ width: `${match.winProbability.teamA}%` }}
            />
            {match.winProbability.draw ? (
              <div
                className="bg-light-on-surface-variant/35 dark:bg-dark-on-surface-variant/35 h-full"
                style={{ width: `${match.winProbability.draw}%` }}
              />
            ) : null}
            <div
              className="bg-light-secondary h-full"
              style={{ width: `${match.winProbability.teamB}%` }}
            />
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="pt-2.5 border-t border-light-outline dark:border-dark-outline flex items-center justify-between gap-3">
        <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-snug">
          {match.statusNote}
        </span>
        <Link
          to={`/match-analytics?match=${match.id}`}
          className="text-light-primary dark:text-dark-primary font-label text-label-sm shrink-0 whitespace-nowrap hover:underline"
        >
          Telemetry →
        </Link>
      </div>
    </article>
  );
};
