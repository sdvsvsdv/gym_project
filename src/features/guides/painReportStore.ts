import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { db } from '../../db/database.ts';
import type { PainReport } from '../../db/types.ts';
import { selectActive, useWorkouts, withdrawPainReports } from '../workout/workoutStore.ts';

/** Every pain report, open ones first, then the newest. `undefined` until they are read. */
export function usePainHistory(): readonly PainReport[] | undefined {
  const [reports, setReports] = useState<readonly PainReport[]>();
  useEffect(() => {
    const subscription = liveQuery(() => db.painReports.toArray()).subscribe({
      next: (rows) =>
        setReports(
          rows.sort((a, b) => Number(a.resolved ?? false) - Number(b.resolved ?? false) || b.date.localeCompare(a.date)),
        ),
      error: (error: unknown) => {
        console.warn(error);
        setReports([]);
      },
    });
    return () => subscription.unsubscribe();
  }, []);
  return reports;
}

/** The workout screen reads open reports only, so this also lifts or restores its stop. */
export const setPainResolved = (id: string, resolved: boolean) => db.painReports.update(id, { resolved });

/** Deletes a report. In the session in progress, the exercise loses its pain mark with its last open report. */
export async function deletePainReport({ id, date, relatedExerciseId }: PainReport): Promise<void> {
  const session = selectActive(useWorkouts.getState());
  if (
    session &&
    relatedExerciseId &&
    date >= session.date &&
    session.exercises.some(({ exerciseId }) => exerciseId === relatedExerciseId)
  ) {
    const others = await db.painReports
      .where('date')
      .aboveOrEqual(session.date)
      .filter((other) => other.id !== id && !other.resolved && other.relatedExerciseId === relatedExerciseId)
      .count();
    if (others === 0) return withdrawPainReports(session.id, relatedExerciseId, [id]);
  }
  await db.painReports.delete(id);
}
