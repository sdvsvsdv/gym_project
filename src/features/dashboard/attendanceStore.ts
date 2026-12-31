import { liveQuery } from 'dexie';
import { create } from 'zustand';
import { db } from '../../db/database.ts';
import type { AttendanceEntry, ISODate } from '../../db/types.ts';
import { mergeAttendance, type AttendanceChanges } from '../../engine/attendance.ts';

interface AttendanceState {
  /** `unavailable`: storage is blocked or silent, so nothing can be logged. */
  status: 'loading' | 'ready' | 'unavailable';
  /** Every logged day, oldest first. One small row a day, so there is no need to load a range. */
  entries: readonly AttendanceEntry[];
}

/** Live copy of the `attendanceLog` table. Dexie stays the source of truth: write with `logDay`. */
export const useAttendance = create<AttendanceState>(() => ({ status: 'loading', entries: [] }));

const OPEN_TIMEOUT_MS = 3000;

export function watchAttendance(databaseReady: Promise<void>): void {
  const giveUp = () => useAttendance.setState({ status: 'unavailable' });
  const timer = setTimeout(giveUp, OPEN_TIMEOUT_MS);
  databaseReady.then(
    () => {
      liveQuery(() => db.attendanceLog.orderBy('date').toArray()).subscribe({
        next: (entries) => {
          clearTimeout(timer);
          useAttendance.setState({ status: 'ready', entries });
        },
        error: giveUp,
      });
    },
    () => {
      clearTimeout(timer);
      giveUp();
    },
  );
}

/** Changes a day, or logs it for the first time (which needs a status). */
export async function logDay(date: ISODate, changes: AttendanceChanges): Promise<void> {
  // One transaction, so two quick taps cannot overwrite each other.
  await db.transaction('rw', db.attendanceLog, async () => {
    await db.attendanceLog.put(mergeAttendance(date, await db.attendanceLog.get(date), changes));
  });
}

export async function clearDay(date: ISODate): Promise<void> {
  await db.attendanceLog.delete(date);
}
