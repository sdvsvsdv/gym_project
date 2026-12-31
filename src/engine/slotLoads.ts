import type { ISODate, ProgramDay, ProgramExerciseSlot, TrainingProgram, WaveStep } from '../db/types.ts';
import { toISODate } from '../utils/dates.ts';
import { fromKg, toKg, type WeightUnit } from '../utils/numbers.ts';
import { rirToRpe } from './workoutMath.ts';

// What a planned slot means set by set: weights, reps and effort (TRAINING_RULES.md section 4).
// Small on purpose, because starting a workout needs it. The systems are in `powerliftingEngine.ts`.

const MAX_SETS = 20;
export const DEFAULT_BACKOFF_DROP = 10;
/** Training max as a share of the true max. */
export const TRAINING_MAX_PCT = 90;
/** Smallest jump on a bar with a pair of small plates. */
export const PLATE_STEP: Record<WeightUnit, number> = { kg: 2.5, lb: 5 };

type SlotShape = Omit<ProgramExerciseSlot, 'slotId' | 'exerciseId'>;

/** Rows a slot asks for: its sets, plus the back-offs after a top set. */
export function plannedSets({ targetSets, backoffSets = 0, waves }: Pick<SlotShape, 'targetSets' | 'backoffSets' | 'waves'>): number {
  const sets = waves?.[0] ? waves[0].length : Math.floor(targetSets + backoffSets);
  return Number.isFinite(sets) ? Math.min(MAX_SETS, Math.max(0, sets)) : 0;
}

/** Numbers of a range such as `6-8`. `undefined` for `AMRAP` and the like. */
export function repBounds(repRange: string): { low: number; high: number } | undefined {
  const [low, high = low] = (repRange.match(/\d+/g) ?? []).map(Number);
  return low === undefined || high === undefined || low < 1 ? undefined : { low, high: Math.max(low, high) };
}

// --- Percentages ---

/** Nearest weight that can be loaded, in kg. Never rounds a real weight down to nothing. */
export function roundToPlates(kg: number, unit: WeightUnit): number {
  if (!(kg > 0) || !Number.isFinite(kg)) return 0;
  const step = PLATE_STEP[unit];
  return toKg(Math.max(step, Math.round(fromKg(kg, unit) / step) * step), unit);
}

export type ResolvedWeight =
  /** `value` is in `unit`, `kg` is what gets stored. */
  | { ok: true; kg: number; value: number; unit: WeightUnit }
  | { ok: false; reason: 'missing_1rm' | 'invalid_percent' };

/** Weight to load for a percentage of a max, or of the training max that is 90% of it. */
export function resolvePercent1RMWeight(
  percent: number,
  ref1RMKg: number | undefined,
  unit: WeightUnit,
  base: NonNullable<SlotShape['percentBase']> = '1rm',
): ResolvedWeight {
  if (!(percent > 0) || !Number.isFinite(percent)) return { ok: false, reason: 'invalid_percent' };
  if (ref1RMKg === undefined || !(ref1RMKg > 0) || !Number.isFinite(ref1RMKg)) return { ok: false, reason: 'missing_1rm' };
  const kg = roundToPlates((ref1RMKg * truePercent(percent, base)) / 100, unit);
  return { ok: true, kg, value: fromKg(kg, unit), unit };
}

/** The same percentage measured against the true max. */
export const truePercent = (percent: number, base: SlotShape['percentBase']): number =>
  base === 'training_max' ? (percent * TRAINING_MAX_PCT) / 100 : percent;

// --- Back-offs ---

const dropOf = ({ backoffDropPct = DEFAULT_BACKOFF_DROP }: SlotShape) => Math.min(50, Math.max(0, backoffDropPct));

export const backoffWeight = (slot: SlotShape, topKg: number, unit: WeightUnit): number =>
  roundToPlates(topKg * (1 - dropOf(slot) / 100), unit);

// --- Weeks ---

/** Week a program is in on a date, starting from 1. */
export function programWeek(
  { startedAt, activatedAt, createdAt, currentWeek }: Pick<TrainingProgram, 'startedAt' | 'activatedAt' | 'createdAt' | 'currentWeek'>,
  date: ISODate,
): number {
  const start = toISODate(new Date(startedAt ?? activatedAt ?? createdAt));
  const days = Math.round((Date.parse(date) - Date.parse(start)) / 86_400_000);
  const first = Number.isInteger(currentWeek) && currentWeek > 0 ? currentWeek : 1;
  return first + Math.max(0, Math.floor(days / 7) || 0);
}

/** The slot as it is in one week of its cycle. Slots without waves are the same every week. */
export function slotForWeek<T extends SlotShape>(slot: T, week: number): T {
  const { waves } = slot;
  const steps = waves?.[(Math.max(1, Math.floor(week) || 1) - 1) % waves.length];
  if (!steps || steps.length === 0) return slot;
  const reps = steps.map((step) => step.reps);
  const [low, high] = [Math.min(...reps), Math.max(...reps)];
  return {
    ...slot,
    waves: [steps],
    targetSets: steps.length,
    repRange: low === high ? String(low) : `${low}-${high}`,
    targetValue: Math.max(...steps.map(({ percent }) => percent)),
  };
}

export const dayForWeek = (day: ProgramDay, week: number): ProgramDay => ({
  ...day,
  slots: day.slots.map((slot) => slotForWeek(slot, week)),
});

/** The program as it is trained on a date. For reading only: never save it. */
export const programOnDate = <T extends Pick<TrainingProgram, 'days' | 'createdAt' | 'currentWeek'>>(program: T, date: ISODate): T => {
  const week = programWeek(program, date);
  return { ...program, days: program.days.map((day) => dayForWeek(day, week)) };
};

/** The first `sets` sets of a slot: top sets stay before back-offs. */
export function trimSlot(slot: ProgramExerciseSlot, sets: number): ProgramExerciseSlot {
  if (sets >= plannedSets(slot)) return slot;
  if (slot.waves?.[0]) return slotForWeek({ ...slot, waves: [slot.waves[0].slice(0, sets)] }, 1);
  const targetSets = Math.min(slot.targetSets, sets);
  return { ...slot, targetSets, ...(slot.backoffSets !== undefined && { backoffSets: sets - targetSets }) };
}

// --- Set by set ---

export interface SetEffort {
  reps: number;
  rpe?: number;
  /** Of the true max, also when the slot counts from the training max. */
  percent1RM?: number;
}

/** A 10% lighter bar for the same reps feels about this much easier. */
const BACKOFF_RPE_DROP = 1.5;

/** Effort of every planned set, for judging a plan before it is trained. */
export function slotEfforts(slot: SlotShape): SetEffort[] {
  const { intensityType, targetValue, percentBase, waves } = slot;
  if (waves?.[0]) {
    return waves[0]
      .slice(0, MAX_SETS)
      .map(({ percent, reps }) => ({ reps, percent1RM: truePercent(percent, percentBase) }));
  }
  const known = typeof targetValue === 'number' && Number.isFinite(targetValue) ? targetValue : undefined;
  return Array.from({ length: plannedSets(slot) }, (_, index): SetEffort => {
    const isBackoff = index >= slot.targetSets;
    const reps = repBounds((isBackoff && slot.backoffRepRange) || slot.repRange)?.low ?? 0;
    if (known === undefined || intensityType === 'bodyweight') return { reps };
    if (intensityType === 'percent_1rm') {
      const percent = truePercent(known, percentBase);
      return { reps, percent1RM: isBackoff ? percent * (1 - dropOf(slot) / 100) : percent };
    }
    const rpe = intensityType === 'rir' ? rirToRpe(known) : known;
    return { reps, rpe: isBackoff ? Math.max(5, rpe - BACKOFF_RPE_DROP) : rpe };
  });
}

export interface PlannedNumbers {
  /** kg. 0 while nothing is known yet, which shows as an empty field. */
  weight: number;
  reps: number;
}

/** Weight and reps every planned row starts with. Percentages come first, then last time's weight. */
export function prescribeSets(
  slot: SlotShape,
  ref1RMKg: number | undefined,
  unit: WeightUnit,
  last?: PlannedNumbers,
): PlannedNumbers[] {
  const { intensityType, targetValue = 0, percentBase, waves } = slot;
  const fromPercent = (percent: number) => {
    const resolved = resolvePercent1RMWeight(percent, ref1RMKg, unit, percentBase);
    return resolved.ok ? resolved.kg : undefined;
  };
  if (waves?.[0]) {
    return waves[0].slice(0, MAX_SETS).map(({ percent, reps }) => ({ weight: fromPercent(percent) ?? 0, reps }));
  }
  const top = (intensityType === 'percent_1rm' ? fromPercent(targetValue) : undefined) ?? last?.weight ?? 0;
  const repsFor = (range: string, lastReps = 0) => {
    const target = repBounds(range);
    return target ? Math.min(target.high, Math.max(target.low, lastReps)) : lastReps;
  };
  return Array.from({ length: plannedSets(slot) }, (_, index) =>
    index < slot.targetSets
      ? { weight: top, reps: repsFor(slot.repRange, last?.reps) }
      : {
          weight: backoffWeight(slot, top, unit),
          reps: slot.backoffRepRange ? repsFor(slot.backoffRepRange) : repsFor(slot.repRange, last?.reps),
        },
  );
}

/**
 * Weight that set `next` takes once set `done` is finished with `doneKg`, counting working sets from 0.
 * Back-offs follow the top set that was really lifted. Otherwise only an empty row is filled in.
 */
export function followingWeight(
  slot: SlotShape | undefined,
  done: number,
  next: number,
  doneKg: number,
  isEmpty: boolean,
  unit: WeightUnit,
): number | undefined {
  if (!(doneKg > 0)) return undefined;
  const steps: WaveStep[] | undefined = slot?.waves?.[0];
  if (slot && !steps && slot.isTopSet && slot.backoffSets && done < slot.targetSets && next >= slot.targetSets) {
    return next < plannedSets(slot) ? backoffWeight(slot, doneKg, unit) : isEmpty ? doneKg : undefined;
  }
  if (!isEmpty) return undefined;
  const [from, to] = [steps?.[done]?.percent, steps?.[next]?.percent];
  return from && to ? roundToPlates((doneKg * to) / from, unit) : doneKg;
}

// --- Structure ---

export type SetStructure = 'straight' | 'work' | 'top_backoff' | 'two_top' | 'wave';

/** Straight sets up to two count as `straight`, three or more as `work`. */
export function setStructure(slot: SlotShape): SetStructure {
  if (slot.waves?.length) return 'wave';
  if (slot.isTopSet) return slot.backoffSets ? 'top_backoff' : 'two_top';
  return slot.targetSets >= 3 ? 'work' : 'straight';
}
