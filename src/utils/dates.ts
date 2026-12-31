import type { ISODate } from '../db/types.ts';

/** Calendar date on the user's clock. `toISOString()` would give the UTC day instead. */
export function toISODate(date: Date): ISODate {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

// Day arithmetic runs in UTC, where every day has 24 hours. Local time skips or repeats an hour
// when the clocks change, which would drop or double a day.
const utcTime = (date: ISODate) => Date.parse(`${date}T00:00:00Z`);

export function addDays(date: ISODate, days: number): ISODate {
  return new Date(utcTime(date) + days * 86_400_000).toISOString().slice(0, 10);
}

/** 0 is Sunday, as in `UserProfile.preferredDays`. */
export function weekdayOf(date: ISODate): number {
  return new Date(utcTime(date)).getUTCDay();
}

const dayFormat = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', timeZone: 'UTC' });

/** Day and month only: `30 ديسمبر`. */
export function formatDay(date: ISODate): string {
  return dayFormat.format(utcTime(date));
}

const dateTimeFormat = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatDateTime(timestamp: string): string {
  return dateTimeFormat.format(new Date(timestamp));
}
