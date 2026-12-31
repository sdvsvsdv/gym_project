import { toISODate } from '../utils/dates.ts';
import { InvalidValue, plainObject, timestamp } from '../utils/parse.ts';
import { db, SCHEMA_VERSION, TABLE_NAMES, type TableName, type TableRows } from './database.ts';
import { ROW_PARSERS } from './rowParsers.ts';
import { defaultSettings } from './seed.ts';
import { TABLE_LABELS } from './tableLabels.ts';
import type { AppSettings, ISOTimestamp } from './types.ts';

const APP_ID = 'el-coach';

export interface Backup {
  app: typeof APP_ID;
  schemaVersion: number;
  exportedAt: ISOTimestamp;
  tables: { [K in TableName]: TableRows[K][] };
}

export type TableCounts = Record<TableName, number>;

/** `message` is Egyptian Arabic, ready to show to the user. */
export class BackupError extends Error {}

export async function countRows(): Promise<TableCounts> {
  const counts = await Promise.all(TABLE_NAMES.map((name) => db.table(name).count()));
  return Object.fromEntries(TABLE_NAMES.map((name, i) => [name, counts[i]])) as TableCounts;
}

// --- Export ---

/** `includeSecrets` adds the personal API key and the invite token. */
export async function createBackup({ includeSecrets = false } = {}): Promise<Backup> {
  const exportedAt = new Date().toISOString();
  // One transaction, so the file is a single consistent moment.
  const rows = await db.transaction('r', db.tables, () =>
    Promise.all(TABLE_NAMES.map((name) => db.table(name).toArray())),
  );
  const tables = Object.fromEntries(TABLE_NAMES.map((name, i) => [name, rows[i]])) as Backup['tables'];
  tables.settings = tables.settings.map(({ byokApiKey, aiInviteToken, ...rest }) => ({
    ...rest,
    ...(includeSecrets && byokApiKey ? { byokApiKey } : {}),
    ...(includeSecrets && aiInviteToken ? { aiInviteToken } : {}),
    lastBackupAt: exportedAt,
  }));
  return { app: APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt, tables };
}

/** Downloads a backup file and records when it was made. */
export async function exportBackup(options?: { includeSecrets?: boolean }): Promise<void> {
  const backup = await createBackup(options);
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(backup)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `el-coach-backup-${toISODate(new Date(backup.exportedAt))}.json`;
  link.click();
  // Safari still reads the URL after `click()` returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  await db.settings.update('app', { lastBackupAt: backup.exportedAt });
}

// --- Import ---

function parseRows(name: TableName, value: unknown): unknown[] {
  const label = TABLE_LABELS[name];
  if (!Array.isArray(value)) {
    throw new BackupError(`النسخة دي ناقصها جدول «${label}»، فمش هينفع نسترجعها.`);
  }
  const keyName = db.table(name).schema.primKey.name;
  const seen = new Set<unknown>();
  return value.map((raw: unknown, index) => {
    try {
      const row = ROW_PARSERS[name](raw);
      const rowKey = (row as unknown as Record<string, unknown>)[keyName];
      if (seen.has(rowKey)) throw new InvalidValue();
      seen.add(rowKey);
      return row;
    } catch (error) {
      if (!(error instanceof InvalidValue)) throw error;
      throw new BackupError(`فيه بيانات بايظة في جدول «${label}»، سجل رقم ${index + 1}.`);
    }
  });
}

/** Checks a whole file without touching the database. Throws `BackupError` on any problem. */
export function parseBackup(json: string): Backup {
  let data: Record<string, unknown>;
  try {
    data = plainObject(JSON.parse(json));
  } catch {
    throw new BackupError('الملف ده بايظ أو مش ملف JSON. اختار ملف النسخة الاحتياطية نفسه.');
  }
  const { app, schemaVersion, exportedAt, tables } = data;
  if (app !== APP_ID) throw new BackupError('الملف ده مش نسخة احتياطية من الكوتش.');
  if (typeof schemaVersion !== 'number' || !Number.isInteger(schemaVersion) || schemaVersion < 1) {
    throw new BackupError('رقم إصدار النسخة دي مش مظبوط، فمش هينفع نسترجعها.');
  }
  if (schemaVersion > SCHEMA_VERSION) {
    throw new BackupError('النسخة دي معمولة بإصدار أحدث من التطبيق. حدّث التطبيق وجرّب تاني.');
  }
  // When SCHEMA_VERSION grows, lift older files to the current shape here.

  let date: ISOTimestamp;
  let source: Record<string, unknown>;
  try {
    date = timestamp(exportedAt);
    source = plainObject(tables);
  } catch {
    throw new BackupError('النسخة دي ناقصة أو متعدّل فيها، فمش هينفع نسترجعها.');
  }
  if (Object.keys(source).some((name) => !Object.hasOwn(ROW_PARSERS, name))) {
    throw new BackupError('النسخة دي فيها جداول التطبيق مايعرفهاش، فمش هينفع نسترجعها.');
  }
  return {
    app: APP_ID,
    schemaVersion,
    exportedAt: date,
    tables: Object.fromEntries(
      TABLE_NAMES.map((name) => [name, parseRows(name, source[name])]),
    ) as Backup['tables'],
  };
}

export function hasSecrets(backup: Backup): boolean {
  const settings = backup.tables.settings[0];
  return Boolean(settings?.byokApiKey || settings?.aiInviteToken);
}

function mergeSettings(incoming: AppSettings | undefined, local: AppSettings | undefined): AppSettings {
  const merged = { ...(incoming ?? local ?? defaultSettings()), schemaVersion: SCHEMA_VERSION };
  if (!merged.byokApiKey && local?.byokApiKey) {
    // A key only works with its own provider, so the two are kept together.
    merged.byokApiKey = local.byokApiKey;
    merged.byokProvider = local.byokProvider;
  }
  if (!merged.aiInviteToken && local?.aiInviteToken) {
    // Same here: the token must never be sent to a server that came from someone else's file.
    merged.aiInviteToken = local.aiInviteToken;
    merged.aiProxyUrl = local.aiProxyUrl;
  }
  return merged;
}

/** Replaces all local data. A failure at any row rolls everything back. */
export async function restoreBackup({ tables }: Backup): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const settings = mergeSettings(tables.settings[0], await db.settings.get('app'));
    const rows = { ...tables, settings: [settings] };
    for (const name of TABLE_NAMES) {
      await db.table(name).clear();
      await db.table(name).bulkAdd(rows[name]);
    }
  });
}
