import React from 'react';
import { Link } from 'react-router-dom';

export const BrandLogo: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  return (
    <Link
      to="/"
      className="flex items-center gap-gutter-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary dark:focus-visible:outline-dark-primary rounded shrink-0"
    >
      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <rect width="36" height="36" rx="10" fill="#2447E8" />
        <path d="M12 10V26M18 9V26M24 10V26" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M10.5 10.5H15.5M20.5 10.5H25.5" stroke="#FF7138" strokeWidth="2.2" strokeLinecap="round" />
        <circle
          cx="26"
          cy="24"
          r="4.5"
          fill="#FF7138"
          style={{ stroke: 'var(--logo-ball-stroke)' }}
          strokeWidth="1.5"
        />
      </svg>
      {!compact && (
        <div className="flex items-baseline gap-gutter-xs">
          <span className="font-title text-headline-md text-light-on-surface dark:text-dark-on-surface tracking-tight">
            Krikbuzz
          </span>
          <span className="font-label text-label-sm uppercase text-light-on-soft-orange dark:text-dark-on-soft-orange bg-light-soft-orange dark:bg-dark-soft-orange px-gutter-sm py-0.5 rounded-full">
            Live
          </span>
        </div>
      )}
    </Link>
  );
};
