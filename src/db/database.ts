import Dexie, { type Table } from 'dexie';
import type {
  AICacheEntry,
  AppSettings,
  AttendanceEntry,
  CoachMessage,
  EquipmentGuide,
  Exercise,
  HiddenIntakeLog,
  PainReport,
  StretchRoutine,
  SupplementItem,
  SupplementLog,
  TrainingProgram,
  TweakExperiment,
  UserProfile,
  WorkoutLog,
} from './types.ts';

/** Row type of every table. Backup, restore and validation all follow this map. */
export interface TableRows {
  profile: UserProfile;
  exercises: Exercise;
  programs: TrainingProgram;
  workoutLogs: WorkoutLog;
  tweakExperiments: TweakExperiment;
  attendanceLog: AttendanceEntry;
  supplements: SupplementItem;
  supplementLogs: SupplementLog;
  hiddenIntakeLogs: HiddenIntakeLog;
  painReports: PainReport;
  equipmentGuides: EquipmentGuide;
  stretchRoutines: StretchRoutine;
  coachMessages: CoachMessage;
  aiCache: AICacheEntry;
  settings: AppSettings;
}

export type TableName = keyof TableRows;

/** Current database version. Also stamped on backups to judge compatibility. */
export const SCHEMA_VERSION = 1;

// First entry is the primary key, `*` marks a multi-entry index.
// Never list a boolean: IndexedDB cannot index it (see DATA_SCHEMA.md section 2).
const V1_STORES: Record<TableName, string> = {
  profile: 'id',
  exercises: 'id, nameEn, nameAr, movementPattern, big3Family, *primaryMuscles, *equipment',
  programs: 'id, name',
  workoutLogs: 'id, date, programDayId, startedAt',
  tweakExperiments: 'id, exerciseId, date',
  attendanceLog: 'date',
  supplements: 'id',
  supplementLogs: 'id, date, supplementId',
  hiddenIntakeLogs: 'id, date, category',
  painReports: 'id, date, area',
  equipmentGuides: 'id',
  stretchRoutines: 'id',
  coachMessages: 'id, createdAt',
  aiCache: 'cacheKey, expiresAt',
  settings: 'id',
};

export const TABLE_NAMES = Object.keys(V1_STORES) as TableName[];

export const db = new Dexie('el_coach_db') as Dexie & {
  [K in TableName]: Table<TableRows[K], string>;
};

db.version(1).stores(V1_STORES);

// Upgrading the schema later:
//   1. Never edit a version that has shipped. Add a new one below it, listing only
//      the tables whose indexes change (`null` drops a table):
//        db.version(2)
//          .stores({ workoutLogs: 'id, date, programDayId, startedAt, programId' })
//          .upgrade((tx) => tx.table('workoutLogs').toCollection().modify((log) => { ... }));
//   2. Bump SCHEMA_VERSION to match.
//   3. Teach `parseBackup` in backup.ts to lift version 1 files to the new shape.
// A new optional field without an index needs none of this.
