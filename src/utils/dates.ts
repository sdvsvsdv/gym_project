import type { ISODate } from '../db/types.ts';

/** Calendar date on the user's clock. `toISOString()` would give the UTC day instead. */
export function toISODate(date: Date): ISODate {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

const dateTimeFormat = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatDateTime(timestamp: string): string {
  return dateTimeFormat.format(new Date(timestamp));
}
