import { liveQuery } from 'dexie';
import { useMemo } from 'react';
import { create } from 'zustand';
import { db } from '../../db/database.ts';
import type { Exercise, TweakExperiment } from '../../db/types.ts';
import {
  buildSweetSpotSnapshot,
  buildTweakQueue,
  rowsToUnlock,
  withTweaksSnapshot,
  type TweakQueue,
} from '../../engine/tweakQueue.ts';
import { editPrefs, isActive, readSweetSpots, useWorkouts } from '../workout/workoutStore.ts';

interface TweakState {
  /** `unavailable`: storage is blocked or silent, so nothing can be logged. */
  status: 'loading' | 'ready' | 'unavailable';
  experiments: readonly TweakExperiment[];
}

/** Live copy of the `tweakExperiments` table. Dexie stays the source of truth: write with the functions below. */
export const useTweaks = create<TweakState>(() => ({ status: 'loading', experiments: [] }));

const OPEN_TIMEOUT_MS = 3000;

export function watchTweaks(databaseReady: Promise<void>): void {
  const giveUp = () => useTweaks.setState({ status: 'unavailable' });
  const timer = setTimeout(giveUp, OPEN_TIMEOUT_MS);
  databaseReady.then(
    () => {
      liveQuery(() => db.tweakExperiments.toArray()).subscribe({
        next: (experiments) => {
          clearTimeout(timer);
          useTweaks.setState({ status: 'ready', experiments });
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

export function useTweakQueue(exercise: Exercise): TweakQueue {
  const experiments = useTweaks((state) => state.experiments);
  const skipped = useWorkouts((state) => state.prefs.skippedTweakKnobs?.[exercise.id]);
  return useMemo(() => buildTweakQueue(exercise, experiments, skipped), [exercise, experiments, skipped]);
}

export function useSweetSpots(exerciseId: string): Record<string, string> {
  const experiments = useTweaks((state) => state.experiments);
  return useMemo(() => buildSweetSpotSnapshot(experiments, exerciseId), [experiments, exerciseId]);
}

// Writes resolve to `false` when nothing was saved. The screen that asked shows it, since a message
// behind an open sheet would not be seen.

async function attempt(write: () => Promise<void>): Promise<boolean> {
  try {
    await write();
    return true;
  } catch (error) {
    console.warn(error);
    return false;
  }
}

/** Runs a change, then brings the exercise's card in the session in progress up to date with it. */
const change = (exerciseId: string, edit: () => Promise<void>) =>
  attempt(() =>
    db.transaction('rw', db.tweakExperiments, db.workoutLogs, async () => {
      await edit();
      const log = await db.workoutLogs.filter(isActive).first();
      if (!log?.exercises.some((logged) => logged.exerciseId === exerciseId)) return;
      const snapshot = await readSweetSpots(exerciseId);
      await db.workoutLogs.put({
        ...log,
        exercises: log.exercises.map((logged) =>
          logged.exerciseId === exerciseId ? withTweaksSnapshot(logged, snapshot) : logged,
        ),
      });
    }),
  );

/** Writes a row. A new sweet spot takes the star from the earlier one of the same exercise and knob. */
async function putExperiment(experiment: TweakExperiment): Promise<void> {
  if (experiment.isSweetSpot) {
    const rows = await db.tweakExperiments.where('exerciseId').equals(experiment.exerciseId).toArray();
    await db.tweakExperiments.bulkPut(rowsToUnlock(rows, experiment));
  }
  await db.tweakExperiments.put(experiment);
}

/** Adds a test, or replaces it when its id is already saved. */
export const saveExperiment = (experiment: TweakExperiment) =>
  change(experiment.exerciseId, () => putExperiment(experiment));

export const setSweetSpot = ({ id, exerciseId }: TweakExperiment, isSweetSpot: boolean) =>
  change(exerciseId, async () => {
    const stored = await db.tweakExperiments.get(id);
    if (!stored) throw new Error(`Unknown experiment ${id}`);
    await putExperiment({ ...stored, isSweetSpot });
  });

export const deleteExperiment = ({ id, exerciseId }: TweakExperiment) =>
  change(exerciseId, () => db.tweakExperiments.delete(id));

const editSkipped = (exerciseId: string, edit: (keys: string[]) => string[]) =>
  attempt(() =>
    editPrefs((prefs) => {
      const { [exerciseId]: keys = [], ...others } = prefs.skippedTweakKnobs ?? {};
      const edited = edit(keys);
      return { ...prefs, skippedTweakKnobs: edited.length > 0 ? { ...others, [exerciseId]: edited } : others };
    }),
  );

export const skipKnob = (exerciseId: string, knobKey: string) =>
  editSkipped(exerciseId, (keys) => [...new Set([...keys, knobKey])]);

export const unskipKnob = (exerciseId: string, knobKey: string) =>
  editSkipped(exerciseId, (keys) => keys.filter((key) => key !== knobKey));
