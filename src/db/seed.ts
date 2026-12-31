import { db, SCHEMA_VERSION } from './database.ts';
import { SEED_EXERCISES } from './seedExercises.ts';
import type { AppSettings } from './types.ts';

export function defaultSettings(): AppSettings {
  return { id: 'app', voiceInputEnabled: true, darkMode: true, schemaVersion: SCHEMA_VERSION };
}

// Reference data hooks. Each must stay safe to run on every start:
// add only rows that are missing, and never overwrite what the user edited.
async function seedExercises() {
  const known = new Set(await db.exercises.toCollection().primaryKeys());
  await db.exercises.bulkAdd(SEED_EXERCISES.filter(({ id }) => !known.has(id)));
}
async function seedStretchRoutines() {} // task 1.6
async function seedEquipmentGuides() {} // task 2.3
async function seedSupplements() {} // task 2.4

/** Opens the database and fills in whatever is missing. Safe to call repeatedly. */
export async function ensureSeeded(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    if (!(await db.settings.get('app'))) await db.settings.add(defaultSettings());
    await seedExercises();
    await seedStretchRoutines();
    await seedEquipmentGuides();
    await seedSupplements();
  });
}
