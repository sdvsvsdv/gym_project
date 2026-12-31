import type { AttendanceEntry, ISODate } from '../db/types.ts';
import { addDays, weekdayOf } from '../utils/dates.ts';

export type AttendanceStatus = AttendanceEntry['status'];

export interface AttendanceDay {
  date: ISODate;
  weekdayAr: string;
  /** `scheduled`: today is a training day and is still open. `unlogged`: nothing was recorded. */
  mark: AttendanceStatus | 'scheduled' | 'unlogged';
  isToday: boolean;
}

export interface AttendanceStats {
  /** Oldest day first, today last. */
  week: AttendanceDay[];
  /** Trained days in a row. Rest days do not add to it and do not break it. */
  streak: number;
  /** The last 30 days, today included. */
  month: Record<AttendanceStatus, number>;
}

const WEEKDAYS_SHORT = ['أحد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت'];

/** A full week without training ends the streak, however many of its days were planned rest. */
const MAX_DAYS_BETWEEN_SESSIONS = 7;

function trainingStreak(
  byDate: ReadonlyMap<ISODate, AttendanceEntry>,
  preferredDays: readonly number[],
  todayDate: ISODate,
): number {
  let streak = 0;
  let daysOff = 0;
  for (let date = todayDate; daysOff < MAX_DAYS_BETWEEN_SESSIONS; date = addDays(date, -1)) {
    const status = byDate.get(date)?.status;
    if (status === 'trained') {
      streak += 1;
      daysOff = 0;
      continue;
    }
    // Only a day that was meant for training can break the streak, and today is not over yet.
    const wasSkipped = status === 'missed' || (status === undefined && date !== todayDate);
    if (wasSkipped && preferredDays.includes(weekdayOf(date))) break;
    daysOff += 1;
  }
  return streak;
}

export function computeAttendanceStats(
  entries: readonly AttendanceEntry[],
  preferredDays: readonly number[],
  todayDate: ISODate,
): AttendanceStats {
  const byDate = new Map(entries.map((entry) => [entry.date, entry]));

  const week = Array.from({ length: 7 }, (_, i): AttendanceDay => {
    const date = addDays(todayDate, i - 6);
    const isToday = date === todayDate;
    const weekday = weekdayOf(date);
    const open = isToday && preferredDays.includes(weekday) ? 'scheduled' : 'unlogged';
    return { date, weekdayAr: WEEKDAYS_SHORT[weekday]!, mark: byDate.get(date)?.status ?? open, isToday };
  });

  const month = { trained: 0, rest: 0, missed: 0, active_recovery: 0 };
  const monthStart = addDays(todayDate, -29);
  for (const { date, status } of byDate.values()) {
    if (date >= monthStart && date <= todayDate) month[status] += 1;
  }

  return { week, streak: trainingStreak(byDate, preferredDays, todayDate), month };
}

/** Fields to change. `undefined` clears an optional one. */
export type AttendanceChanges = { [K in keyof Omit<AttendanceEntry, 'date'>]?: AttendanceEntry[K] | undefined };

/** Applies changes to a day. Reason and plan belong to a missed day, so any other status drops them. */
export function mergeAttendance(
  date: ISODate,
  existing: AttendanceEntry | undefined,
  changes: AttendanceChanges,
): AttendanceEntry {
  const status = changes.status ?? existing?.status;
  if (!status) throw new Error(`A status is required to log ${date}`);
  const merged: AttendanceChanges = { ...existing, ...changes };
  if (status !== 'missed') {
    delete merged.missReason;
    delete merged.rescheduleChoice;
  }
  const kept = Object.entries(merged).filter(([, value]) => value !== undefined && value !== '');
  return { ...Object.fromEntries(kept), date, status };
}
