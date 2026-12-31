import { liveQuery, type Subscription } from 'dexie';
import { useEffect, useState } from 'react';
import { countRows, type TableCounts } from '../../db/backup.ts';
import { db } from '../../db/database.ts';

export type DbOverview =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; counts: TableCounts; lastBackupAt?: string };

async function readOverview() {
  const [counts, settings] = await Promise.all([countRows(), db.settings.get('app')]);
  return { counts, lastBackupAt: settings?.lastBackupAt };
}

/** Live row counts and last backup date. `error` means the browser is blocking storage. */
export function useDbOverview(): DbOverview {
  const [overview, setOverview] = useState<DbOverview>({ status: 'loading' });

  useEffect(() => {
    let subscription: Subscription | undefined;
    let cancelled = false;
    const fail = () => {
      if (!cancelled) setOverview({ status: 'error' });
    };

    // Open explicitly: `liveQuery` stays silent when the database could not be opened.
    db.open().then(() => {
      if (cancelled) return;
      subscription = liveQuery(readOverview).subscribe({
        next: (data) => setOverview({ status: 'ready', ...data }),
        error: fail,
      });
    }, fail);

    return () => {
      cancelled = true;
      subscription?.unsubscribe();
    };
  }, []);

  return overview;
}
