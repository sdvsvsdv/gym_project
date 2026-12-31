import { BUILT_IN_EXERCISE_IDS } from './builtInExerciseIds.ts';
import { db, SCHEMA_VERSION } from './database.ts';
import type { AppSettings } from './types.ts';

export function defaultSettings(): AppSettings {
  return { id: 'app', voiceInputEnabled: true, darkMode: true, schemaVersion: SCHEMA_VERSION };
}

/** Opens the database and makes sure the settings row exists. Rejects when storage is blocked. */
export async function openDatabase(): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    if (!(await db.settings.get('app'))) await db.settings.add(defaultSettings());
  });
}

async function missingExerciseIds(): Promise<Set<string>> {
  const known = new Set(await db.exercises.toCollection().primaryKeys());
  return new Set(BUILT_IN_EXERCISE_IDS.filter((id) => !known.has(id)));
}

// Reference data hooks. Each must stay safe to run on every start:
// add only rows that are missing, and never overwrite what the user edited.
async function seedExercises() {
  if ((await missingExerciseIds()).size === 0) return;

  // Loaded before the transaction: IndexedDB would close it during the download.
  let library;
  try {
    library = (await import('./seedExercises.ts')).SEED_EXERCISES;
  } catch (error) {
    // Only on a first visit whose connection drops. Storage works, so the app must still open.
    console.warn('Exercise library not loaded yet', error);
    const retry = () => void seedExercises().catch((reason: unknown) => console.warn(reason));
    window.addEventListener('online', retry, { once: true });
    return;
  }
  await db.transaction('rw', db.exercises, async () => {
    const missing = await missingExerciseIds();
    await db.exercises.bulkAdd(library.filter(({ id }) => missing.has(id)));
  });
}
async function seedStretchRoutines() {} // task 1.6
async function seedEquipmentGuides() {} // task 2.3
async function seedSupplements() {} // task 2.4

/** Opens the database and fills in whatever is missing. Safe to call repeatedly. */
export async function ensureSeeded(): Promise<void> {
  await openDatabase();
  await seedExercises();
  await seedStretchRoutines();
  await seedEquipmentGuides();
  await seedSupplements();
}
