import React, { useState } from 'react';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { useApp } from '@/context/AppContext';
import { apiClient, resolveWsUrl } from '@/services/apiClient';
import { cricketApi } from '@/services/cricketApi';
import { ThemeMode } from '@/types/cricket';

export const SettingsPage: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const { isAuthenticated, user, setAuthModalOpen, logout } = useAuth();
  const { settings, updateSettings } = useApp();
  const [healthStatus, setHealthStatus] = useState<string>('Not checked');

  const checkBackendHealth = async () => {
    setHealthStatus('Checking...');
    try {
      const h = await cricketApi.checkHealth();
      setHealthStatus(`${h.status} (${h.service}, DB configured: ${h.databaseConfigured})`);
    } catch {
      setHealthStatus('Unreachable (Running in Simulated Demo Mode)');
    }
  };

  const toggleNotification = (key: keyof typeof settings.notifications) => {
    updateSettings({
      ...settings,
      notifications: {
        ...settings.notifications,
        [key]: !settings.notifications[key],
      },
    });
  };

  const toggleDisplay = (key: 'compactCards' | 'showWinProb' | 'autoRefreshDemo') => {
    updateSettings({
      ...settings,
      display: {
        ...settings.display,
        [key]: !settings.display[key],
      },
    });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-headline text-display-md-mobile sm:text-display-md">Settings</h1>
        <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Appearance, persistent themes, and local notification preferences.
        </p>
      </div>

      {/* Theme Selection */}
      <section className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-4">
        <div>
          <h2 className="font-title text-headline-md">Theme Appearance</h2>
          <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Saved to localStorage (<code>krikbuzz-theme</code>). Choose Light, Dark, or System Default.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {([
            { id: 'light', label: 'Light Mode', icon: 'light_mode' },
            { id: 'dark', label: 'Dark Mode', icon: 'dark_mode' },
            { id: 'system', label: 'System Default', icon: 'contrast' },
          ] as Array<{ id: ThemeMode; label: string; icon: string }>).map((opt) => {
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                className={`p-4 rounded-xl border flex items-center gap-3 transition-colors ${
                  active
                    ? 'bg-light-soft-blue dark:bg-dark-soft-blue border-light-primary dark:border-dark-primary text-light-on-soft-blue dark:text-dark-on-soft-blue'
                    : 'bg-light-surface dark:bg-dark-surface border-light-outline dark:border-dark-outline'
                }`}
              >
                <span className="material-symbols-outlined">{opt.icon}</span>
                <span className="font-label text-label-lg">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Notification Preferences */}
      <section className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-3">
        <h2 className="font-title text-headline-md">Demo Alert Preferences</h2>
        {([
          { key: 'wickets', label: 'Wicket & Breakthrough Alerts' },
          { key: 'milestones', label: '50s, 100s & 5-Wicket Hauls' },
          { key: 'matchStart', label: 'Match Start & Toss Reminders' },
          { key: 'predictionResults', label: 'Prediction Settlement Updates' },
        ] as const).map((item) => (
          <label
            key={item.key}
            className="flex items-center justify-between p-3 rounded-lg bg-light-surface dark:bg-dark-surface cursor-pointer"
          >
            <span className="text-body-md">{item.label}</span>
            <input
              type="checkbox"
              checked={settings.notifications[item.key]}
              onChange={() => toggleNotification(item.key)}
              className="rounded text-light-primary focus:ring-light-primary"
            />
          </label>
        ))}
      </section>

      {/* Broadcast Display */}
      <section className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-3">
        <h2 className="font-title text-headline-md">Broadcast Display</h2>
        {([
          { key: 'showWinProb', label: 'Show Simulated Win Probability Bars on Match Cards' },
          { key: 'compactCards', label: 'Compact Match Card Density' },
          { key: 'autoRefreshDemo', label: 'Demo Telemetry Pulse Indicator' },
        ] as const).map((item) => (
          <label
            key={item.key}
            className="flex items-center justify-between p-3 rounded-lg bg-light-surface dark:bg-dark-surface cursor-pointer"
          >
            <span className="text-body-md">{item.label}</span>
            <input
              type="checkbox"
              checked={settings.display[item.key]}
              onChange={() => toggleDisplay(item.key)}
              className="rounded text-light-primary focus:ring-light-primary"
            />
          </label>
        ))}
      </section>

      {/* Environment-Based Backend API & Account */}
      <section className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-3">
        <h2 className="font-title text-headline-md">Backend API &amp; Account</h2>
        <div className="p-3 rounded-lg bg-light-surface dark:bg-dark-surface space-y-1 font-mono text-mono-sm">
          <p>REST Base URL: {apiClient.getBaseUrl()}</p>
          <p>WebSocket URL: {resolveWsUrl(apiClient.getBaseUrl())}</p>
          <p>Health: {healthStatus}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={checkBackendHealth}
            className="px-3.5 py-2 rounded bg-light-primary text-white font-label text-label-sm"
          >
            Check /api/health
          </button>
          {isAuthenticated ? (
            <button
              type="button"
              onClick={logout}
              className="px-3.5 py-2 rounded border border-light-outline dark:border-dark-outline font-label text-label-sm"
            >
              Sign Out ({user?.username})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-3.5 py-2 rounded border border-light-outline dark:border-dark-outline font-label text-label-sm"
            >
              Sign In / Sign Up
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
