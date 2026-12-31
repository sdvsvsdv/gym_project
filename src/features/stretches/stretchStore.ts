import { liveQuery } from 'dexie';
import { useEffect } from 'react';
import { create } from 'zustand';
import { BUILT_IN_ROUTINE_IDS } from '../../db/builtInRoutineIds.ts';
import { db } from '../../db/database.ts';
import type { StretchRoutine } from '../../db/types.ts';

interface StretchState {
  /** `unavailable`: neither storage nor the built-in file answered. */
  status: 'loading' | 'ready' | 'unavailable';
  /** In the curated order, anything else last. */
  routines: readonly StretchRoutine[];
}

/** Live copy of the `stretchRoutines` table. */
const useStretchStore = create<StretchState>(() => ({ status: 'loading', routines: [] }));

const OPEN_TIMEOUT_MS = 3000;
const position = ({ id }: StretchRoutine) => {
  const index = BUILT_IN_ROUTINE_IDS.indexOf(id);
  return index < 0 ? BUILT_IN_ROUTINE_IDS.length : index;
};
let watching = false;

/** Blocked storage, or rows that never arrive, must not cost the user a warm-up. */
function loadBuiltIns(): void {
  void import('../../db/seedStretchRoutines.ts')
    .then(({ SEED_STRETCH_ROUTINES }) => SEED_STRETCH_ROUTINES)
    .catch((): readonly StretchRoutine[] => [])
    .then((routines) => {
      // Storage may have answered while the file was loading.
      if (useStretchStore.getState().status === 'ready') return;
      useStretchStore.setState({ status: routines.length > 0 ? 'ready' : 'unavailable', routines });
    });
}

function watch(): void {
  if (watching) return;
  watching = true;
  const timer = setTimeout(loadBuiltIns, OPEN_TIMEOUT_MS);
  liveQuery(() => db.stretchRoutines.toArray()).subscribe({
    next: (rows) => {
      if (rows.length === 0) return; // The first start is still filling the table.
      clearTimeout(timer);
      useStretchStore.setState({ status: 'ready', routines: rows.sort((a, b) => position(a) - position(b)) });
    },
    error: () => {
      clearTimeout(timer);
      loadBuiltIns();
    },
  });
}

/** Starts reading on first use, so the app's startup carries none of this. */
export function useStretches(): StretchState {
  useEffect(watch, []);
  return useStretchStore();
}
