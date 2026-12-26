import React, { useCallback, useEffect, useState } from 'react';
import { MOCK_SYNC_ENDPOINTS } from '@/data/mockCricketData';
import { useApp } from '@/context/AppContext';
import {
  BackendHealthResponse,
  BackendProviderStatusDto,
  cricketApi,
} from '@/services/cricketApi';

export const AutomationSyncPage: React.FC = () => {
  const { showToast } = useApp();
  const [lastCheck, setLastCheck] = useState<string>('Checking...');
  const [health, setHealth] = useState<BackendHealthResponse | null>(null);
  const [provider, setProvider] = useState<BackendProviderStatusDto | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [checking, setChecking] = useState(false);

  const testConnections = useCallback(
    async (notify = false) => {
      setChecking(true);
      const t0 = performance.now();
      try {
        const [h, p] = await Promise.all([
          cricketApi.checkHealth(),
          cricketApi.getProviderStatus(),
        ]);
        setHealth(h);
        setProvider(p);
        setLatencyMs(Math.round(performance.now() - t0));
        setLastCheck(new Date().toLocaleTimeString());
        if (notify) {
          showToast(
            `Backend UP (Neon DB: ${h.databaseConfigured ? 'Connected' : 'Disconnected'}) • Provider: ${p.state}`,
            p.state === 'LIVE' ? 'success' : 'info',
          );
        }
      } catch {
        setHealth(null);
        setProvider(null);
        setLatencyMs(null);
        setLastCheck(new Date().toLocaleTimeString());
        if (notify) {
          showToast('Spring Boot backend is unreachable (Simulated Demo Mode)', 'warning');
        }
      } finally {
        setChecking(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    void testConnections(false);
  }, [testConnections]);

  const backendUp = health?.status === 'ok' || health?.status === 'UP';
  const providerState = provider?.state || (backendUp ? 'DEMO' : 'PROVIDER_UNAVAILABLE');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-headline text-display-md-mobile sm:text-display-md">
              Automation &amp; Data Sync
            </h1>
            <span
              className={`font-label text-[11px] uppercase px-2.5 py-0.5 rounded-full ${
                backendUp
                  ? 'bg-light-soft-success dark:bg-dark-soft-success text-light-on-soft-success dark:text-dark-on-soft-success'
                  : 'bg-light-live-container dark:bg-dark-live-container text-light-on-live-container dark:text-dark-on-live-container'
              }`}
            >
              {backendUp ? `Backend Connected (${health.profile})` : 'Backend Disconnected'}
            </span>
            <span className="font-label text-[11px] uppercase px-2.5 py-0.5 rounded-full bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange">
              Provider: {providerState}
            </span>
          </div>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
            Last health check: {lastCheck}
            {provider?.lastSuccessAt
              ? ` • Last provider sync: ${new Date(provider.lastSuccessAt).toLocaleString()}`
              : ''}
            {provider
              ? ` • CricAPI Free Quota: ${provider.hitsUsedToday}/${provider.freePlanDailyLimit} hits used today`
              : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void testConnections(true)}
          disabled={checking}
          className="px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary font-label text-label-sm disabled:opacity-60"
        >
          {checking ? 'Checking...' : 'Check Integration Status'}
        </button>
      </div>

      {/* Live Provider & Freshness Summary Card */}
      <div className="p-5 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <p className="font-label text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Spring Boot + Neon DB
          </p>
          <p className="font-title text-title-md mt-1">
            {backendUp ? (health.databaseConfigured ? 'Connected' : 'DB Unconfigured') : 'Offline'}
          </p>
        </div>
        <div>
          <p className="font-label text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Cricket Provider
          </p>
          <p className="font-title text-title-md mt-1">
            {provider ? `${provider.providerName} (${provider.state})` : 'Unavailable'}
          </p>
        </div>
        <div>
          <p className="font-label text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Free-Plan Daily Quota
          </p>
          <p className="font-mono text-title-md mt-1">
            {provider ? `${provider.hitsUsedToday} / ${provider.freePlanDailyLimit}` : '— / 100'}
          </p>
        </div>
        <div>
          <p className="font-label text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Ball-by-Ball on Plan
          </p>
          <p className="font-title text-title-md mt-1">
            {provider?.ballByBallAvailableOnPlan ? 'Supported' : 'Match-dependent (Scorecards active)'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {MOCK_SYNC_ENDPOINTS.map((ep) => {
          const isLiveEndpoint = backendUp && (ep.id === 'sync-ws' || ep.id === 'sync-cric' || ep.id === 'sync-ai');
          return (
            <div
              key={ep.id}
              className="p-5 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-[11px] uppercase text-light-primary dark:text-dark-primary">
                  {ep.category}
                </span>
                <span
                  className={`font-mono text-[11px] px-2.5 py-0.5 rounded-full ${
                    isLiveEndpoint
                      ? 'bg-light-soft-success dark:bg-dark-soft-success text-light-on-soft-success dark:text-dark-on-soft-success'
                      : ep.status === 'sandbox-mock'
                      ? 'bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange'
                      : 'bg-light-live-container dark:bg-dark-live-container text-light-on-live-container dark:text-dark-on-live-container'
                  }`}
                >
                  {isLiveEndpoint ? 'BACKEND ONLINE' : ep.status === 'sandbox-mock' ? 'SIMULATED LOCAL' : 'DISCONNECTED'}
                </span>
              </div>
              <h2 className="font-title text-title-md">{ep.name}</h2>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {ep.provider}
              </p>
              <div className="pt-2 border-t border-light-outline dark:border-dark-outline flex items-center justify-between text-[12px] font-mono text-light-on-surface-variant">
                <span>{ep.endpointUrl}</span>
                <span>{isLiveEndpoint && latencyMs !== null ? `${latencyMs}ms` : ep.latencyMs ? `${ep.latencyMs}ms` : 'Offline'}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
