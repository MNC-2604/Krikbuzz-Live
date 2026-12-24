import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { TopNav } from '@/components/TopNav';
import { SimulatedBanner } from '@/components/SimulatedBanner';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { GlobalSearchModal } from '@/components/GlobalSearchModal';
import { AlertsDrawer } from '@/components/AlertsDrawer';
import { AuthModal } from '@/components/AuthModal';
import { useApp } from '@/context/AppContext';
import {
  loadVoiceNavContext,
  saveVoiceNavContext,
  VoiceNavigationContext,
} from '@/services/voiceAssistantService';

export const ScreenShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  const { toasts } = useApp();
  const [voiceCtx, setVoiceCtx] = useState<VoiceNavigationContext | null>(() => loadVoiceNavContext());

  useEffect(() => {
    setVoiceCtx(loadVoiceNavContext());
  }, [pathname]);

  const showVoiceContextBar = voiceCtx && pathname !== '/ask-ai';

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface overflow-x-hidden">
      <TopNav />
      <SimulatedBanner />
      {showVoiceContextBar && (
        <div className="bg-light-soft-blue dark:bg-dark-soft-blue border-b border-light-outline dark:border-dark-outline">
          <div className="max-w-[1440px] mx-auto px-page-margin-mobile sm:px-page-margin py-2 flex flex-wrap items-center justify-between gap-2 text-body-sm">
            <div className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-dark-primary shrink-0">
                mic
              </span>
              <span className="truncate text-light-on-soft-blue dark:text-dark-on-soft-blue">
                <strong>Ask AI Context:</strong> “{voiceCtx.question}”
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/ask-ai"
                className="px-2.5 py-1 rounded-md bg-light-primary text-white font-label text-label-sm hover:opacity-90"
              >
                Back to Voice AI
              </Link>
              <button
                type="button"
                aria-label="Dismiss Ask AI context"
                onClick={() => {
                  saveVoiceNavContext(null);
                  setVoiceCtx(null);
                }}
                className="px-2 py-1 rounded-md text-light-on-soft-blue dark:text-dark-on-soft-blue hover:bg-black/5 dark:hover:bg-white/10 font-label text-label-sm"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-page-margin-mobile sm:px-page-margin py-5 sm:py-6 pb-24 lg:pb-8">
        {children}
      </main>
      <MobileBottomNav />
      <GlobalSearchModal />
      <AlertsDrawer />
      <AuthModal />

      {/* Toast Stack */}
      <div className="fixed bottom-20 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto px-4 py-2.5 rounded-lg bg-light-deep-blue dark:bg-dark-surface-elevated text-white shadow-xl border border-white/10 text-body-sm font-medium flex items-center gap-2"
          >
            <span className="w-2 h-2 rounded-full bg-light-secondary shrink-0" />
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
