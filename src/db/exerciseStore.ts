import { liveQuery } from 'dexie';
import { create } from 'zustand';
import { BUILT_IN_EXERCISE_IDS } from './builtInExerciseIds.ts';
import { db } from './database.ts';
import type { Exercise } from './types.ts';

interface ExerciseState {
  /** `unavailable`: storage is blocked, so the built-in library is shown and nothing can be added. */
  status: 'loading' | 'ready' | 'unavailable';
  /** Custom exercises first, then the library in its curated order. */
  exercises: readonly Exercise[];
}

/** Live copy of the `exercises` table. Dexie stays the source of truth. */
export const useExercises = create<ExerciseState>(() => ({ status: 'loading', exercises: [] }));

const OPEN_TIMEOUT_MS = 3000;
const LIBRARY_ORDER = new Map(BUILT_IN_EXERCISE_IDS.map((id, index) => [id, index]));

/** `seeded` settles once the built-in rows are in place, so the list never appears half empty. */
export function watchExercises(seeded: Promise<void>): void {
  const useBuiltIns = () => {
    void import('./seedExercises.ts')
      .then(({ SEED_EXERCISES }) => SEED_EXERCISES)
      .catch((): readonly Exercise[] => [])
      .then((exercises) => {
        // Storage may have answered while the file was loading.
        if (useExercises.getState().status !== 'ready') useExercises.setState({ status: 'unavailable', exercises });
      });
  };
  const timer = setTimeout(useBuiltIns, OPEN_TIMEOUT_MS);
  seeded.then(
    () => {
      liveQuery(() => db.exercises.toArray()).subscribe({
        next: (rows) => {
          clearTimeout(timer);
          const position = ({ id }: Exercise) => LIBRARY_ORDER.get(id) ?? -1;
          useExercises.setState({
            status: 'ready',
            exercises: rows.sort((a, b) => position(a) - position(b)),
          });
        },
        error: useBuiltIns,
      });
    },
    () => {
      clearTimeout(timer);
      useBuiltIns();
    },
  );
}

/** Adds a custom exercise or replaces an earlier version of it. Built-in rows are refused. */
export async function saveCustomExercise(exercise: Exercise): Promise<void> {
  await db.transaction('rw', db.exercises, async () => {
    const existing = await db.exercises.get(exercise.id);
    if (existing && !existing.isCustom) throw new Error(`Built-in exercise: ${exercise.id}`);
    await db.exercises.put({ ...exercise, isCustom: true });
  });
}

export async function deleteCustomExercise(id: string): Promise<void> {
  await db.exercises.where('id').equals(id).filter(({ isCustom }) => isCustom === true).delete();
}
