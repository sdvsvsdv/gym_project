import type { Big3Family, Exercise, LoggedSet, MuscleGroup, StretchRoutine } from '../db/types.ts';
import { fromKg, toKg, type WeightUnit } from '../utils/numbers.ts';
import { isCompleted, isWorkingSet } from './workoutMath.ts';

// Warm-up ramp, plate math and matching a routine to the day (TRAINING_RULES.md section 7).
// Weights come in and go out in kg. Rounding happens in the user's unit, on the plates they load.

/** Smallest jump on a bar: the lightest pair of plates. */
export const WEIGHT_STEP: Record<WeightUnit, number> = { kg: 2.5, lb: 5 };
const PLATES: Record<WeightUnit, readonly number[]> = {
  kg: [20, 15, 10, 5, 2.5, 1.25],
  lb: [45, 35, 25, 10, 5, 2.5],
};

/** Bars found in most gyms, in the user's unit. `0` means no bar. */
export const BAR_PRESETS: Record<WeightUnit, readonly number[]> = { kg: [20, 15, 10, 0], lb: [45, 35, 15, 0] };
/** Up to this far above the empty bar, the bar alone is warm-up enough. */
const LIGHT_BAR_MARGIN: Record<WeightUnit, number> = { kg: 10, lb: 20 };
/** Without a bar, up to this weight one feeler set is enough. */
const LIGHT_LOAD: Record<WeightUnit, number> = { kg: 15, lb: 35 };

// --- Ramp ---

export interface RampInput {
  workingWeightKg: number;
  unit: WeightUnit;
  /** 0 for a machine, cable or dumbbells. Defaults to a standard bar. */
  barWeightKg?: number;
  targetReps?: number;
  /** Of the working set, where a max is known. */
  percent1RM?: number | undefined;
  /** `false` when an earlier lift already warmed the same muscles: a shorter ramp. Defaults to `true`. */
  isFirstLiftOfDay?: boolean;
}

export interface RampSet {
  weightKg: number;
  reps: number;
  /** Real share of the working weight, after rounding. */
  percent: number;
  isEmptyBar: boolean;
  /** One side of the bar, heaviest first. `null` when there is no bar. */
  platesPerSide: number[] | null;
}

export interface WarmupRamp {
  /** Lightest first. Every weight is below the working weight and appears once. */
  sets: RampSet[];
  reasonAr: string;
}

type Step = [share: number, reps: number];

export function calculateWarmupRamp(input: RampInput): WarmupRamp {
  const { workingWeightKg, unit, targetReps, percent1RM, isFirstLiftOfDay = true } = input;
  if (!Number.isFinite(workingWeightKg) || workingWeightKg <= 0) {
    return { sets: [], reasonAr: 'اكتب وزن الشغل الأول عشان نحسبلك التدرّج.' };
  }
  const work = fromKg(workingWeightKg, unit);
  const barKg = input.barWeightKg ?? toKg(BAR_PRESETS[unit][0]!, unit);
  const bar = Number.isFinite(barKg) && barKg > 0 ? fromKg(barKg, unit) : 0;
  if (bar > 0 && work <= bar) {
    return { sets: [], reasonAr: 'ده وزن البار الفاضي أو أقل. ابدأ على طول، وأول عدتين بالراحة.' };
  }

  const lastReps = targetReps !== undefined && targetReps <= 3 ? 1 : 2;
  const barReps = targetReps !== undefined && targetReps <= 5 ? 8 : 10;
  const heavySingle = targetReps === 1 && (percent1RM === undefined || percent1RM >= 90);
  let steps: Step[];
  let reasonAr: string;
  if (bar > 0 ? work < bar + LIGHT_BAR_MARGIN[unit] : work <= LIGHT_LOAD[unit]) {
    steps = bar > 0 ? [[0, barReps]] : [[0.5, 10]];
    reasonAr = 'وزن خفيف — مجموعة واحدة سريعة تحس بيها بالحركة.';
  } else if (bar === 0) {
    steps = isFirstLiftOfDay ? [[0.5, 8], [0.75, 4]] : [[0.6, 5]];
    reasonAr = isFirstLiftOfDay
      ? 'من غير بار، مجموعتين متدرجتين كفاية.'
      : 'جسمك سخن خلاص. مجموعة واحدة تظبط بيها الحركة.';
  } else if (isFirstLiftOfDay) {
    steps = [[0, barReps], [0.5, 5], [0.7, 3], [0.85, lastReps]];
    reasonAr = 'تدرّج بعدات قليلة: تسخن وتوصل لوزنك من غير ما تتعب.';
  } else {
    steps = [[0.7, 3], [0.85, lastReps]];
    reasonAr = 'جسمك سخن خلاص، فالتدرّج أقصر.';
  }
  if (heavySingle && bar > 0 && steps.length > 1) steps.push([0.92, 1]);

  // Counted from the bar up, so an odd bar weight still ends on plates that exist.
  const step = WEIGHT_STEP[unit];
  const sets: RampSet[] = [];
  let previous = 0;
  for (const [share, reps] of steps) {
    const weight = bar + Math.max(0, Math.round((work * share - bar) / step)) * step;
    if (weight <= previous || weight >= work) continue;
    previous = weight;
    const weightKg = toKg(weight, unit);
    sets.push({
      weightKg,
      reps,
      percent: Math.round((weight / work) * 100),
      isEmptyBar: weight === bar,
      platesPerSide: calculatePlatesPerSide(weightKg, toKg(bar, unit), unit),
    });
  }
  return { sets, reasonAr };
}

/**
 * Plates for one side of the bar, heaviest first, in the user's unit. `[]` is the empty bar.
 * `null` when there is no bar, the total is below it, or common plates cannot make the weight.
 */
export function calculatePlatesPerSide(
  totalWeightKg: number,
  barWeightKg: number,
  unit: WeightUnit,
): number[] | null {
  if (!Number.isFinite(totalWeightKg) || !Number.isFinite(barWeightKg) || barWeightKg <= 0) return null;
  // Whole hundredths: fractions such as 1.25 stay exact.
  let left = (Math.round(fromKg(totalWeightKg, unit) * 100) - Math.round(fromKg(barWeightKg, unit) * 100)) / 2;
  if (left < 0) return null;
  const plates: number[] = [];
  for (const plate of PLATES[unit]) {
    while (left >= plate * 100) {
      plates.push(plate);
      left -= plate * 100;
    }
  }
  return left === 0 ? plates : null;
}

// --- Exercise ---

type LiftShape = Pick<Exercise, 'movementPattern' | 'isCompound' | 'equipment'>;

const LOADED_GEAR = new Set(['barbell', 'dumbbell', 'kettlebell', 'cable', 'machine', 'smith', 'pullup_bar']);

/** Core work, conditioning and pure bodyweight moves have no weight to climb to. */
export function canRamp({ movementPattern, equipment }: LiftShape): boolean {
  if (['core_anti_extension', 'core_rotation', 'conditioning', 'mobility'].includes(movementPattern)) return false;
  return equipment.length === 0 || equipment.some((gear) => LOADED_GEAR.has(gear));
}

/** Likely bar for an exercise, in the user's unit: small lifts use the light one. */
export function defaultBar({ equipment, isCompound }: LiftShape, unit: WeightUnit): number {
  if (!equipment.includes('barbell')) return 0;
  return BAR_PRESETS[unit][isCompound ? 0 : 2]!;
}

/** Ramp sets still to do: anything up to a warm-up already completed is behind the lifter. */
export function remainingRamp(ramp: readonly RampSet[], sets: readonly LoggedSet[]): RampSet[] {
  const reached = Math.max(-1, ...sets.filter((set) => set.isWarmup && isCompleted(set)).map(({ weight }) => weight));
  return ramp.filter(({ weightKg }) => weightKg > reached);
}

/** Puts new warm-ups before the working sets, in place of planned ones. Completed sets never change. */
export function withWarmups(sets: readonly LoggedSet[], warmups: readonly LoggedSet[]): LoggedSet[] {
  const kept = sets.filter((set) => !set.isWarmup || isCompleted(set));
  const at = kept.findIndex(({ isWarmup }) => !isWarmup);
  return at < 0 ? [...kept, ...warmups] : [...kept.slice(0, at), ...warmups, ...kept.slice(at)];
}

// --- Day focus ---

export type DayFocus = 'leg' | 'push' | 'pull' | 'upper' | 'full_body';

export const FOCUS_LABELS: Record<DayFocus, string> = {
  leg: 'يوم رجل',
  push: 'يوم دفع (Push)',
  pull: 'يوم سحب (Pull)',
  upper: 'يوم Upper',
  full_body: 'يوم Full Body',
};

export interface DayFocusResult {
  focus: DayFocus;
  labelAr: string;
  explanationAr: string;
  /** Main-lift families in the session, in order. */
  big3Focus: Big3Family[];
}

type FocusExercise = Pick<Exercise, 'movementPattern' | 'primaryMuscles' | 'big3Family' | 'isCompound'>;
type Region = 'leg' | 'push' | 'pull';

const PATTERN_REGION: Partial<Record<Exercise['movementPattern'], Region>> = {
  squat: 'leg', hinge: 'leg', lunge: 'leg',
  horizontal_push: 'push', vertical_push: 'push',
  horizontal_pull: 'pull', vertical_pull: 'pull',
};
const MUSCLE_REGION: Partial<Record<MuscleGroup, Region>> = {
  quads: 'leg', hamstrings: 'leg', glutes: 'leg', calves: 'leg', soleus: 'leg', adductors: 'leg',
  abductors: 'leg', tibialis: 'leg',
  chest: 'push', front_delt: 'push', side_delt: 'push', triceps: 'push',
  lats: 'pull', upper_back: 'pull', rear_delt: 'pull', rotator_cuff: 'pull', biceps: 'pull', forearms: 'pull',
};

/** `undefined` for core, carries and conditioning, which fit any day. */
function regionOf({ movementPattern, primaryMuscles }: FocusExercise): Region | undefined {
  if (movementPattern !== 'isolation' && movementPattern !== 'prehab') return PATTERN_REGION[movementPattern];
  return primaryMuscles[0] && MUSCLE_REGION[primaryMuscles[0]];
}

const BIG3_NAMES: Record<Big3Family, string> = { squat: 'Squat', bench: 'Bench', deadlift: 'Deadlift' };
/** Above this share of the session, the rest counts as accessories. */
const DOMINANT = 0.75;

export function detectDayFocus(exercises: readonly FocusExercise[]): DayFocusResult {
  const load: Record<Region, number> = { leg: 0, push: 0, pull: 0 };
  for (const exercise of exercises) {
    const region = regionOf(exercise);
    if (region) load[region] += exercise.isCompound ? 2 : 1;
  }
  // A deadlift among rows is a back day, unless something else trains the legs.
  const onlyDeadlifts = exercises.every((e) => regionOf(e) !== 'leg' || e.big3Family === 'deadlift');
  if (onlyDeadlifts && load.pull > 0 && load.push === 0) {
    load.pull += load.leg;
    load.leg = 0;
  }

  const upper = load.push + load.pull;
  const total = load.leg + upper;
  const focus: DayFocus =
    total === 0 ? 'full_body'
    : load.leg / total >= DOMINANT ? 'leg'
    : upper / total < DOMINANT ? 'full_body'
    : load.push / upper >= DOMINANT ? 'push'
    : load.pull / upper >= DOMINANT ? 'pull'
    : 'upper';

  const big3Focus = [...new Set(exercises.flatMap(({ big3Family }) => big3Family ?? []))];
  const main = big3Focus.map((family) => BIG3_NAMES[family]).join(' و\u00a0');
  return {
    focus,
    labelAr: FOCUS_LABELS[focus],
    explanationAr:
      total === 0
        ? 'لسه مفيش تمارين تحدد يومك، فده روتين للجسم كله.'
        : main
          ? `على حسب تمارينك، وأهمها ${main}.`
          : 'على حسب تمارينك النهارده.',
    big3Focus,
  };
}

/** Whether a completed lift has already warmed the muscles this exercise needs. */
export function isAlreadyWarm(
  exercise: FocusExercise | undefined,
  others: readonly { exercise: FocusExercise | undefined; sets: readonly LoggedSet[] }[],
): boolean {
  const region = exercise && regionOf(exercise);
  return others.some(
    (other) => other.exercise && region && regionOf(other.exercise) === region && other.sets.some(isWorkingSet),
  );
}

// --- Routines ---

export type RoutineTiming = StretchRoutine['timing'];
export type RoutineKind = 'dynamic' | 'static' | 'snack';

/** A routine without a split is a short mobility snack, for any time of day. */
export const routineKind = ({ timing, splitTags }: Pick<StretchRoutine, 'timing' | 'splitTags'>): RoutineKind =>
  splitTags.length === 0 ? 'snack' : timing === 'pre_dynamic' ? 'dynamic' : 'static';

const FOCUS_TAGS: Record<DayFocus, StretchRoutine['splitTags'][number]> = {
  leg: 'lower', push: 'push', pull: 'pull', upper: 'upper', full_body: 'full_body',
};

export const fitsFocus = ({ splitTags }: Pick<StretchRoutine, 'splitTags'>, focus: DayFocus): boolean =>
  splitTags.includes(FOCUS_TAGS[focus]);

/** Dynamic before lifting, static after: `timing` is never relaxed to find a match. */
export const pickRoutine = (
  routines: readonly StretchRoutine[],
  timing: RoutineTiming,
  focus: DayFocus,
): StretchRoutine | undefined =>
  routines.find((routine) => routine.timing === timing && fitsFocus(routine, focus));
