import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { db } from '../../db/database.ts';
import { defaultSettings } from '../../db/seed.ts';
import type { AppSettings, ISODate, SupplementSchedulePrefs } from '../../db/types.ts';
import { pruneByDate, reminderKey, shouldNotify, SNOOZE_MINUTES } from '../../engine/supplementSchedule.ts';

/** Live settings row. `undefined` for the first few milliseconds, the defaults when storage is blocked. */
export function useAppSettings(): AppSettings | undefined {
  const [settings, setSettings] = useState<AppSettings>();
  useEffect(() => {
    const subscription = liveQuery(() => db.settings.get('app')).subscribe({
      next: (row) => setSettings(row ?? defaultSettings()),
      error: () => setSettings(defaultSettings()),
    });
    return () => subscription.unsubscribe();
  }, []);
  return settings;
}

/** Reads and writes in one transaction, so two open tabs never undo each other. */
async function changePrefs(change: (prefs: SupplementSchedulePrefs) => SupplementSchedulePrefs | undefined) {
  return db.transaction('rw', db.settings, async () => {
    const prefs = (await db.settings.get('app'))?.supplementSchedulePrefs ?? {};
    const next = change(prefs);
    if (next) await db.settings.update('app', { supplementSchedulePrefs: next });
    return next !== undefined;
  });
}

export const saveSlotTimes = (slotTimes: SupplementSchedulePrefs['slotTimes']) =>
  changePrefs((prefs) => ({ ...prefs, slotTimes }));

export const setNotificationsEnabled = (notificationsEnabled: boolean) =>
  changePrefs((prefs) => ({ ...prefs, notificationsEnabled }));

export function snoozeSlots(date: ISODate, slotKeys: readonly string[]) {
  const until = new Date(Date.now() + SNOOZE_MINUTES * 60_000).toISOString();
  return changePrefs((prefs) => ({
    ...prefs,
    snoozedUntil: {
      ...pruneByDate(prefs.snoozedUntil, date),
      ...Object.fromEntries(slotKeys.map((key) => [reminderKey(date, key), until])),
    },
  }));
}

/** `true` for the one caller that may show this notification, across tabs and reloads. */
export const claimNotification = (date: ISODate, slotKey: string) =>
  changePrefs((prefs) => {
    const key = reminderKey(date, slotKey);
    if (!prefs.notificationsEnabled || !shouldNotify(key, prefs.notifiedAt, prefs.snoozedUntil)) return undefined;
    return { ...prefs, notifiedAt: { ...pruneByDate(prefs.notifiedAt, date), [key]: new Date().toISOString() } };
  });
