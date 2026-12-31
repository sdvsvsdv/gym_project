import type { DayFocus } from '../../engine/warmupEngine.ts';

/** Short names for filter chips, in display order. */
export const FOCUS_CHIPS: readonly (readonly [DayFocus, string])[] = [
  ['leg', 'رجل'],
  ['push', 'Push'],
  ['pull', 'Pull'],
  ['upper', 'Upper'],
  ['full_body', 'Full Body'],
];
