import { liveQuery } from 'dexie';
import { create } from 'zustand';
import type { Notice } from '../../components/Toast.tsx';
import { db } from '../../db/database.ts';
import type {
  Exercise,
  LoggedExercise,
  LoggedSet,
  PainArea,
  PainReport,
  ProgramDay,
  ProgramExerciseSlot,
  TrainingProgram,
  UserProfile,
  WorkoutLog,
  WorkoutPrefs,
} from '../../db/types.ts';
import { isPainRedFlag } from '../../engine/coachRules.ts';
import { plannedSets, repBounds } from '../../engine/programSchedule.ts';
import {
  applySwapToProgram,
  swapInSession,
  swapRootId,
  withoutPreferredSwap,
  withPreferredSwap,
  type SwapReason,
} from '../../engine/swapEngine.ts';
import { buildSweetSpotSnapshot, withTweaksSnapshot } from '../../engine/tweakQueue.ts';
import {
  isCompleted,
  lastPerformance,
  mergeSet,
  reference1RM,
  sessionEnd,
  withoutPlannedSets,
  type SetChanges,
} from '../../engine/workoutMath.ts';
import { toISODate } from '../../utils/dates.ts';
import { logDay } from '../dashboard/attendanceStore.ts';

export const DEFAULT_PREFS: WorkoutPrefs = {
  restSec: 120,
  autoRest: true,
  sound: true,
  keepAwake: false,
  effortScale: 'rpe',
};

interface WorkoutState {
  /** `unavailable`: storage is blocked or silent, so nothing can be logged. */
  status: 'loading' | 'ready' | 'unavailable';
  /** Every session, newest first. The one in progress has no `endedAt`. */
  logs: readonly WorkoutLog[];
  prefs: WorkoutPrefs;
  /** Result of the last action, shown by whichever workout screen is open. */
  notice: Notice | null;
}

/** Live copy of the `workoutLogs` table. Dexie stays the source of truth: write with the functions below. */
export const useWorkouts = create<WorkoutState>(() => ({
  status: 'loading',
  logs: [],
  prefs: DEFAULT_PREFS,
  notice: null,
}));

export const isActive = (log: WorkoutLog) => log.endedAt === undefined;
export const selectActive = ({ logs }: WorkoutState) => logs.find(isActive);
export const setNotice = (notice: Notice | null) => useWorkouts.setState({ notice });
export const clearNotice = () => setNotice(null);

const OPEN_TIMEOUT_MS = 3000;

export function watchWorkouts(databaseReady: Promise<void>): void {
  const giveUp = () => useWorkouts.setState({ status: 'unavailable' });
  const timer = setTimeout(giveUp, OPEN_TIMEOUT_MS);
  databaseReady.then(
    () => {
      liveQuery(() => db.workoutLogs.orderBy('startedAt').reverse().toArray()).subscribe({
        next: (logs) => {
          clearTimeout(timer);
          useWorkouts.setState({ status: 'ready', logs });
        },
        error: giveUp,
      });
      liveQuery(() => db.settings.get('app')).subscribe({
        next: (settings) => useWorkouts.setState({ prefs: settings?.workoutPrefs ?? DEFAULT_PREFS }),
        error: (error: unknown) => console.warn(error),
      });
    },
    () => {
      clearTimeout(timer);
      giveUp();
    },
  );
}

/** Runs one write. A failure becomes a message on screen, and `undefined` here. */
async function attempt<T>(write: () => Promise<T>): Promise<T | undefined> {
  try {
    return await write();
  } catch (error) {
    console.warn(error);
    setNotice({ kind: 'error', text: 'آخر حاجة عملتها ماتحفظتش. جرّب تاني.' });
    return undefined;
  }
}

/** `change` receives the stored preferences, so two quick changes cannot undo each other. */
export const editPrefs = (change: (prefs: WorkoutPrefs) => WorkoutPrefs) =>
  db.transaction('rw', db.settings, async () => {
    const settings = await db.settings.get('app');
    await db.settings.update('app', { workoutPrefs: change(settings?.workoutPrefs ?? DEFAULT_PREFS) });
  });

export const savePrefs = (changes: Partial<WorkoutPrefs>) =>
  attempt(() => editPrefs((prefs) => ({ ...prefs, ...changes })));

export const forgetPreferredSwap = (originalId: string) =>
  attempt(() =>
    editPrefs((prefs) => ({ ...prefs, preferredSwaps: withoutPreferredSwap(prefs.preferredSwaps, originalId) })),
  );

// --- Session ---

const newSet = (from?: Pick<LoggedSet, 'weight' | 'reps'>): LoggedSet => ({
  setId: crypto.randomUUID(),
  weight: from?.weight ?? 0,
  reps: from?.reps ?? 0,
});

/** Starts a session, or returns the one already in progress. Resolves to its id. */
async function openSession(
  fill: () => Promise<Pick<WorkoutLog, 'titleAr' | 'exercises'> & Partial<WorkoutLog>>,
): Promise<string | undefined> {
  const log = await attempt(() =>
    db.transaction('rw', db.workoutLogs, db.tweakExperiments, async () => {
      const open = await db.workoutLogs.filter(isActive).first();
      if (open) return open;
      const now = new Date();
      const started: WorkoutLog = {
        id: crypto.randomUUID(),
        date: toISODate(now),
        startedAt: now.toISOString(),
        ...(await fill()),
      };
      await db.workoutLogs.add(started);
      return started;
    }),
  );
  if (!log) return undefined;
  // The live query answers a moment later, and the session screen must not open to nothing.
  useWorkouts.setState(({ logs }) => (logs.some(({ id }) => id === log.id) ? {} : { logs: [log, ...logs] }));
  return log.id;
}

export const startWorkout = () => openSession(async () => ({ titleAr: 'تمرينة حرة', exercises: [] }));

/** Plates come in steps of 2.5 kg. */
const toPlates = (kg: number) => Math.round(kg / 2.5) * 2.5;

/** What a planned row starts with: last time's weight, and its reps as far as the target allows. */
function plannedNumbers(
  { repRange, intensityType, targetValue }: ProgramExerciseSlot,
  last: Pick<LoggedSet, 'weight' | 'reps'> | undefined,
  ref1RMKg: number | undefined,
): Pick<LoggedSet, 'weight' | 'reps'> {
  const target = repBounds(repRange);
  const fromMax = intensityType === 'percent_1rm' && targetValue && ref1RMKg ? toPlates((ref1RMKg * targetValue) / 100) : 0;
  return {
    weight: fromMax || (last?.weight ?? 0),
    reps: target ? Math.min(target.high, Math.max(target.low, last?.reps ?? 0)) : (last?.reps ?? 0),
  };
}

/**
 * Starts a day of the program with its exercises and an open row for every planned set. Nothing in it
 * counts until a set is completed. `day` may be a condensed copy of the real one.
 */
export function startPlannedWorkout(
  program: Pick<TrainingProgram, 'id'>,
  day: ProgramDay,
  isCondensed: boolean,
  exerciseMap: ReadonlyMap<string, Exercise>,
  estimated1RM: UserProfile['estimated1RM'] | undefined,
): Promise<string | undefined> {
  const { logs } = useWorkouts.getState();
  // A card is found by its exercise, so one planned twice gets a single card. A deleted one has nothing to show.
  const slots = day.slots.filter(
    ({ exerciseId }, index) =>
      exerciseMap.has(exerciseId) && day.slots.findIndex((slot) => slot.exerciseId === exerciseId) === index,
  );
  return openSession(async () => ({
    titleAr: day.labelAr,
    programId: program.id,
    programDayId: day.dayId,
    ...(isCondensed && { isCondensed }),
    exercises: await Promise.all(
      slots.map(async (slot) => {
        const { exerciseId } = slot;
        const ref1RMKg = reference1RM(exerciseMap.get(exerciseId), estimated1RM, logs)?.kg;
        const numbers = plannedNumbers(slot, lastPerformance(logs, exerciseId)?.sets[0], ref1RMKg);
        const sets = Array.from({ length: Math.max(1, plannedSets(slot)) }, () => mergeSet(newSet(numbers), {}, ref1RMKg));
        return withTweaksSnapshot({ exerciseId, sets }, await readSweetSpots(exerciseId));
      }),
    ),
  }));
}

/**
 * Edits the session in progress inside one transaction, so quick taps cannot overwrite each other.
 * Resolves to `false` when nothing was saved.
 */
async function editSession(logId: string, edit: (log: WorkoutLog) => WorkoutLog): Promise<boolean> {
  const saved = await attempt(() =>
    db.transaction('rw', db.workoutLogs, async () => {
      const log = await db.workoutLogs.get(logId);
      if (!log || !isActive(log)) return false;
      await db.workoutLogs.put(edit(log));
      return true;
    }),
  );
  return saved === true;
}

const editExercise = (logId: string, exerciseId: string, edit: (exercise: LoggedExercise) => LoggedExercise) =>
  editSession(logId, (log) => ({
    ...log,
    exercises: log.exercises.map((exercise) => (exercise.exerciseId === exerciseId ? edit(exercise) : exercise)),
  }));

export const renameWorkout = (logId: string, titleAr: string) => editSession(logId, (log) => ({ ...log, titleAr }));

/** Current sweet spots of an exercise. The caller's transaction must cover `tweakExperiments`. */
export const readSweetSpots = async (exerciseId: string): Promise<Record<string, string>> =>
  buildSweetSpotSnapshot(await db.tweakExperiments.where('exerciseId').equals(exerciseId).toArray(), exerciseId);

/**
 * Adds an exercise with one planned set and the user's sweet spots for it.
 * `from` fills the set in, usually with last time's numbers.
 */
async function addExercise(
  logId: string,
  exerciseId: string,
  from: Pick<LoggedSet, 'weight' | 'reps'> | undefined,
  ref1RMKg: number | undefined,
): Promise<boolean> {
  const saved = await attempt(() =>
    db.transaction('rw', db.workoutLogs, db.tweakExperiments, async () => {
      const added = withTweaksSnapshot(
        { exerciseId, sets: [mergeSet(newSet(from), {}, ref1RMKg)] },
        await readSweetSpots(exerciseId),
      );
      return editSession(logId, (log) =>
        log.exercises.some((exercise) => exercise.exerciseId === exerciseId)
          ? log
          : { ...log, exercises: [...log.exercises, added] },
      );
    }),
  );
  return saved === true;
}

/** Adds an exercise to the session in progress, starting one when there is none. */
export async function openWithExercise(
  exercise: Exercise,
  estimated1RM: UserProfile['estimated1RM'] | undefined,
): Promise<boolean> {
  const logId = await startWorkout();
  if (!logId) return false;
  const { logs } = useWorkouts.getState();
  const last = lastPerformance(logs, exercise.id)?.sets[0];
  return addExercise(logId, exercise.id, last, reference1RM(exercise, estimated1RM, logs)?.kg);
}

export const removeExercise = (logId: string, exerciseId: string) =>
  editSession(logId, (log) => ({
    ...log,
    exercises: log.exercises.filter((exercise) => exercise.exerciseId !== exerciseId),
  }));

// --- Swaps ---

export interface SwapChoice {
  to: Exercise;
  reason: SwapReason;
  /** Also change the program, or remember the favourite while there is none. */
  remember: boolean;
  /** The user confirmed losing the completed sets of the old exercise. */
  discardCompleted: boolean;
}

const SWAP_NOTICES = {
  session: 'اتبدّل النهارده بس.',
  program: 'اتبدّل النهارده واتحفظ في جدولك.',
  preferred: 'اتبدّل النهارده واتحفظ كبديلك المفضّل، وهيدخل في أي برنامج جديد تصممه.',
  original: 'رجعت لتمرينتك الأصلية، ومفيش بديل مفضّل ليها.',
};

/** Swaps in the session, and where asked in the program or favourites, all in one transaction. */
export async function swapExercise(
  logId: string,
  fromExerciseId: string,
  { to, reason, remember, discardCompleted }: SwapChoice,
  estimated1RM: UserProfile['estimated1RM'] | undefined,
): Promise<boolean> {
  const { logs } = useWorkouts.getState();
  const tables = [db.workoutLogs, db.programs, db.settings, db.tweakExperiments];
  const saved = await attempt(() =>
    db.transaction('rw', tables, async (): Promise<keyof typeof SWAP_NOTICES> => {
      const log = await db.workoutLogs.get(logId);
      const from = log?.exercises.find(({ exerciseId }) => exerciseId === fromExerciseId);
      if (!log || !isActive(log) || !from) throw new Error('Session is no longer open');
      const exercises = swapInSession(log.exercises, fromExerciseId, {
        toExerciseId: to.id,
        reason,
        last: lastPerformance(logs, to.id)?.sets[0],
        ref1RMKg: reference1RM(to, estimated1RM, logs)?.kg,
        discardCompleted,
        newId: () => crypto.randomUUID(),
      });
      if (exercises === log.exercises) throw new Error(`Already in the session: ${to.id}`);
      // The replacement gets its own sweet spots, never those of the exercise it stands in for.
      const sweetSpots = await readSweetSpots(to.id);
      await db.workoutLogs.put({
        ...log,
        exercises: exercises.map((entry) =>
          entry.exerciseId === to.id ? withTweaksSnapshot(entry, sweetSpots) : entry,
        ),
      });
      if (!remember) return 'session';

      const rootId = swapRootId(from);
      const program = log.programId ? await db.programs.get(log.programId) : undefined;
      if (program && log.programDayId) {
        // The slot holds the planned exercise, or an earlier replacement that was saved to it.
        for (const id of [rootId, fromExerciseId]) {
          const updated = applySwapToProgram(program, log.programDayId, id, to.id);
          if (updated === program) continue;
          await db.programs.put({ ...updated, updatedAt: new Date().toISOString() });
          return 'program';
        }
      }
      await editPrefs((prefs) => ({
        ...prefs,
        preferredSwaps: withPreferredSwap(prefs.preferredSwaps, rootId, to.id),
      }));
      return rootId === to.id ? 'original' : 'preferred';
    }),
  );
  if (saved) setNotice({ kind: 'success', text: SWAP_NOTICES[saved] });
  return saved !== undefined;
}

// --- Sets. `ref1RMKg` is what `%1RM` is measured against. ---

export const addSet = (logId: string, exerciseId: string, ref1RMKg: number | undefined) =>
  editExercise(logId, exerciseId, (exercise) => ({
    ...exercise,
    sets: [...exercise.sets, mergeSet(newSet(exercise.sets.at(-1)), {}, ref1RMKg)],
  }));

/** `change` receives the stored set, so repeated taps on `+` add up. */
export const updateSet = (
  logId: string,
  exerciseId: string,
  setId: string,
  change: (set: LoggedSet) => SetChanges,
  ref1RMKg: number | undefined,
) =>
  editExercise(logId, exerciseId, (exercise) => ({
    ...exercise,
    sets: exercise.sets.map((set) => (set.setId === setId ? mergeSet(set, change(set), ref1RMKg) : set)),
  }));

/** Marks a set as done. Later rows that still have no weight take this one's. */
export const completeSet = (logId: string, exerciseId: string, setId: string, ref1RMKg: number | undefined) =>
  editExercise(logId, exerciseId, (exercise) => {
    const index = exercise.sets.findIndex((set) => set.setId === setId);
    const done = exercise.sets[index];
    if (!done) return exercise;
    const needsWeight = (set: LoggedSet) => !isCompleted(set) && !set.isWarmup && set.weight === 0;
    return {
      ...exercise,
      sets: exercise.sets.map((set, i) => {
        if (i === index) return mergeSet(set, { completedAt: new Date().toISOString() }, ref1RMKg);
        const follows = i > index && !done.isWarmup && done.weight > 0 && needsWeight(set);
        return follows ? mergeSet(set, { weight: done.weight }, ref1RMKg) : set;
      }),
    };
  });

export const removeSet = (logId: string, exerciseId: string, setId: string) =>
  editExercise(logId, exerciseId, (exercise) => ({
    ...exercise,
    sets: exercise.sets.filter((set) => set.setId !== setId),
  }));

/** Replaces the sets of an exercise. `edit` receives the stored ones and must keep what is completed. */
export const editSets = (logId: string, exerciseId: string, edit: (sets: LoggedSet[]) => LoggedSet[]) =>
  editExercise(logId, exerciseId, (exercise) => ({ ...exercise, sets: edit(exercise.sets) }));

/** Applies a coach suggestion to the next planned working set, adding one when all are done. */
export const adjustNextSet = (
  logId: string,
  exerciseId: string,
  changes: Pick<SetChanges, 'weight' | 'reps'>,
  ref1RMKg: number | undefined,
) =>
  editExercise(logId, exerciseId, (exercise) => {
    const next = exercise.sets.find((set) => !isCompleted(set) && !set.isWarmup);
    const adjusted = mergeSet(next ?? newSet(exercise.sets.at(-1)), changes, ref1RMKg);
    return {
      ...exercise,
      sets: next ? exercise.sets.map((set) => (set === next ? adjusted : set)) : [...exercise.sets, adjusted],
    };
  });

// --- Feelings and pain ---

export const setFeeling = (logId: string, exerciseId: string, feelingTag: LoggedExercise['feelingTag']) =>
  editExercise(logId, exerciseId, ({ feelingTag: _, discomfortArea, ...exercise }) => ({
    ...exercise,
    ...(feelingTag && { feelingTag }),
    ...(feelingTag === 'pain' && discomfortArea && { discomfortArea }),
  }));

export interface PainAnswers {
  symptomType: PainReport['symptomType'];
  area: PainArea;
  severity: PainReport['severity'];
}

/** Saves the triage and marks the exercise in one step: a report never exists without its mark. */
export async function reportPain(logId: string, exerciseId: string, answers: PainAnswers): Promise<boolean> {
  const isRedFlag = isPainRedFlag(answers.symptomType, answers.severity);
  const saved = await attempt(() =>
    db.transaction('rw', db.workoutLogs, db.painReports, async () => {
      await db.painReports.add({
        id: crypto.randomUUID(),
        date: toISODate(new Date()),
        ...answers,
        isRedFlag,
        relatedExerciseId: exerciseId,
        actionTakenAr: isRedFlag ? 'وقف التمرينة' : 'كمّل بحذر',
      });
      const marked = await editExercise(logId, exerciseId, (exercise) => ({
        ...exercise,
        feelingTag: 'pain',
        discomfortArea: answers.area,
      }));
      if (!marked) throw new Error('Session is no longer open');
      return true;
    }),
  );
  return saved === true;
}

/** For a report made by mistake. */
export async function withdrawPainReports(logId: string, exerciseId: string, reportIds: string[]): Promise<void> {
  await attempt(() =>
    db.transaction('rw', db.workoutLogs, db.painReports, async () => {
      await db.painReports.bulkDelete(reportIds);
      if (!(await setFeeling(logId, exerciseId, undefined))) throw new Error('Session is no longer open');
    }),
  );
}

// --- Finishing ---

export interface FinishDetails {
  sessionRpe?: number | undefined;
  cnsLoadScore: number;
  debriefAr: string;
  markTrained: boolean;
}

export async function finishWorkout(logId: string, details: FinishDetails): Promise<boolean> {
  const { sessionRpe, cnsLoadScore, debriefAr, markTrained } = details;
  const saved = await attempt(() =>
    db.transaction('rw', db.workoutLogs, db.attendanceLog, async () => {
      const log = await db.workoutLogs.get(logId);
      if (!log) throw new Error(`Unknown workout ${logId}`);
      await db.workoutLogs.put({
        ...log,
        exercises: withoutPlannedSets(log.exercises),
        endedAt: sessionEnd(log, new Date()),
        cnsLoadScore,
        ...(sessionRpe !== undefined && { sessionRpe }),
        ...(debriefAr && { debriefAr }),
      });
      if (markTrained) await logDay(log.date, { status: 'trained' });
      return true;
    }),
  );
  if (saved) setNotice({ kind: 'success', text: 'عاش! التمرينة اتحفظت.' });
  return saved === true;
}

export async function deleteWorkout(logId: string): Promise<boolean> {
  const done = await attempt(async () => {
    await db.workoutLogs.delete(logId);
    return true;
  });
  if (done) setNotice({ kind: 'success', text: 'التمرينة اتمسحت.' });
  return done === true;
}
