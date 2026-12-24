import React from 'react';
import { useApp } from '@/context/AppContext';

export const AlertsDrawer: React.FC = () => {
  const { alertsOpen, setAlertsOpen, reminders, toggleReminder } = useApp();

  if (!alertsOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex justify-end"
      onClick={() => setAlertsOpen(false)}
    >
      <div
        className="w-full max-w-md bg-light-surface-card dark:bg-dark-surface-card border-l border-light-outline dark:border-dark-outline h-full flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-light-outline dark:border-dark-outline flex items-center justify-between">
          <div>
            <h2 className="font-title text-headline-md">Match Alerts &amp; Reminders</h2>
            <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Simulated local alerts &amp; demo reminders
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAlertsOpen(false)}
            aria-label="Close alerts"
            className="w-9 h-9 rounded flex items-center justify-center hover:bg-light-surface-elevated dark:hover:bg-dark-surface-elevated"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div>
            <p className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant mb-2.5">
              Active Demo Reminders ({reminders.length})
            </p>
            {reminders.length === 0 ? (
              <div className="p-4 rounded-lg border border-dashed border-light-outline dark:border-dark-outline text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No match reminders set yet. Click the bell icon on any upcoming match card to schedule a local demo reminder.
              </div>
            ) : (
              <div className="space-y-2">
                {reminders.map((r) => (
                  <div
                    key={r.matchId}
                    className="p-3 rounded-lg bg-light-surface-elevated dark:bg-dark-surface-elevated flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-title text-title-md">{r.matchTitle}</p>
                      <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {r.startTime} • {r.minutesBefore}m before (Demo)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleReminder(r.matchId, r.matchTitle, r.startTime)}
                      className="px-2.5 py-1 rounded text-label-sm text-light-live dark:text-dark-live hover:bg-light-live-container dark:hover:bg-dark-live-container"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant mb-2.5">
              Simulated Live Events
            </p>
            <div className="space-y-2.5">
              <div className="p-3 rounded-lg bg-light-live-container/60 dark:bg-dark-live-container/60 border border-light-live/20">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-sm text-light-on-live-container dark:text-dark-on-live-container">
                    WICKET (DEMO)
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    17.4 ov
                  </span>
                </div>
                <p className="text-body-sm mt-1">
                  IND vs AUS: Simulated wicket event triggered in 3rd T20I chase.
                </p>
              </div>
              <div className="p-3 rounded-lg bg-light-soft-orange/70 dark:bg-dark-soft-orange/70 border border-light-secondary/20">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-sm text-light-on-soft-orange dark:text-dark-on-soft-orange">
                    WIN PROB SHIFT (DEMO)
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    18.2 ov
                  </span>
                </div>
                <p className="text-body-sm mt-1">
                  India simulated win probability moved to 64% (+11%) after back-to-back boundaries.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
