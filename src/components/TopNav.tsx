import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { useApp } from '@/context/AppContext';

type DropdownKey = 'matches' | 'players' | 'more';

interface NavDropdownItem {
  to: string;
  label: string;
  icon: string;
}

interface NavDropdownGroup {
  key: DropdownKey;
  label: string;
  items: NavDropdownItem[];
}

const PRIMARY_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/live-matches', label: 'Live Matches' },
];

const DROPDOWN_GROUPS: NavDropdownGroup[] = [
  {
    key: 'matches',
    label: 'Matches',
    items: [
      { to: '/dashboard', label: 'Live Dashboard', icon: 'dashboard' },
      { to: '/match-analytics', label: 'Match Analytics', icon: 'analytics' },
      { to: '/match-explorer', label: 'Global Match Explorer', icon: 'travel_explore' },
      { to: '/formats', label: 'Format Explorer', icon: 'category' },
      { to: '/international', label: 'International Cricket', icon: 'public' },
      { to: '/domestic', label: 'Domestic Cricket', icon: 'location_city' },
      { to: '/mens-womens', label: "Men's & Women's", icon: 'groups' },
      { to: '/youth-junior', label: 'Youth & Junior', icon: 'school' },
      { to: '/club-academy', label: 'Club & Academy', icon: 'sports' },
      { to: '/tournaments', label: 'Tournament Centre', icon: 'emoji_events' },
      { to: '/countries', label: 'Country & Team Centre', icon: 'flag' },
    ],
  },
  {
    key: 'players',
    label: 'Players',
    items: [
      { to: '/international-players', label: 'International Players', icon: 'public' },
      { to: '/players', label: 'Player Performance', icon: 'person_search' },
      { to: '/player-universe', label: 'Player Universe', icon: 'diversity_3' },
      { to: '/player-profile', label: 'Player Profile', icon: 'badge' },
      { to: '/player-comparison', label: 'Player Comparison', icon: 'compare_arrows' },
      { to: '/head-to-head', label: 'Head-to-Head Analytics', icon: 'swords' },
      { to: '/records', label: 'Cricket Records', icon: 'military_tech' },
      { to: '/ai-player-intelligence', label: 'AI Player Intelligence', icon: 'psychology' },
    ],
  },
  {
    key: 'more',
    label: 'Community',
    items: [
      { to: '/predictions', label: 'Predictions', icon: 'bolt' },
      { to: '/leaderboard', label: 'Leaderboard', icon: 'leaderboard' },
      { to: '/fan-chat', label: 'Fan Chat', icon: 'forum' },
      { to: '/ask-ai', label: 'Ask Krikbuzz AI', icon: 'auto_awesome' },
      { to: '/news', label: 'News & Highlights', icon: 'newspaper' },
      { to: '/my-cricket', label: 'My Cricket Hub', icon: 'star' },
      { to: '/automation-sync', label: 'Automation & Sync', icon: 'sync' },
      { to: '/settings', label: 'Settings', icon: 'settings' },
    ],
  },
];

export const TopNav: React.FC = () => {
  const { pathname } = useLocation();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { isAuthenticated, user, setAuthModalOpen } = useAuth();
  const { setSearchOpen, setAlertsOpen, reminders } = useApp();
  const [openMenu, setOpenMenu] = useState<DropdownKey | null>(null);

  useEffect(() => {
    setOpenMenu(null);
  }, [pathname]);

  useEffect(() => {
    if (!openMenu) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openMenu]);

  return (
    <header className="sticky top-0 z-30 bg-light-surface-secondary dark:bg-dark-surface-secondary border-b border-light-outline dark:border-dark-outline">
      <div className="max-w-[1440px] mx-auto px-page-margin-mobile sm:px-page-margin h-[68px] flex items-center justify-between gap-3">
        {/* Brand + Clean Primary Nav */}
        <div className="flex items-center gap-4 lg:gap-6 min-w-0">
          <BrandLogo />

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1.5">
            {PRIMARY_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `relative px-3 py-2 rounded-lg font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ${
                    isActive
                      ? 'bg-light-soft-blue dark:bg-dark-soft-blue text-light-on-soft-blue dark:text-dark-on-soft-blue'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-elevated dark:hover:bg-dark-surface-card'
                  }`
                }
              >
                {({ isActive }) => (
                  <span className="inline-flex items-center gap-1.5">
                    <span>{item.label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-light-secondary"
                      />
                    )}
                  </span>
                )}
              </NavLink>
            ))}

            {DROPDOWN_GROUPS.map((group) => {
              const groupActive = group.items.some((i) => i.to === pathname);
              const isOpen = openMenu === group.key;

              return (
                <div key={group.key} className="relative">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    onClick={() => setOpenMenu((prev) => (prev === group.key ? null : group.key))}
                    className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ${
                      groupActive
                        ? 'bg-light-soft-blue dark:bg-dark-soft-blue text-light-on-soft-blue dark:text-dark-on-soft-blue'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-elevated dark:hover:bg-dark-surface-card'
                    }`}
                  >
                    <span>{group.label}</span>
                    {groupActive && (
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-light-secondary"
                      />
                    )}
                    <span className="material-symbols-outlined text-[18px]">
                      {isOpen ? 'expand_less' : 'expand_more'}
                    </span>
                  </button>

                  {isOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setOpenMenu(null)} />
                      <div
                        role="menu"
                        aria-label={`${group.label} navigation`}
                        className="absolute left-0 mt-2 w-64 z-50 bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-xl shadow-2xl p-2 space-y-0.5 max-h-[75vh] overflow-y-auto"
                      >
                        {group.items.map((item) => {
                          const itemActive = pathname === item.to;
                          return (
                            <Link
                              key={item.to}
                              to={item.to}
                              role="menuitem"
                              onClick={() => setOpenMenu(null)}
                              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-body-sm transition-colors ${
                                itemActive
                                  ? 'bg-light-soft-blue dark:bg-dark-soft-blue text-light-on-soft-blue dark:text-dark-on-soft-blue font-medium'
                                  : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-elevated dark:hover:bg-dark-surface-elevated'
                              }`}
                            >
                              <span className="inline-flex items-center gap-2.5 min-w-0">
                                <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-dark-primary shrink-0">
                                  {item.icon}
                                </span>
                                <span className="truncate">{item.label}</span>
                              </span>
                              {itemActive && (
                                <span
                                  aria-hidden="true"
                                  className="w-1.5 h-1.5 rounded-full bg-light-secondary shrink-0"
                                />
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Global Utilities */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search matches and players"
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-elevated dark:hover:bg-dark-surface-elevated hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
          >
            <span className="material-symbols-outlined text-headline-md">search</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle light or dark theme"
            title="Switch Light / Dark theme"
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-soft-blue dark:hover:bg-dark-soft-blue hover:text-light-on-soft-blue dark:hover:text-dark-on-soft-blue transition-colors"
          >
            <span className="material-symbols-outlined text-headline-md">
              {resolvedTheme === 'dark' ? 'light_mode' : 'dark_mode'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAlertsOpen(true)}
            aria-label="Match alerts"
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-elevated dark:hover:bg-dark-surface-elevated transition-colors"
          >
            <span className="material-symbols-outlined text-headline-md">notifications</span>
            <span
              role="status"
              aria-label="Alerts indicator"
              className="absolute top-2 right-2 w-2 h-2 rounded-full bg-light-live dark:bg-dark-live"
            />
            {reminders.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-light-primary dark:bg-dark-primary text-white text-[10px] font-mono flex items-center justify-center">
                {reminders.length}
              </span>
            )}
          </button>

          <Link
            to="/ask-ai"
            className={`hidden md:inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg font-label text-label-lg transition-all shrink-0 ${
              pathname === '/ask-ai'
                ? 'bg-light-secondary text-white ring-2 ring-light-secondary/30'
                : 'bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary hover:opacity-95'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">mic</span>
            <span>Ask AI</span>
          </Link>

          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            aria-label={isAuthenticated ? `Signed in as ${user?.username}` : 'Sign in'}
            className="inline-flex items-center gap-1.5 px-3 h-10 rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:border-light-primary transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]">
              {isAuthenticated ? 'account_circle' : 'login'}
            </span>
            <span className="hidden sm:inline">{isAuthenticated ? user?.username : 'Sign In'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
