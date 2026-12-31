import { db, SCHEMA_VERSION } from './database.ts';
import type { AppSettings } from './types.ts';

export function defaultSettings(): AppSettings {
  return { id: 'app', voiceInputEnabled: true, darkMode: true, schemaVersion: SCHEMA_VERSION };
}

// Reference data hooks, empty for now. Each must stay safe to run on every start:
// add only rows that are missing, and never overwrite what the user edited.
async function seedExercises() {} // task 1.1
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
