import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { APP_ROUTES_INDEX } from '@/components/GlobalSearchModal';

export const MobileBottomNav: React.FC = () => {
  const { pathname } = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const navItems = [
    { to: '/', icon: 'home', label: 'Home' },
    { to: '/live-matches', icon: 'sports_cricket', label: 'Live' },
    { to: '/players', icon: 'person_search', label: 'Players' },
    { to: '/predictions', icon: 'bolt', label: 'Predict' },
  ];

  return (
    <>
      {/* Floating Ask Krikbuzz AI Voice Button */}
      <Link
        to="/ask-ai"
        aria-label="Ask Krikbuzz AI"
        className={`lg:hidden fixed bottom-20 right-4 z-30 inline-flex items-center gap-1.5 px-4 h-11 rounded-full font-label text-label-lg shadow-lg hover:scale-[1.02] transition-transform ${
          pathname === '/ask-ai'
            ? 'bg-light-primary text-white ring-2 ring-light-secondary'
            : 'bg-light-secondary text-white'
        }`}
      >
        <span className="material-symbols-outlined text-[18px]">mic</span>
        <span>Ask AI</span>
      </Link>

      {/* Fixed Mobile/Tablet Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface-secondary dark:bg-dark-surface-secondary border-t border-light-outline dark:border-dark-outline h-16 px-2 flex items-center justify-around"
      >
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 px-3 py-1 rounded-md text-[11px] font-label transition-colors ${
                isActive
                  ? 'text-light-primary dark:text-dark-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`
            }
          >
            <span className="material-symbols-outlined text-[22px]">{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 px-3 py-1 rounded-md text-[11px] font-label text-light-on-surface-variant dark:text-dark-on-surface-variant"
        >
          <span className="material-symbols-outlined text-[22px]">apps</span>
          <span>All (28)</span>
        </button>
      </nav>

      {/* Full Mobile Navigation Drawer for all 28 routes */}
      {drawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="w-full max-h-[82vh] bg-light-surface-card dark:bg-dark-surface-card rounded-t-2xl border-t border-light-outline dark:border-dark-outline flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-light-outline dark:border-dark-outline flex items-center justify-between">
              <div>
                <h2 className="font-title text-headline-md">All Krikbuzz Live Screens</h2>
                <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  28 responsive routes (56 Stitch screens)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="w-9 h-9 rounded flex items-center justify-center bg-light-surface-elevated dark:bg-dark-surface-elevated"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div className="overflow-y-auto p-4 grid grid-cols-2 gap-2">
              {APP_ROUTES_INDEX.map((route) => {
                const isActive = pathname === route.path;
                return (
                  <Link
                    key={route.path}
                    to={route.path}
                    onClick={() => setDrawerOpen(false)}
                    className={`p-3 rounded-lg flex flex-col gap-0.5 transition-colors ${
                      isActive
                        ? 'bg-light-soft-blue dark:bg-dark-soft-blue border border-light-primary/40'
                        : 'bg-light-surface-elevated/70 dark:bg-dark-surface-elevated/60 hover:bg-light-soft-blue dark:hover:bg-dark-soft-blue'
                    }`}
                  >
                    <span className="text-[10px] font-label uppercase text-light-primary dark:text-dark-primary flex items-center justify-between">
                      <span>{route.category}</span>
                      {isActive && <span className="w-1.5 h-1.5 rounded-full bg-light-secondary" />}
                    </span>
                    <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                      {route.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
