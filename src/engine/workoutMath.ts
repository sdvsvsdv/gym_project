import type { Exercise, ISODate, LoggedExercise, LoggedSet, UserProfile, WorkoutLog } from '../db/types.ts';
import { addDays } from '../utils/dates.ts';

// Set and session math (TRAINING_RULES.md sections 3 and 4). Weights are always kg.

/** Above this the Epley formula guesses too high. */
export const MAX_E1RM_REPS = 10;

const round = (value: number, digits = 0) => Math.round(value * 10 ** digits) / 10 ** digits;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Estimated one-rep max (Epley). `undefined` when the set cannot predict one. */
export function calculateE1RM(weightKg: number, reps: number): number | undefined {
  if (!(weightKg > 0) || !Number.isInteger(reps) || reps < 1 || reps > MAX_E1RM_REPS) return undefined;
  return round(reps === 1 ? weightKg : weightKg * (1 + reps / 30), 2);
}

/** Whole percentage of a known max. */
export function calculatePercent1RM(weightKg: number, ref1RMKg: number | undefined): number | undefined {
  if (!(weightKg > 0) || ref1RMKg === undefined || !(ref1RMKg > 0)) return undefined;
  return round((weightKg / ref1RMKg) * 100);
}

const toHalf = (value: number) => Math.round(value * 2) / 2;

export const rpeToRir = (rpe: number): number => clamp(toHalf(10 - rpe), 0, 5);
export const rirToRpe = (rir: number): number => clamp(toHalf(10 - rir), 5, 10);

// --- Sets ---

export const isCompleted = (set: LoggedSet): boolean => set.completedAt !== undefined;
/** Completed and not a warm-up: the only sets that count towards volume, load and records. */
export const isWorkingSet = (set: LoggedSet): boolean => isCompleted(set) && set.isWarmup !== true;

export type SetChanges = {
  [K in 'weight' | 'reps' | 'rpe' | 'isWarmup' | 'completedAt']?: LoggedSet[K] | undefined;
};

/** Applies changes and refreshes everything derived from them. A warm-up predicts no max. */
export function mergeSet(set: LoggedSet, changes: SetChanges, ref1RMKg: number | undefined): LoggedSet {
  const { setId, weight, reps, rpe, isWarmup, completedAt } = { ...set, ...changes };
  const computedE1RM = isWarmup ? undefined : calculateE1RM(weight, reps);
  const percent1RM = calculatePercent1RM(weight, ref1RMKg);
  return {
    setId,
    weight,
    reps,
    ...(rpe !== undefined && { rpe, rir: rpeToRir(rpe) }),
    ...(computedE1RM !== undefined && { computedE1RM }),
    ...(percent1RM !== undefined && { percent1RM }),
    ...(isWarmup && { isWarmup }),
    ...(completedAt !== undefined && { completedAt }),
  };
}

/** Best estimate among the working sets, if any. */
export function topE1RM(sets: readonly LoggedSet[]): number | undefined {
  const estimates = sets.filter(isWorkingSet).flatMap(({ weight, reps }) => calculateE1RM(weight, reps) ?? []);
  return estimates.length > 0 ? Math.max(...estimates) : undefined;
}

// --- History. `logs` may come in any order. Unfinished sessions are ignored. ---

const finishedWith = (logs: readonly WorkoutLog[], exerciseId: string) =>
  logs.flatMap((log) => {
    const sets = log.exercises.find((entry) => entry.exerciseId === exerciseId)?.sets.filter(isWorkingSet) ?? [];
    return log.endedAt !== undefined && sets.length > 0 ? [{ log, sets }] : [];
  });

/** Working sets of the most recent finished session that had this exercise. */
export function lastPerformance(
  logs: readonly WorkoutLog[],
  exerciseId: string,
): { log: WorkoutLog; sets: LoggedSet[] } | undefined {
  return finishedWith(logs, exerciseId).reduce<{ log: WorkoutLog; sets: LoggedSet[] } | undefined>(
    (latest, entry) => (latest && latest.log.startedAt >= entry.log.startedAt ? latest : entry),
    undefined,
  );
}

export function bestHistoricalE1RM(logs: readonly WorkoutLog[], exerciseId: string): number | undefined {
  return topE1RM(finishedWith(logs, exerciseId).flatMap(({ sets }) => sets));
}

export interface Reference1RM {
  kg: number;
  source: 'profile' | 'history' | 'parent_lift';
}

/**
 * Max that `%1RM` is measured against. The main lifts use the profile's number. A variation such as
 * a front squat uses its own history first, and the parent lift's max only until it has one.
 */
export function reference1RM(
  exercise: Pick<Exercise, 'id' | 'big3Family' | 'isVariationOf'> | undefined,
  estimated1RM: UserProfile['estimated1RM'] | undefined,
  logs: readonly WorkoutLog[],
): Reference1RM | undefined {
  if (!exercise) return undefined;
  const profileMax = exercise.big3Family && estimated1RM?.[exercise.big3Family];
  if (profileMax && !exercise.isVariationOf) return { kg: profileMax, source: 'profile' };
  const best = bestHistoricalE1RM(logs, exercise.id);
  if (best !== undefined) return { kg: best, source: 'history' };
  return profileMax ? { kg: profileMax, source: 'parent_lift' } : undefined;
}

// --- Load ---

/** RPE wins when both are known: it reflects today. With neither, the set counts as moderate. */
export function intensityMultiplier(rpe: number | undefined, percent1RM: number | undefined): number {
  if (rpe !== undefined) return rpe < 7 ? 0.7 : rpe < 9 ? 1 : rpe < 10 ? 1.3 : 1.6;
  if (percent1RM !== undefined) return percent1RM < 70 ? 0.7 : percent1RM < 86 ? 1 : percent1RM < 95 ? 1.3 : 1.6;
  return 1;
}

export function calculateSetCnsLoad(
  cnsCost: number,
  rpe: number | undefined,
  percent1RM: number | undefined,
): number {
  return cnsCost * intensityMultiplier(rpe, percent1RM);
}

/** Stands in for an exercise that was deleted from the library. */
const UNKNOWN_CNS_COST = 3;

export function calculateSessionCnsLoad(
  exercises: readonly LoggedExercise[],
  exerciseMap: ReadonlyMap<string, Pick<Exercise, 'cnsCost'>>,
): number {
  const total = exercises
    .flatMap(({ exerciseId, sets }) =>
      sets
        .filter(isWorkingSet)
        .map((set) =>
          calculateSetCnsLoad(exerciseMap.get(exerciseId)?.cnsCost ?? UNKNOWN_CNS_COST, set.rpe, set.percent1RM),
        ),
    )
    .reduce((sum, load) => sum + load, 0);
  return round(total, 1);
}

export type CnsTier = 'light' | 'moderate' | 'heavy';

/**
 * CNS points have no physical unit. One point is one working set of the easiest exercise (`cnsCost` 1)
 * at RPE 7 to 8.5, so a set of squats (`cnsCost` 5) at RPE 9 is 5 × 1.3 = 6.5 points.
 *
 * Session limits, calibrated on the seeded library:
 * - 24 sets of curls and pushdowns at RPE 8 are 24 points: light. The first limits (20 and 40) called that moderate.
 * - Bench 4, incline 3, overhead press 3, raises 4 and pushdowns 3 at RPE 8 are 41: moderate.
 * - Squat 5 at RPE 9, then RDL 4, leg press 4, leg curl 3 and calves 3 at RPE 8 are 58.5: heavy.
 */
export const SESSION_CNS_LIMITS = { moderate: 30, heavy: 50 } as const;

export function cnsTier(score: number): CnsTier {
  if (score >= SESSION_CNS_LIMITS.heavy) return 'heavy';
  return score >= SESSION_CNS_LIMITS.moderate ? 'moderate' : 'light';
}

export type WeeklyCnsTier = 'light' | 'moderate' | 'high' | 'deload';

/**
 * Limits for the sum of seven days. Three moderate sessions start at 90, four heavy ones make about 200,
 * and five or more heavy ones pass 270.
 */
export const WEEKLY_CNS_LIMITS = { moderate: 90, high: 180, deload: 270 } as const;

/** Two heavy sessions inside two days are a high load even in an otherwise quiet week. */
export const TWO_DAY_CNS_LIMIT = 2 * SESSION_CNS_LIMITS.heavy;

export function weeklyCnsTier(weekScore: number, recentTwoDaysScore = 0): WeeklyCnsTier {
  if (weekScore >= WEEKLY_CNS_LIMITS.deload) return 'deload';
  if (weekScore >= WEEKLY_CNS_LIMITS.high || recentTwoDaysScore >= TWO_DAY_CNS_LIMIT) return 'high';
  return weekScore >= WEEKLY_CNS_LIMITS.moderate ? 'moderate' : 'light';
}

/** Load of a finished session: the number saved with it, so every screen shows the same one. */
export const logCnsLoad = (
  log: Pick<WorkoutLog, 'cnsLoadScore' | 'exercises'>,
  exerciseMap: ReadonlyMap<string, Pick<Exercise, 'cnsCost'>>,
): number => log.cnsLoadScore ?? calculateSessionCnsLoad(log.exercises, exerciseMap);

export interface RollingCns {
  /** Seven days up to and including `endDate`. */
  score: number;
  tier: WeeklyCnsTier;
  /** Hardest two days in a row among the last three. In the morning, today is still empty. */
  recentTwoDays: number;
  /** The hardest two days in a row. */
  peakTwoDays: number;
  /** Oldest first, always seven. */
  days: { date: ISODate; score: number }[];
}

export function rollingCns(
  logs: readonly WorkoutLog[],
  exerciseMap: ReadonlyMap<string, Pick<Exercise, 'cnsCost'>>,
  endDate: ISODate,
): RollingCns {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(endDate, i - 6);
    const score = logs
      .filter((log) => log.endedAt !== undefined && log.date === date)
      .reduce((sum, log) => sum + logCnsLoad(log, exerciseMap), 0);
    return { date, score: round(score, 1) };
  });
  const score = round(days.reduce((sum, day) => sum + day.score, 0), 1);
  const pairs = days.slice(1).map((day, i) => round(day.score + days[i]!.score, 1));
  const recentTwoDays = Math.max(...pairs.slice(-2));
  return { score, tier: weeklyCnsTier(score, recentTwoDays), recentTwoDays, peakTwoDays: Math.max(...pairs), days };
}

export interface SessionTotals {
  workingSets: number;
  volumeKg: number;
}

export function sessionTotals(exercises: readonly LoggedExercise[]): SessionTotals {
  const sets = exercises.flatMap((exercise) => exercise.sets).filter(isWorkingSet);
  return {
    workingSets: sets.length,
    volumeKg: sets.reduce((sum, { weight, reps }) => sum + weight * reps, 0),
  };
}

/** Forgotten sessions end at their last set, not hours later when someone notices. */
const FORGOTTEN_AFTER_MS = 90 * 60_000;

export function sessionEnd(log: WorkoutLog, now: Date): string {
  const times = log.exercises.flatMap(({ sets }) => sets.flatMap(({ completedAt }) => completedAt ?? []));
  const last = times.sort().at(-1);
  return last && now.getTime() - Date.parse(last) > FORGOTTEN_AFTER_MS ? last : now.toISOString();
}

/** What a finished log keeps: completed sets, and exercises with a set, a feeling or a note. */
export function withoutPlannedSets(exercises: readonly LoggedExercise[]): LoggedExercise[] {
  return exercises
    .map((exercise) => ({ ...exercise, sets: exercise.sets.filter(isCompleted) }))
    .filter(({ sets, feelingTag, note }) => sets.length > 0 || feelingTag !== undefined || note);
}
