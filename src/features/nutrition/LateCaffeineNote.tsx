import { liveQuery } from 'dexie';
import { ChevronLeft, Coffee } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../../db/database.ts';
import { useProfile } from '../../db/profileStore.ts';
import { caffeineEntries, caffeineSinceCutoff, type CaffeineEntry } from '../../engine/nutritionEngine.ts';
import { addDays } from '../../utils/dates.ts';
import { useToday } from '../../utils/useToday.ts';
import { amount } from './labels.ts';
import { DEFAULT_BEDTIME } from './nutritionStore.ts';
import { useNow } from './parts.tsx';

/** One amber line on the home screen, only on an evening with caffeine after the cutoff. */
export function LateCaffeineNote() {
  const today = useToday();
  const now = useNow();
  const bedtimeHour = useProfile((state) => state.profile?.bedtimeHour ?? DEFAULT_BEDTIME);
  const [entries, setEntries] = useState<readonly CaffeineEntry[]>([]);

  useEffect(() => {
    // Yesterday too: the night may have started before midnight.
    const since = addDays(today, -1);
    const subscription = liveQuery(() =>
      Promise.all([
        db.hiddenIntakeLogs.where('date').aboveOrEqual(since).toArray(),
        db.supplementLogs.where('date').aboveOrEqual(since).toArray(),
      ]),
    ).subscribe({
      next: ([hidden, supplements]) => setEntries(caffeineEntries(hidden, supplements)),
      error: () => setEntries([]), // The dashboard already says when storage is blocked.
    });
    return () => subscription.unsubscribe();
  }, [today]);

  const mg = caffeineSinceCutoff(entries, now, bedtimeHour);
  if (mg === 0) return null;
  return (
    <Link
      to="/nutrition?tab=intake"
      data-late-caffeine={mg}
      className="flex min-h-11 items-center gap-2 rounded-2xl border border-caution/40 bg-caution/10 px-4 py-2 text-sm leading-relaxed"
    >
      <Coffee aria-hidden className="size-5 shrink-0 text-caution" />
      <span className="min-w-0 flex-1">خدت {amount(mg, 'mg')} كافيين قريب من نومك. اشرب مية وهدّي بدري النهارده.</span>
      <ChevronLeft aria-hidden className="size-4 shrink-0 text-ink-muted" />
    </Link>
  );
}
