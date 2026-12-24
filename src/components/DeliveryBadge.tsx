import React from 'react';
import { DeliveryOutcomeType } from '@/types/cricket';

interface DeliveryBadgeProps {
  outcome: DeliveryOutcomeType;
  size?: 'sm' | 'md';
}

const BADGE_STYLES: Record<DeliveryOutcomeType, { bg: string; label: string }> = {
  '0': {
    bg: 'bg-light-surface-elevated dark:bg-dark-surface-elevated text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline dark:border-dark-outline',
    label: '0',
  },
  '1': {
    bg: 'bg-light-soft-blue/70 dark:bg-dark-soft-blue/70 text-light-on-soft-blue dark:text-dark-on-soft-blue',
    label: '1',
  },
  '2': {
    bg: 'bg-light-soft-blue dark:bg-dark-soft-blue text-light-primary dark:text-dark-primary font-semibold',
    label: '2',
  },
  '3': {
    bg: 'bg-light-soft-success dark:bg-dark-soft-success text-light-on-soft-success dark:text-dark-on-soft-success font-semibold',
    label: '3',
  },
  '4': {
    bg: 'bg-light-primary dark:bg-dark-deep-blue text-white font-bold shadow-sm',
    label: '4',
  },
  '6': {
    bg: 'bg-light-secondary text-white font-bold shadow-sm',
    label: '6',
  },
  W: {
    bg: 'bg-light-live dark:bg-dark-live text-white font-bold shadow-sm',
    label: 'W',
  },
  WD: {
    bg: 'bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange border border-light-secondary/40 font-semibold',
    label: 'WD',
  },
  NB: {
    bg: 'bg-light-live-container dark:bg-dark-live-container text-light-on-live-container dark:text-dark-on-live-container border border-light-live/40 font-semibold',
    label: 'NB',
  },
  B: {
    bg: 'bg-light-surface-elevated dark:bg-dark-surface-elevated text-light-primary dark:text-dark-primary border border-light-primary/30 font-semibold',
    label: 'B',
  },
  LB: {
    bg: 'bg-light-surface-elevated dark:bg-dark-surface-elevated text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline font-semibold',
    label: 'LB',
  },
};

export const DeliveryBadge: React.FC<DeliveryBadgeProps> = ({ outcome, size = 'md' }) => {
  const style = BADGE_STYLES[outcome];
  const dims = size === 'sm' ? 'min-w-[28px] h-7 px-1.5 text-[11px]' : 'min-w-[34px] h-8 px-2 text-mono-sm';

  const titleMap: Record<DeliveryOutcomeType, string> = {
    '0': 'Dot ball (0 runs)',
    '1': '1 run',
    '2': '2 runs',
    '3': '3 runs',
    '4': 'Four (4 runs)',
    '6': 'Six (6 runs)',
    W: 'Wicket',
    WD: 'Wide (extra, not a legal ball)',
    NB: 'No Ball (extra, not a legal ball)',
    B: 'Bye (legal ball, team extra)',
    LB: 'Leg Bye (legal ball, team extra)',
  };

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full font-mono tabular-nums shrink-0 ${dims} ${style.bg}`}
      title={titleMap[outcome]}
    >
      {style.label}
    </span>
  );
};
