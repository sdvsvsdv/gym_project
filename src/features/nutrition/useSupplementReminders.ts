import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { db } from '../../db/database.ts';
import { useProfile } from '../../db/profileStore.ts';
import type { SupplementItem, SupplementLog } from '../../db/types.ts';
import { clockOf } from '../../engine/nutritionEngine.ts';
import {
  buildDailySupplementSchedule,
  pickReminder,
  scheduleDate,
  type SupplementReminder,
} from '../../engine/supplementSchedule.ts';
import { addDays } from '../../utils/dates.ts';
import { useToday } from '../../utils/useToday.ts';
import { DEFAULT_BEDTIME } from './nutritionStore.ts';
import { useNow } from './parts.tsx';
import { useAppSettings } from './scheduleStore.ts';

interface Rows {
  stack: readonly SupplementItem[];
  logs: readonly SupplementLog[];
}

/** What to be reminded of right now, checked again every half minute while the app is open. */
export function useSupplementReminders(): SupplementReminder | undefined {
  const today = useToday();
  const now = useNow();
  const settings = useAppSettings();
  const bedtimeHour = useProfile((state) => state.profile?.bedtimeHour ?? DEFAULT_BEDTIME);
  const [rows, setRows] = useState<Rows>();

  useEffect(() => {
    const subscription = liveQuery(async () => {
      const [supplements, logs] = await Promise.all([
        db.supplements.toArray(),
        // Yesterday too: its list stays open until after bedtime.
        db.supplementLogs.where('date').aboveOrEqual(addDays(today, -1)).toArray(),
      ]);
      return { stack: supplements.filter((item) => item.isActiveInStack), logs };
    }).subscribe({ next: setRows, error: () => setRows(undefined) });
    return () => subscription.unsubscribe();
  }, [today]);

  if (!rows || !settings || rows.stack.length === 0) return undefined;
  const { slotTimes, snoozedUntil } = settings.supplementSchedulePrefs ?? {};
  const date = scheduleDate(now, bedtimeHour, slotTimes);
  const schedule = buildDailySupplementSchedule(
    rows.stack,
    rows.logs.filter((log) => log.date === date),
    clockOf(now).time,
    bedtimeHour,
    slotTimes,
  );
  return pickReminder(schedule, date, now, snoozedUntil);
}
