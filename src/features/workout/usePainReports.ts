import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { db } from '../../db/database.ts';
import type { ISODate, PainReport } from '../../db/types.ts';

/** Unresolved reports since `date`. `undefined` until they are read, so a stop is never missed. */
export function usePainReports(date: ISODate | undefined): readonly PainReport[] | undefined {
  const [reports, setReports] = useState<readonly PainReport[]>();
  useEffect(() => {
    if (!date) return;
    const subscription = liveQuery(() =>
      db.painReports.where('date').aboveOrEqual(date).filter(({ resolved }) => !resolved).toArray(),
    ).subscribe({
      next: setReports,
      error: (error: unknown) => {
        console.warn(error);
        setReports([]);
      },
    });
    return () => subscription.unsubscribe();
  }, [date]);
  return reports;
}
