import { BUILT_IN_EXERCISE_IDS } from './builtInExerciseIds.ts';
import { BUILT_IN_GUIDE_IDS } from './builtInGuideIds.ts';
import { BUILT_IN_ROUTINE_IDS } from './builtInRoutineIds.ts';
import { BUILT_IN_SUPPLEMENT_IDS } from './builtInSupplementIds.ts';
import { db, SCHEMA_VERSION, type TableRows } from './database.ts';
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

type SeededTable = 'exercises' | 'stretchRoutines' | 'equipmentGuides' | 'supplements';

async function missingIds(table: SeededTable, builtInIds: readonly string[]): Promise<Set<string>> {
  const known = new Set(await db.table(table).toCollection().primaryKeys());
  return new Set(builtInIds.filter((id) => !known.has(id)));
}

// Reference data hooks. Each must stay safe to run on every start:
// add only rows that are missing, and never overwrite what the user edited.
async function seedMissing<T extends SeededTable>(
  table: T,
  builtInIds: readonly string[],
  load: () => Promise<readonly TableRows[T][]>,
): Promise<void> {
  if ((await missingIds(table, builtInIds)).size === 0) return;

  // Loaded before the transaction: IndexedDB would close it during the download.
  let rows: readonly TableRows[T][];
  try {
    rows = await load();
  } catch (error) {
    // Only on a first visit whose connection drops. Storage works, so the app must still open.
    console.warn(`Built-in ${table} not loaded yet`, error);
    const retry = () => void seedMissing(table, builtInIds, load).catch((reason: unknown) => console.warn(reason));
    window.addEventListener('online', retry, { once: true });
    return;
  }
  await db.transaction('rw', db.table(table), async () => {
    const missing = await missingIds(table, builtInIds);
    await db.table(table).bulkAdd(rows.filter(({ id }) => missing.has(id)));
  });
}

const seedExercises = () =>
  seedMissing('exercises', BUILT_IN_EXERCISE_IDS, async () => (await import('./seedExercises.ts')).SEED_EXERCISES);
const seedStretchRoutines = () =>
  seedMissing(
    'stretchRoutines',
    BUILT_IN_ROUTINE_IDS,
    async () => (await import('./seedStretchRoutines.ts')).SEED_STRETCH_ROUTINES,
  );
const seedEquipmentGuides = () =>
  seedMissing(
    'equipmentGuides',
    BUILT_IN_GUIDE_IDS,
    async () => (await import('./seedEquipmentGuides.ts')).SEED_EQUIPMENT_GUIDES,
  );
const seedSupplements = () =>
  seedMissing(
    'supplements',
    BUILT_IN_SUPPLEMENT_IDS,
    async () => (await import('./seedSupplements.ts')).SEED_SUPPLEMENTS,
  );

/** Opens the database and fills in whatever is missing. Safe to call repeatedly. */
export async function ensureSeeded(): Promise<void> {
  await openDatabase();
  await seedExercises();
  // Extras: trouble with them must not hide the exercise library, which waits for this function.
  await seedStretchRoutines().catch((error: unknown) => console.warn(error));
  await seedEquipmentGuides().catch((error: unknown) => console.warn(error));
  await seedSupplements().catch((error: unknown) => console.warn(error));
}
