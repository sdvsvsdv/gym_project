import { liveQuery } from 'dexie';
import { create } from 'zustand';
import { db } from './database.ts';
import { SEED_EXERCISES } from './seedExercises.ts';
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
const LIBRARY_ORDER = new Map(SEED_EXERCISES.map(({ id }, index) => [id, index]));

export function watchExercises(databaseReady: Promise<void>): void {
  const useBuiltIns = () => useExercises.setState({ status: 'unavailable', exercises: SEED_EXERCISES });
  const timer = setTimeout(useBuiltIns, OPEN_TIMEOUT_MS);
  databaseReady.then(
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
