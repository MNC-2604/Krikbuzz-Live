import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cricketApi } from '@/services/cricketApi';
import { DataSourceState } from '@/types/cricket';

export const SimulatedBanner: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [providerState, setProviderState] = useState<DataSourceState>('DEMO');
  const [providerNote, setProviderNote] = useState<string>(
    'Scores, telemetry & AI insights are local demo data. Backend APIs are disconnected.',
  );

  useEffect(() => {
    let active = true;
    cricketApi
      .getProviderStatus()
      .then((s) => {
        if (!active) return;
        setProviderState(s.state);
        if (s.state === 'LIVE') {
          setProviderNote(
            `Connected to CricAPI (${s.hitsUsedToday}/${s.freePlanDailyLimit} daily hits used). Live matches stream over WebSocket.`,
          );
        } else if (s.state === 'DELAYED') {
          setProviderNote(
            `CricAPI sync is delayed (${s.hitsUsedToday}/${s.freePlanDailyLimit} daily hits used). Showing last verified snapshot.`,
          );
        } else if (s.state === 'PROVIDER_UNAVAILABLE') {
          setProviderNote(
            'Spring Boot connected, but CricAPI provider key is unconfigured or unavailable. Showing demo fallback.',
          );
        }
      })
      .catch(() => {
        if (active) setProviderState('DEMO');
      });
    return () => {
      active = false;
    };
  }, []);

  const badgeLabel =
    providerState === 'LIVE'
      ? 'Live Provider Feed'
      : providerState === 'DELAYED'
      ? 'Delayed Provider Feed'
      : providerState === 'PROVIDER_UNAVAILABLE'
      ? 'Provider Unavailable (Demo Fallback)'
      : 'Simulated Demo Mode';

  return (
    <div className="bg-light-soft-blue/70 dark:bg-dark-soft-blue/50 border-b border-light-outline dark:border-dark-outline">
      <div className="max-w-[1440px] mx-auto px-page-margin-mobile sm:px-page-margin py-1.5 flex flex-wrap items-center justify-between gap-2 text-body-sm">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange font-label text-[11px] uppercase tracking-wider shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-light-secondary dark:bg-dark-secondary" />
            {badgeLabel}
          </span>
          {!compact && (
            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {providerNote}
            </span>
          )}
        </div>
        <Link
          to="/automation-sync"
          className="text-light-primary dark:text-dark-primary font-label text-[12px] hover:underline shrink-0"
        >
          Integration Status →
        </Link>
      </div>
    </div>
  );
};
