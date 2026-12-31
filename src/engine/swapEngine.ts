import { MUSCLE_LABELS, PAIN_AREA_LABELS } from '../config/exerciseLabels.ts';
import type {
  EquipmentTag,
  Exercise,
  LoggedExercise,
  LoggedSet,
  MovementPattern,
  MuscleWeight,
  PainArea,
  TrainingProgram,
} from '../db/types.ts';
import { isCompleted, mergeSet } from './workoutMath.ts';

// Swap ranking (TRAINING_RULES.md section 5) and the edits a swap makes.

export type SwapReason = NonNullable<LoggedExercise['swapReason']>;

/** What a button asks the swap sheet to open with. */
export interface SwapRequest {
  reason: SwapReason;
  supportedOnly?: boolean;
  discomfortArea?: PainArea;
}

export interface SwapOptions extends SwapRequest {
  /** On unless `false`. */
  respectEquipment?: boolean;
  alreadyInSessionIds?: readonly string[];
}

export interface SwapInput {
  sourceExercise: Exercise;
  allExercises: readonly Exercise[];
  availableEquipment: readonly EquipmentTag[];
  options: SwapOptions;
}

export interface SwapCandidate {
  exercise: Exercise;
  /** Points of the formula, 0 to 110. */
  score: number;
  /** `score` out of what was reachable with these options. */
  matchPercent: number;
  /** Trains something similar. The rest are only worth showing to someone searching by name. */
  isRelevant: boolean;
  isCurated: boolean;
  isInSession: boolean;
  /** Never empty. */
  reasonsAr: string[];
  /** Present when the exercise loads the sore area at 2 or 3. */
  cautionAr?: string;
}

const POINTS = { pattern: 40, muscles: 35, supported: 25, lowerCns: 10 };

// --- Equipment ---

/** Worn to help, never needed to do the lift. */
const OPTIONAL_GEAR: ReadonlySet<EquipmentTag> = new Set(['belt', 'straps', 'bodyweight']);

/** An exercise that lists both tags of a pair works with either one. */
const EITHER_OR: readonly (readonly [EquipmentTag, EquipmentTag])[] = [
  ['cable', 'bands'],
  ['cable', 'machine'],
  ['dumbbell', 'kettlebell'],
];

/**
 * Every listed tag is needed (a bench press takes barbell and bench and rack), except:
 * bodyweight and worn gear never count, either tag of an `EITHER_OR` pair is enough,
 * and a chest pad may be an incline bench or part of a machine.
 */
export function hasEquipmentFor(
  { equipment }: Pick<Exercise, 'equipment'>,
  available: readonly EquipmentTag[],
): boolean {
  const has = (tag: EquipmentTag) => available.includes(tag);
  return equipment.every(
    (tag) =>
      OPTIONAL_GEAR.has(tag) ||
      has(tag) ||
      (tag === 'chest_support_pad' && (has('bench') || has('machine'))) ||
      EITHER_OR.some(
        ([a, b]) => (tag === a && equipment.includes(b) && has(b)) || (tag === b && equipment.includes(a) && has(a)),
      ),
  );
}

// --- Score ---

/** Weighted Jaccard, 0 to 1: shared factor over combined factor. */
export function muscleOverlap(a: readonly MuscleWeight[], b: readonly MuscleWeight[]): number {
  const left = new Map(a.map(({ muscle, factor }) => [muscle, factor as number]));
  const right = new Map(b.map(({ muscle, factor }) => [muscle, factor as number]));
  let shared = 0;
  let combined = 0;
  for (const muscle of new Set([...left.keys(), ...right.keys()])) {
    const x = left.get(muscle) ?? 0;
    const y = right.get(muscle) ?? 0;
    shared += Math.min(x, y);
    combined += Math.max(x, y);
  }
  return combined > 0 ? shared / combined : 0;
}

/** Below this, a different movement is not a replacement. */
const MIN_OVERLAP = 0.2;

/** Buckets rather than movements: a curl and a leg extension are both `isolation`. They score, but prove nothing. */
const LOOSE_PATTERNS: ReadonlySet<MovementPattern> = new Set(['isolation', 'prehab', 'conditioning', 'mobility']);

const SAME_PATTERN_AR: Record<MovementPattern, string> = {
  squat: 'نفس نمط الـ\u00a0Squat',
  hinge: 'نفس نمط الـ\u00a0Hinge',
  lunge: 'نفس نمط الـ\u00a0Lunge',
  horizontal_push: 'نفس نمط الزق لقدام',
  vertical_push: 'نفس نمط الزق لفوق',
  horizontal_pull: 'نفس نمط السحب الأفقي',
  vertical_pull: 'نفس نمط السحب من فوق',
  core_anti_extension: 'نفس نمط ثبات الـ\u00a0Core',
  core_rotation: 'نفس نمط جوانب ودوران الـ\u00a0Core',
  carry: 'نفس نمط الشيل والمشي',
  isolation: 'تمرين عزل زيه',
  prehab: 'تمرين وقاية زيه',
  conditioning: 'تمرين لياقة زيه',
  mobility: 'تمرين مرونة زيه',
};

const BACKREST_PATTERNS: ReadonlySet<MovementPattern> = new Set(['squat', 'horizontal_push', 'vertical_push']);

function supportReason({ equipment, movementPattern }: Exercise): string {
  if (equipment.includes('chest_support_pad')) return 'صدرك مسنود وضهرك مرتاح';
  return BACKREST_PATTERNS.has(movementPattern) ? 'ضهرك مسنود على الكرسي' : 'وضعك مسنود وثابت';
}

const directMuscles = ({ muscleWeights }: Exercise) =>
  muscleWeights.filter(({ factor }) => factor === 1).map(({ muscle }) => muscle);

/** Best replacement first. The source itself is never included. */
export function rankSwapCandidates({
  sourceExercise: source,
  allExercises,
  availableEquipment,
  options,
}: SwapInput): SwapCandidate[] {
  const { reason, supportedOnly = false, respectEquipment = true, discomfortArea, alreadyInSessionIds = [] } = options;
  const isTired = reason === 'fatigue' || reason === 'pain';
  const wantsSupport = supportedOnly || isTired;
  const curated = [...source.supportedSwapIds, ...source.directSwapIds];
  const reachable =
    POINTS.pattern +
    POINTS.muscles +
    (wantsSupport ? POINTS.supported : 0) +
    (isTired && source.cnsCost > 1 ? POINTS.lowerCns : 0);

  const sourceGear = source.equipment.filter((tag) => !OPTIONAL_GEAR.has(tag));

  const score = (exercise: Exercise): SwapCandidate => {
    const samePattern = exercise.movementPattern === source.movementPattern;
    const overlap = muscleOverlap(source.muscleWeights, exercise.muscleWeights);
    const lowerCns = exercise.cnsCost < source.cnsCost;
    const isCurated = curated.includes(exercise.id);
    const isRelevant =
      isCurated || overlap >= MIN_OVERLAP || (samePattern && !LOOSE_PATTERNS.has(source.movementPattern));
    const points =
      (samePattern ? POINTS.pattern : 0) +
      POINTS.muscles * overlap +
      (wantsSupport && exercise.isSupported ? POINTS.supported : 0) +
      (isTired && lowerCns ? POINTS.lowerCns : 0);

    const stress = discomfortArea ? (exercise.jointStress[discomfortArea] ?? 0) : 0;
    const sourceStress = discomfortArea ? (source.jointStress[discomfortArea] ?? 0) : 0;
    const sharedMuscles = directMuscles(source).filter((muscle) => directMuscles(exercise).includes(muscle));

    const reasonsAr = [
      samePattern && isRelevant && SAME_PATTERN_AR[source.movementPattern],
      sharedMuscles.length > 0 &&
        `بيشغّل ${sharedMuscles.slice(0, 2).map((muscle) => MUSCLE_LABELS[muscle]).join(' و')}`,
      exercise.isSupported && supportReason(exercise),
      lowerCns && 'أقل إجهاد عصبي',
      // A lighter load on the area, never a promise that it is safe.
      discomfortArea && stress < 2 && stress < sourceStress && `ضغط أقل على ${PAIN_AREA_LABELS[discomfortArea]}`,
      reason === 'busy' &&
        sourceGear.length > 0 &&
        !exercise.equipment.some((tag) => sourceGear.includes(tag)) &&
        'مش محتاج نفس المعدات',
    ].filter((text) => typeof text === 'string');

    return {
      exercise,
      score: Math.round(points * 10) / 10,
      matchPercent: Math.round((points / reachable) * 100),
      isRelevant,
      isCurated,
      isInSession: alreadyInSessionIds.includes(exercise.id),
      reasonsAr:
        reasonsAr.length > 0 ? reasonsAr : [overlap > 0 ? 'بيشارك في جزء من نفس العضلات' : 'تمرينة مختلفة عن الأصلية'],
      ...(discomfortArea &&
        stress >= 2 && { cautionAr: `ضغط ${stress === 3 ? 'عالي' : 'متوسط'} على ${PAIN_AREA_LABELS[discomfortArea]}` }),
    };
  };

  /** With pain, whatever loads the sore area goes below everything that does not. */
  const lowered = ({ cautionAr }: SwapCandidate) => Number(reason === 'pain' && cautionAr !== undefined);
  const curatedRank = ({ exercise }: SwapCandidate) => {
    const index = curated.indexOf(exercise.id);
    return index < 0 ? curated.length : index;
  };

  return allExercises
    .filter(
      (exercise) =>
        exercise.id !== source.id &&
        (!supportedOnly || exercise.isSupported) &&
        (!respectEquipment || hasEquipmentFor(exercise, availableEquipment)),
    )
    .map(score)
    .sort(
      (a, b) =>
        Number(b.isRelevant) - Number(a.isRelevant) ||
        lowered(a) - lowered(b) ||
        b.score - a.score ||
        curatedRank(a) - curatedRank(b), // Equal scores only.
    );
}

// --- Applying a swap ---

/**
 * The exercise a card first stood for. After A → B → C the card reads "instead of A":
 * A is what was planned, while B may never have been performed.
 */
export const swapRootId = ({ exerciseId, replacedFromExerciseId }: LoggedExercise): string =>
  replacedFromExerciseId ?? exerciseId;

export interface SessionSwap {
  toExerciseId: string;
  reason: SwapReason;
  /** Last working set of the new exercise. Weights are never carried over from the old one. */
  last?: Pick<LoggedSet, 'weight' | 'reps'> | undefined;
  ref1RMKg?: number | undefined;
  /** Only after the user confirmed it. Otherwise a card with completed sets stays, and the new one goes below. */
  discardCompleted?: boolean;
  newId: () => string;
}

/** Returns the same array when the swap makes no sense: card not found, or the new exercise is already there. */
export function swapInSession(
  exercises: readonly LoggedExercise[],
  fromExerciseId: string,
  { toExerciseId, reason, last, ref1RMKg, discardCompleted = false, newId }: SessionSwap,
): readonly LoggedExercise[] {
  const from = exercises.find(({ exerciseId }) => exerciseId === fromExerciseId);
  if (!from || exercises.some(({ exerciseId }) => exerciseId === toExerciseId)) return exercises;

  const completed = from.sets.filter(isCompleted);
  const planned = from.sets.filter((set) => !isCompleted(set) && !set.isWarmup);
  const rootId = swapRootId(from);
  const fresh = (reps: number) =>
    mergeSet({ setId: newId(), weight: last?.weight ?? 0, reps: last?.reps ?? reps }, {}, ref1RMKg);
  const replacement: LoggedExercise = {
    exerciseId: toExerciseId,
    // Back to the planned exercise: nothing is being replaced any more.
    ...(rootId !== toExerciseId && { replacedFromExerciseId: rootId, swapReason: reason }),
    sets: planned.length > 0 ? planned.map(({ reps }) => fresh(reps)) : [fresh(0)],
  };
  return exercises.flatMap((entry) => {
    if (entry !== from) return [entry];
    return completed.length > 0 && !discardCompleted ? [{ ...from, sets: completed }, replacement] : [replacement];
  });
}

/** Points the matching slots of one day at another exercise. Returns the same program when none match. */
export function applySwapToProgram(
  program: TrainingProgram,
  programDayId: string,
  fromExerciseId: string,
  toExerciseId: string,
): TrainingProgram {
  const matches = (exerciseId: string) => exerciseId === fromExerciseId;
  const day = program.days.find(({ dayId }) => dayId === programDayId);
  if (fromExerciseId === toExerciseId || !day?.slots.some((slot) => matches(slot.exerciseId))) return program;
  return {
    ...program,
    days: program.days.map((entry) =>
      entry === day
        ? {
            ...day,
            slots: day.slots.map((slot) => (matches(slot.exerciseId) ? { ...slot, exerciseId: toExerciseId } : slot)),
          }
        : entry,
    ),
  };
}

/** Remembers a favourite replacement. Choosing the original forgets it, and A ⇄ B never point at each other. */
export function withPreferredSwap(
  swaps: Readonly<Record<string, string>> | undefined,
  fromExerciseId: string,
  toExerciseId: string,
): Record<string, string> {
  const { [fromExerciseId]: _, [toExerciseId]: __, ...rest } = swaps ?? {};
  return fromExerciseId === toExerciseId ? rest : { ...rest, [fromExerciseId]: toExerciseId };
}

export function withoutPreferredSwap(
  swaps: Readonly<Record<string, string>> | undefined,
  fromExerciseId: string,
): Record<string, string> {
  const { [fromExerciseId]: _, ...rest } = swaps ?? {};
  return rest;
}
