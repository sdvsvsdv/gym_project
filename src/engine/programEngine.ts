import { MUSCLE_LABELS } from '../config/exerciseLabels.ts';
import { BIG3_LABELS, suggestedDays } from '../config/profileOptions.ts';
import type {
  AddonFocus,
  Big3Family,
  EquipmentTag,
  Exercise,
  LoggedSet,
  ProgramDay,
  ProgramExerciseSlot,
  TrainingProgram,
  UserProfile,
  WorkoutLog,
} from '../db/types.ts';
import { addDays } from '../utils/dates.ts';
import { normalizeMix, type GoalMix } from './goalMix.ts';
import { plannedSets, repBounds, scheduledWeekdays } from './programSchedule.ts';
import { hasEquipmentFor, rankSwapCandidates } from './swapEngine.ts';
import {
  buildVolumeReport,
  overlapBetween,
  overlapReasons,
  sessionStrain,
  type MuscleVolume,
  type Overlap,
  type OverlapKind,
  type SessionStrain,
} from './volumeEngine.ts';
import {
  calculateSessionCnsLoad,
  cnsTier,
  intensityMultiplier,
  rirToRpe,
  weeklyCnsTier,
  type CnsTier,
  type WeeklyCnsTier,
} from './workoutMath.ts';

export { condenseDay, plannedSets, resolveTodaySchedule, scheduledWeekdays } from './programSchedule.ts';

// Weekly programs from the goal mix (TRAINING_RULES.md sections 2 and 3), and a check of any plan with
// the same math that measures finished weeks.

type ExerciseMap = ReadonlyMap<string, Exercise>;

// --- Splits ---

/** `main` is a heavy lift at the start of the day. The rest follow in the order they are done. */
type Role = 'main' | 'compound' | 'isolation';

interface SplitDay {
  name: string;
  splitType: ProgramDay['splitType'];
  slots: readonly (readonly [Role, string])[];
}

const SPLITS: Record<number, readonly SplitDay[]> = {
  2: [
    {
      name: 'Full Body A',
      splitType: 'full_body',
      slots: [
        ['main', 'barbell_back_squat'],
        ['main', 'bench_press'],
        ['compound', 'barbell_row'],
        ['isolation', 'lying_leg_curl'],
        ['isolation', 'lateral_raise'],
        ['isolation', 'dumbbell_curl'],
      ],
    },
    {
      name: 'Full Body B',
      splitType: 'full_body',
      slots: [
        ['main', 'conventional_deadlift'],
        ['compound', 'overhead_press'],
        ['compound', 'lat_pulldown'],
        ['compound', 'leg_press'],
        ['compound', 'incline_bench_press'],
        ['isolation', 'triceps_pushdown'],
        ['isolation', 'face_pull'],
      ],
    },
  ],
  3: [
    {
      name: 'Full Body A',
      splitType: 'full_body',
      slots: [
        ['main', 'barbell_back_squat'],
        ['main', 'bench_press'],
        ['compound', 'barbell_row'],
        ['isolation', 'lateral_raise'],
        ['isolation', 'dumbbell_curl'],
        ['isolation', 'seated_calf_raise'],
      ],
    },
    {
      name: 'Full Body B',
      splitType: 'full_body',
      slots: [
        ['main', 'conventional_deadlift'],
        ['compound', 'overhead_press'],
        ['compound', 'lat_pulldown'],
        ['isolation', 'leg_extension'],
        ['isolation', 'triceps_pushdown'],
        ['isolation', 'face_pull'],
      ],
    },
    {
      name: 'Full Body C',
      splitType: 'full_body',
      slots: [
        ['compound', 'front_squat'],
        ['compound', 'incline_bench_press'],
        ['compound', 'seated_cable_row'],
        ['compound', 'hip_thrust'],
        ['isolation', 'lying_leg_curl'],
        ['isolation', 'lateral_raise'],
        ['isolation', 'dumbbell_curl'],
      ],
    },
  ],
  4: [
    {
      name: 'Lower A',
      splitType: 'lower',
      slots: [
        ['main', 'barbell_back_squat'],
        ['compound', 'romanian_deadlift'],
        ['compound', 'leg_press'],
        ['isolation', 'lying_leg_curl'],
        ['isolation', 'seated_calf_raise'],
      ],
    },
    {
      name: 'Upper A',
      splitType: 'upper',
      slots: [
        ['main', 'bench_press'],
        ['compound', 'barbell_row'],
        ['compound', 'seated_db_shoulder_press'],
        ['compound', 'lat_pulldown'],
        ['isolation', 'dumbbell_curl'],
        ['isolation', 'triceps_pushdown'],
        ['isolation', 'lateral_raise'],
      ],
    },
    {
      name: 'Lower B',
      splitType: 'lower',
      slots: [
        ['main', 'conventional_deadlift'],
        ['compound', 'hack_squat'],
        ['compound', 'hip_thrust'],
        ['isolation', 'leg_extension'],
        ['isolation', 'tibialis_raise'],
      ],
    },
    {
      name: 'Upper B',
      splitType: 'upper',
      slots: [
        ['main', 'overhead_press'],
        ['compound', 'incline_bench_press'],
        ['compound', 'weighted_pull_up'],
        ['compound', 'seated_cable_row'],
        ['isolation', 'lateral_raise'],
        ['isolation', 'face_pull'],
        ['isolation', 'dumbbell_curl'],
      ],
    },
  ],
  5: [
    {
      name: 'Lower A',
      splitType: 'lower',
      slots: [
        ['main', 'barbell_back_squat'],
        ['compound', 'romanian_deadlift'],
        ['compound', 'leg_press'],
        ['isolation', 'seated_calf_raise'],
      ],
    },
    {
      name: 'Upper A',
      splitType: 'upper',
      slots: [
        ['main', 'bench_press'],
        ['compound', 'barbell_row'],
        ['compound', 'seated_db_shoulder_press'],
        ['isolation', 'lateral_raise'],
        ['isolation', 'dumbbell_curl'],
        ['isolation', 'triceps_pushdown'],
      ],
    },
    {
      name: 'Pull',
      splitType: 'pull',
      slots: [
        ['main', 'conventional_deadlift'],
        ['compound', 'weighted_pull_up'],
        ['compound', 'seated_cable_row'],
        ['isolation', 'face_pull'],
        ['isolation', 'dumbbell_curl'],
      ],
    },
    {
      name: 'Push',
      splitType: 'push',
      slots: [
        ['main', 'overhead_press'],
        ['compound', 'incline_bench_press'],
        ['isolation', 'lateral_raise'],
        ['isolation', 'triceps_pushdown'],
        ['isolation', 'cable_external_rotation'],
      ],
    },
    {
      name: 'Lower B',
      splitType: 'lower',
      slots: [
        ['compound', 'hack_squat'],
        ['compound', 'hip_thrust'],
        ['compound', 'bulgarian_split_squat'],
        ['isolation', 'lying_leg_curl'],
        ['isolation', 'tibialis_raise'],
      ],
    },
  ],
  6: [
    {
      name: 'Push A',
      splitType: 'push',
      slots: [
        ['main', 'bench_press'],
        ['compound', 'seated_db_shoulder_press'],
        ['isolation', 'lateral_raise'],
        ['isolation', 'triceps_pushdown'],
      ],
    },
    {
      name: 'Pull A',
      splitType: 'pull',
      slots: [
        ['compound', 'barbell_row'],
        ['compound', 'lat_pulldown'],
        ['isolation', 'face_pull'],
        ['isolation', 'dumbbell_curl'],
      ],
    },
    {
      name: 'Legs A',
      splitType: 'lower',
      slots: [
        ['main', 'barbell_back_squat'],
        ['compound', 'romanian_deadlift'],
        ['isolation', 'leg_extension'],
        ['isolation', 'seated_calf_raise'],
      ],
    },
    {
      name: 'Push B',
      splitType: 'push',
      slots: [
        ['main', 'overhead_press'],
        ['compound', 'incline_bench_press'],
        ['isolation', 'lateral_raise'],
        ['isolation', 'cable_external_rotation'],
      ],
    },
    {
      name: 'Pull B',
      splitType: 'pull',
      slots: [
        ['main', 'conventional_deadlift'],
        ['compound', 'weighted_pull_up'],
        ['compound', 'seated_cable_row'],
        ['isolation', 'reverse_curl'],
      ],
    },
    {
      name: 'Legs B',
      splitType: 'lower',
      slots: [
        ['compound', 'hack_squat'],
        ['compound', 'hip_thrust'],
        ['isolation', 'lying_leg_curl'],
        ['isolation', 'tibialis_raise'],
      ],
    },
  ],
};

// --- Goal mix ---

/** Shares of the mix, with `hybrid` split between strength and conditioning. All 0 to 100. */
function focusOf(mix: GoalMix) {
  const { powerlifting, bodybuilding, crossfit, hybrid } = normalizeMix(mix);
  return { strength: powerlifting + hybrid / 2, size: bodybuilding, conditioning: crossfit + hybrid / 2 };
}
type Focus = ReturnType<typeof focusOf>;

/** Exercises that suit one goal better than the default of the split. */
const VARIANTS: readonly { when: (focus: Focus) => boolean; swaps: Record<string, string> }[] = [
  {
    // Size without a need for the big lifts: more stable, and easier on the lower back.
    when: ({ strength, size }) => size >= 50 && strength < 25,
    swaps: { barbell_row: 'chest_supported_row_machine', front_squat: 'pendulum_squat' },
  },
  {
    when: ({ strength }) => strength >= 60,
    swaps: { incline_bench_press: 'pause_bench_press', hack_squat: 'pause_squat' },
  },
  {
    when: ({ conditioning, size }) => conditioning >= 50 && size < 40,
    swaps: { leg_press: 'walking_lunge', hack_squat: 'walking_lunge', triceps_pushdown: 'dips' },
  },
];

/** The `compounds` add-on trades small exercises for ones that train more at once. */
const COMPOUND_FOR: Record<string, string> = {
  leg_extension: 'bulgarian_split_squat',
  triceps_pushdown: 'dips',
  dumbbell_curl: 'weighted_pull_up',
};

type Dose = Pick<ProgramExerciseSlot, 'targetSets' | 'repRange' | 'intensityType' | 'targetValue' | 'restSec' | 'notesAr'>;

const rpe = (targetSets: number, repRange: string, targetValue: number, restSec: number, notesAr?: string): Dose => ({
  targetSets,
  repRange,
  intensityType: 'rpe',
  targetValue,
  restSec,
  ...(notesAr && { notesAr }),
});
const hold = (targetSets: number, seconds: string, restSec: number): Dose => ({
  targetSets,
  repRange: `${seconds} ثانية`,
  intensityType: 'bodyweight',
  restSec,
});

/** Exercises counted in seconds or metres, or done as a finisher. */
const FIXED_DOSES: Record<string, Dose> = {
  hollow_body_hold: hold(3, '20-40', 60),
  side_plank_star: hold(3, '20-30', 60),
  copenhagen_plank: hold(2, '15-25', 60),
  l_sit_hold: hold(3, '10-20', 60),
  farmers_carry: rpe(3, '30-40 متر', 7.5, 90),
  suitcase_carry: rpe(3, '20-30 متر', 7.5, 60),
  sled_push: rpe(5, '20 متر', 7, 60, 'فينيشر لياقة: حمل متوسط ونَفَس ثابت، مش أقصى حاجة عندك.'),
  rowing_erg: rpe(5, '250 متر', 7, 60, 'فينيشر حوالي 10 دقايق: نفس السرعة في كل جولة.'),
  kettlebell_swing: rpe(5, '15', 7, 30, 'EMOM: ابدأ جولة مع أول كل دقيقة، وارتاح اللي فاضل منها.'),
};

/** Sets, reps, effort and rest that fit an exercise and the goal mix. */
function doseFor(exercise: Exercise, role: Role, focus: Focus): Dose {
  const fixed = FIXED_DOSES[exercise.id];
  if (fixed) return fixed;
  const { strength, size, conditioning } = focus;
  if (exercise.movementPattern.startsWith('core')) return rpe(3, '8-15', 7.5, 60);
  if (exercise.movementPattern === 'conditioning') return rpe(4, '12-15', 7, 60);

  if (role === 'main' && (exercise.cnsCost >= 4 || exercise.id === 'overhead_press')) {
    // Deadlifts cost more to recover from than they need in sets.
    const fewer = exercise.big3Family === 'deadlift' ? 1 : 0;
    if (strength >= 60) return rpe(5 - fewer, '3-5', strength >= 80 ? 8.5 : 8, 240);
    if (strength >= 30) return rpe(4 - fewer, '4-6', 8, 180);
    return size >= conditioning ? rpe(4 - fewer, '6-8', 8, 150) : rpe(3, '5-6', 7.5, 150);
  }
  if (exercise.isCompound) {
    if (strength >= 60) return rpe(3, '5-8', 7.5, 150);
    if (size >= 50) return rpe(3, '8-12', 8, 120);
    return size >= 25 ? rpe(3, '6-10', 7.5, 120) : rpe(3, '8-12', 7, 90);
  }
  if (exercise.isMinorAccessory) return rpe(size >= 50 ? 3 : 2, '12-20', 8, 60);
  return size >= 25 ? rpe(3, '10-15', 8.5, 75) : rpe(2, '10-15', 8, 60);
}

/** Slot for an exercise the user adds by hand. */
export const newSlot = (exercise: Exercise, goalMix: GoalMix, slotId: string): ProgramExerciseSlot => ({
  slotId,
  exerciseId: exercise.id,
  ...doseFor(exercise, 'compound', focusOf(goalMix)),
});

// --- Weekdays ---

/** Pairs of training days right after each other, Saturday to Sunday included. */
const backToBack = (weekdays: readonly number[]) =>
  weekdays.filter((weekday) => weekdays.includes((weekday + 1) % 7)).length;

/** `count` weekdays, from the preferred ones as far as they go, and as spread out as they allow. */
export function pickWeekdays(count: number, preferredDays: readonly number[]): number[] {
  const preferred = new Set(preferredDays.filter((day) => Number.isInteger(day) && day >= 0 && day <= 6));
  if (preferred.size === 0) return suggestedDays(count);
  const cost = (days: readonly number[]) =>
    // Preference first, then rest between days, then Friday off.
    -100 * days.filter((day) => preferred.has(day)).length + 10 * backToBack(days) + (days.includes(5) ? 1 : 0);
  const options = Array.from({ length: 128 }, (_, bits) =>
    [0, 1, 2, 3, 4, 5, 6].filter((day) => (bits >> day) & 1),
  ).filter(({ length }) => length === count);
  return options.reduce((best, days) => (cost(days) < cost(best) ? days : best));
}

// --- Generator ---

export interface GeneratorOptions {
  name?: string | undefined;
  goalMix: GoalMix;
  addons: readonly AddonFocus[];
  /** 2 to 6. */
  daysPerWeek: number;
  /** 0 is Sunday. */
  preferredDays: readonly number[];
  availableEquipment: readonly EquipmentTag[];
  /** On unless `false`. */
  respectEquipment?: boolean;
  /** Original exercise id → favourite replacement. */
  preferredSwaps?: Readonly<Record<string, string>> | undefined;
  /** On unless `false`. */
  applyPreferredSwaps?: boolean;
}

export interface Substitution {
  slotId: string;
  fromId: string;
  reason: 'preferred' | 'equipment';
}

export interface GeneratedProgram {
  program: Omit<TrainingProgram, 'id'>;
  /** What was changed from the standard split, and why. */
  substitutions: Substitution[];
  /** Exercises left out, because nothing similar fits the equipment. */
  droppedIds: string[];
}

export const MIN_DAYS = 2;
export const MAX_DAYS = 6;
/** Add-ons push small exercises out above this. */
const MAX_SLOTS = 8;
/** Below this, a day is filled up with whatever the equipment allows. */
const MIN_SLOTS = 4;

export const daysLabel = (count: number) => (count === 1 ? 'يوم واحد' : count === 2 ? 'يومين' : `${count} أيام`);

/** Keeps the number next to «أيام» instead of joining the Latin name before it. */
const RLM = '\u200f';

function defaultName(focus: Focus, days: number): string {
  const { strength, size, conditioning } = focus;
  const style =
    strength >= 65 ? 'Powerlifting'
    : strength >= 30 && size >= 30 ? 'Powerbuilding'
    : size >= 60 ? 'Bodybuilding'
    : conditioning >= 60 ? 'CrossFit'
    : 'Hybrid';
  return `${style} ${RLM}${daysLabel(days)}`;
}

interface DraftSlot {
  role: Role;
  exercise: Exercise;
  slot: ProgramExerciseSlot;
  /** Part of the split, not of an add-on. */
  isBase: boolean;
}
interface DraftDay {
  split: SplitDay;
  slots: DraftSlot[];
}

/** A full week from the goal mix, the equipment and the favourite swaps. */
export function generateProgramFromProfile(
  options: GeneratorOptions,
  exercises: readonly Exercise[],
  { newId, now }: { newId: () => string; now: string },
): GeneratedProgram {
  const { addons, availableEquipment, preferredSwaps = {}, respectEquipment = true, applyPreferredSwaps = true } = options;
  const goalMix = normalizeMix(options.goalMix);
  const focus = focusOf(goalMix);
  const count = Math.min(MAX_DAYS, Math.max(MIN_DAYS, Math.round(options.daysPerWeek) || 3));
  const exerciseMap: ExerciseMap = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const fits = (exercise: Exercise) => !respectEquipment || hasEquipmentFor(exercise, availableEquipment);
  const substitutions: Substitution[] = [];
  const dropped = new Set<string>();

  /** Adds an exercise to a day, or what stands in for it. `reserved` are the others still to come. */
  const place = (day: DraftDay, role: Role, id: string, isBase: boolean, reserved: readonly string[] = []): boolean => {
    const inDay = new Set([...day.slots.map(({ exercise }) => exercise.id), ...reserved]);
    const slotId = newId();
    let exercise = exerciseMap.get(id);
    let reason: Substitution['reason'] | undefined;

    const favourite = applyPreferredSwaps ? exerciseMap.get(preferredSwaps[id] ?? '') : undefined;
    if (favourite && favourite.id !== id && fits(favourite) && !inDay.has(favourite.id)) {
      exercise = favourite;
      reason = 'preferred';
    }
    if (!exercise || (fits(exercise) && inDay.has(exercise.id))) return false;
    if (!fits(exercise)) {
      const source = exercise;
      exercise = rankSwapCandidates({
        sourceExercise: source,
        allExercises: exercises,
        availableEquipment,
        options: { reason: 'preference', respectEquipment, alreadyInSessionIds: [...inDay] },
      }).find((candidate) => candidate.isRelevant && !candidate.isInSession)?.exercise;
      reason = 'equipment';
      if (!exercise) {
        dropped.add(source.id);
        return false;
      }
    }
    if (reason) substitutions.push({ slotId, fromId: id, reason });
    const slot = { slotId, exerciseId: exercise.id, ...doseFor(exercise, role, focus) };
    day.slots.push({ role, exercise, slot, isBase });
    return true;
  };

  // 1. The split, in the flavour of the goal mix.
  const variant = Object.assign({}, ...VARIANTS.filter(({ when }) => when(focus)).map(({ swaps }) => swaps)) as Record<string, string>;
  const isolationLimit = focus.size >= 50 ? 3 : focus.conditioning >= 50 ? 1 : 2;
  const days = SPLITS[count]!.map((split): DraftDay => {
    let isolations = 0;
    const wanted = split.slots
      .filter(([role]) => role !== 'isolation' || ++isolations <= isolationLimit)
      .map(([role, id]) => {
        const varied = variant[id] ?? id;
        return [role, (addons.includes('compounds') && role === 'isolation' && COMPOUND_FOR[varied]) || varied] as const;
      })
      .filter(([, id], index, all) => all.findIndex(([, other]) => other === id) === index);
    const day: DraftDay = { split, slots: [] };
    wanted.forEach(([role, id], index) => place(day, role, id, true, wanted.slice(index + 1).map(([, other]) => other)));
    return day;
  });

  // 2. Which weekday each one lands on.
  const weekdays = pickWeekdays(count, options.preferredDays);
  const week = arrangeDays(days, weekdays, exerciseMap);

  // 3. Finishers and add-ons, where they disturb the least.
  const setsOf = (day: DraftDay) => day.slots.reduce((sum, { slot }) => sum + slot.targetSets, 0);
  const isBeforeDeadlift = (index: number) => {
    const after = (weekdays[index]! + 1) % 7;
    const next = week[weekdays.indexOf(after)];
    return weekdays.includes(after) && next !== undefined && next.slots.some(({ exercise }) => heavyFamily(exercise) === 'deadlift');
  };
  const spread = (ids: readonly string[], avoid: (day: DraftDay, index: number) => boolean = () => false) => {
    const used = new Set<DraftDay>();
    for (const id of ids) {
      const free = week.filter(
        (day, index) => !used.has(day) && !avoid(day, index) && !day.slots.some(({ exercise }) => exercise.id === id),
      );
      const day = free.sort((a, b) => setsOf(a) - setsOf(b))[0];
      if (!day) return;
      used.add(day);
      if (!place(day, 'isolation', id, false)) continue;
      if (day.slots.length > MAX_SLOTS) {
        // The new one goes when there is nothing smaller to give up.
        const extra = day.slots.filter(({ role, isBase }) => isBase && role === 'isolation').at(-1) ?? day.slots.at(-1);
        day.slots = day.slots.filter((slot) => slot !== extra);
      }
    }
  };

  const finishers = focus.conditioning >= 40 ? 2 : focus.conditioning >= 20 ? 1 : 0;
  // Never on the day before heavy deadlifts, nor swings after them.
  spread(['sled_push', 'rowing_erg'].slice(0, finishers), (_, index) => isBeforeDeadlift(index));
  if (focus.conditioning >= 50) spread(['kettlebell_swing'], (day, index) => isBeforeDeadlift(index) || hasHeavyHinge(day));
  spread(addons.includes('core') ? ['hanging_leg_raise', 'pallof_press', 'side_plank_star'] : ['hanging_leg_raise', 'pallof_press']);
  if (addons.includes('grip')) spread(['farmers_carry', 'wrist_curl'], (_, index) => isBeforeDeadlift(index));
  if (addons.includes('mobility')) spread(['copenhagen_plank', 'cable_external_rotation', 'tibialis_raise']);

  // 4. Little equipment can leave a day short.
  week.forEach((day, index) => {
    const spare = exercises.filter((exercise) => !exercise.isCustom && fits(exercise) && exercise.movementPattern !== 'conditioning');
    // A different start each day, so they do not all end up the same.
    const rotated = spare.map((_, i) => spare[(i + index * 3) % spare.length]!);
    for (const { id } of rotated.sort((a, b) => Number(b.isCompound) - Number(a.isCompound))) {
      if (day.slots.length >= MIN_SLOTS) break;
      if (!day.slots.some(({ exercise }) => exercise.id === id)) place(day, 'compound', id, true);
    }
  });

  // 5. Finishers close the day, and days that still clash with the one before give up a few sets.
  for (const day of week) {
    const isFinisher = ({ exercise }: DraftSlot) => exercise.movementPattern === 'conditioning';
    day.slots = [...day.slots.filter((slot) => !isFinisher(slot)), ...day.slots.filter(isFinisher)];
  }
  easeClashes(week, weekdays, exerciseMap);

  const inUse = new Set(week.flatMap(({ slots }) => slots.map(({ slot }) => slot.slotId)));
  return {
    program: {
      name: options.name?.trim() || defaultName(focus, count),
      goalMixSnapshot: goalMix,
      blockType: 'general',
      weekCount: 1,
      currentWeek: 1,
      days: week.map(({ split, slots }, index): ProgramDay => {
        const family = slots[0]?.exercise.big3Family;
        return {
          dayId: newId(),
          labelAr: family ? `${split.name} · ${BIG3_LABELS[family]}` : split.name,
          splitType: split.splitType,
          weekday: weekdays[index]!,
          slots: slots.map(({ slot }, i) =>
            i === 0 && addons.includes('mobility')
              ? { ...slot, notesAr: 'قبلها 5 دقايق حركة للحوض والأنكل والكتف.' }
              : slot,
          ),
        };
      }),
      isActive: false,
      createdAt: now,
      updatedAt: now,
    },
    substitutions: substitutions.filter(({ slotId }) => inUse.has(slotId)),
    droppedIds: [...dropped],
  };
}

/** Heavy lifts that load the spine. Romanian deadlifts are too light to count. */
const heavyFamily = ({ big3Family, cnsCost }: Exercise): Big3Family | undefined =>
  cnsCost >= 4 && big3Family !== 'bench' ? big3Family : undefined;
const hasHeavyHinge = ({ slots }: DraftDay) => slots.some(({ exercise }) => heavyFamily(exercise) === 'deadlift');

/** Order of days with the fewest clashes on days right after each other. Ties keep the order of the split. */
function arrangeDays(days: readonly DraftDay[], weekdays: readonly number[], exerciseMap: ExerciseMap): DraftDay[] {
  const planned = days.map(({ slots }) => plannedStrain(slots.map(({ slot }) => slot), exerciseMap));
  const clash = planned.map((first) =>
    planned.map((second) => {
      const { kinds, spinal } = plannedOverlap(first, second);
      return (spinal ? 100 : 0) + kinds.size * 10;
    }),
  );
  const nextTo = weekdays.map((weekday) => weekdays.indexOf((weekday + 1) % 7));
  let best = { cost: Infinity, order: days.map((_, index) => index) };
  const visit = (order: number[], left: readonly number[]) => {
    if (left.length === 0) {
      const cost = order.reduce(
        (sum, day, at) => sum + (nextTo[at]! >= 0 ? clash[day]![order[nextTo[at]!]!]! : 0) + Math.abs(day - at),
        0,
      );
      if (cost < best.cost) best = { cost, order };
      return;
    }
    for (const day of left) visit([...order, day], left.filter((other) => other !== day));
  };
  visit([], best.order);
  return best.order.map((index) => days[index]!);
}

/** Sets given up at most, over the whole week. */
const MAX_EASED_SETS = 8;

/** Takes single sets off the hardest assistance work of a day that comes too soon after another. */
function easeClashes(week: readonly DraftDay[], weekdays: readonly number[], exerciseMap: ExerciseMap): void {
  const strainOf = ({ slots }: DraftDay) => plannedStrain(slots.map(({ slot }) => slot), exerciseMap);
  const easeOne = () =>
    week.some((second, index) => {
      const first = week[weekdays.indexOf((weekdays[index]! + 6) % 7)];
      if (!first) return false;
      const { kinds } = plannedOverlap(strainOf(first), strainOf(second));
      if (!kinds.has('cns') && !kinds.has('axial')) return false;
      const backLoad = ({ exercise }: DraftSlot) => (kinds.has('axial') ? (exercise.jointStress.lower_back ?? 0) : 0);
      const [hardest] = second.slots
        .filter(({ role, slot }) => role !== 'main' && slot.targetSets > 2)
        .sort((a, b) => backLoad(b) - backLoad(a) || b.exercise.cnsCost - a.exercise.cnsCost);
      if (!hardest) return false;
      hardest.slot = { ...hardest.slot, targetSets: hardest.slot.targetSets - 1 };
      return true;
    });
  for (let eased = 0; eased < MAX_EASED_SETS && easeOne(); eased += 1);
}

// --- Ready-made templates ---

export interface StarterTemplate {
  id: string;
  name: string;
  descriptionAr: string;
  daysPerWeek: number;
  goalMix: GoalMix;
  addons: readonly AddonFocus[];
}

/** Starting points for the generator, which still fits them to the user's equipment and swaps. */
export const STARTER_TEMPLATES: readonly StarterTemplate[] = [
  {
    id: 'full_body_3',
    name: `Full Body ${RLM}3 أيام`,
    descriptionAr: 'الجسم كله 3 مرات في الأسبوع. أحسن بداية لو وقتك قليل.',
    daysPerWeek: 3,
    goalMix: { powerlifting: 35, bodybuilding: 65, crossfit: 0, hybrid: 0 },
    addons: [],
  },
  {
    id: 'powerbuilding_4',
    name: `Powerbuilding Upper/Lower ${RLM}4 أيام`,
    descriptionAr: 'Big 3 تقيل في الأول، وبعده شغل حجم للعضلات.',
    daysPerWeek: 4,
    goalMix: { powerlifting: 50, bodybuilding: 50, crossfit: 0, hybrid: 0 },
    addons: [],
  },
  {
    id: 'power_conditioning_4',
    name: 'باور + لياقة 4 أيام',
    descriptionAr: 'قوة في الأساسيات، وفينيشر قصير بعيد عن يوم الـ\u00a0Deadlift.',
    daysPerWeek: 4,
    goalMix: { powerlifting: 60, bodybuilding: 0, crossfit: 40, hybrid: 0 },
    addons: ['grip'],
  },
  {
    id: 'hybrid_5',
    name: `Hybrid ${RLM}5 أيام`,
    descriptionAr: 'Upper/Lower مع Push و Pull: قوة وحجم ونَفَس في أسبوع واحد.',
    daysPerWeek: 5,
    goalMix: { powerlifting: 30, bodybuilding: 30, crossfit: 10, hybrid: 30 },
    addons: ['core'],
  },
  {
    id: 'ppl_6',
    name: `PPL ${RLM}6 أيام`,
    descriptionAr: 'Push / Pull / Legs مرتين. للي بيحب الجيم ونومه مظبوط.',
    daysPerWeek: 6,
    goalMix: { powerlifting: 20, bodybuilding: 80, crossfit: 0, hybrid: 0 },
    addons: [],
  },
];

// --- Audit of a plan ---

/** A Sunday. Only the distance between days matters. */
const REFERENCE_SUNDAY = '2024-01-07';

/** The plan written as a finished session, so it goes through the same math as real ones. */
function plannedLog(slots: readonly ProgramExerciseSlot[], weekday: number, id = ''): WorkoutLog {
  const date = addDays(REFERENCE_SUNDAY, weekday);
  const at = `${date}T12:00:00.000Z`;
  return {
    id,
    date,
    titleAr: '',
    startedAt: at,
    endedAt: at,
    exercises: slots.map((slot) => {
      const { intensityType, targetValue } = slot;
      const known = typeof targetValue === 'number' && Number.isFinite(targetValue) ? targetValue : undefined;
      const set: LoggedSet = {
        setId: '',
        weight: 0,
        reps: repBounds(slot.repRange)?.low ?? 0,
        completedAt: at,
        ...(known !== undefined && intensityType === 'rpe' && { rpe: known }),
        ...(known !== undefined && intensityType === 'rir' && { rpe: rirToRpe(known) }),
        ...(known !== undefined && intensityType === 'percent_1rm' && { percent1RM: known }),
      };
      return { exerciseId: slot.exerciseId, sets: Array.from({ length: plannedSets(slot) }, () => set) };
    }),
  };
}

interface PlannedStrain extends SessionStrain {
  /** Squats or deadlifts planned for three sets or more that are not easy. */
  heavy: ReadonlySet<Big3Family>;
}

const HEAVY_SETS = 3;

function plannedStrain(slots: readonly ProgramExerciseSlot[], exerciseMap: ExerciseMap): PlannedStrain {
  const log = plannedLog(slots, 0);
  const heavy = new Set<Big3Family>();
  for (const { exerciseId, sets } of log.exercises) {
    const exercise = exerciseMap.get(exerciseId);
    const family = exercise && heavyFamily(exercise);
    const isHard = (set: LoggedSet) => intensityMultiplier(set.rpe, set.percent1RM) >= 1;
    if (family && sets.filter(isHard).length >= HEAVY_SETS) heavy.add(family);
  }
  return { ...sessionStrain(log, exerciseMap), heavy };
}

/** The rules for finished sessions, plus one for plans: heavy squats and deadlifts want a day between them. */
function plannedOverlap(first: PlannedStrain, second: PlannedStrain): Overlap & { spinal: boolean } {
  const { kinds, muscles } = overlapBetween(first, second);
  const spinal =
    (first.heavy.has('squat') && second.heavy.has('deadlift')) ||
    (first.heavy.has('deadlift') && second.heavy.has('squat'));
  if (spinal) kinds.add('axial');
  return { kinds, muscles, spinal };
}

export interface PlannedDay {
  dayId: string;
  labelAr: string;
  /** Missing for a day without exercises. */
  weekday?: number;
  sets: number;
  cnsLoad: number;
  tier: CnsTier;
  /** Rest and lifting, without warming up. */
  minutes: number;
}

export interface PlannedOverlap {
  from: PlannedDay;
  to: PlannedDay;
  kinds: OverlapKind[];
  textAr: string;
  fixAr: string;
}

export interface ProgramAudit {
  /** In the order of the program. */
  days: PlannedDay[];
  weeklySets: number;
  weeklyCns: number;
  weeklyTier: WeeklyCnsTier;
  /** Effective sets of one week against the weekly target. */
  muscles: MuscleVolume[];
  neglected: MuscleVolume[];
  overlaps: PlannedOverlap[];
  /** The program has no weekdays, so an evenly spread week was assumed. */
  assumesWeekdays: boolean;
  /** Slots whose exercise is no longer in the library. */
  unknownSlots: number;
}

const SECONDS_PER_SET = 45;
const round1 = (value: number) => Math.round(value * 10) / 10;

/** Volume, fatigue and clashes of a week that has not happened yet. Safe on an empty program. */
export function analyzePlannedProgram(
  program: Pick<TrainingProgram, 'days'>,
  exercises: readonly Exercise[],
  profile?: Pick<UserProfile, 'goalMix' | 'addons'>,
): ProgramAudit {
  const exerciseMap: ExerciseMap = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const filled = program.days.filter(({ slots }) => slots.length > 0);
  const known = scheduledWeekdays(program);
  const spreadOut = suggestedDays(Math.max(MIN_DAYS, filled.length));
  const weekdayOf = (day: ProgramDay) => known?.get(day) ?? spreadOut[filled.indexOf(day)] ?? filled.indexOf(day) % 7;

  const days = program.days.map((day): PlannedDay => {
    const log = plannedLog(day.slots, 0);
    const cnsLoad = calculateSessionCnsLoad(log.exercises, exerciseMap);
    const seconds = day.slots.reduce(
      (sum, slot) => sum + plannedSets(slot) * (SECONDS_PER_SET + Math.max(0, slot.restSec || 0)),
      0,
    );
    return {
      dayId: day.dayId,
      labelAr: day.labelAr,
      ...(day.slots.length > 0 && { weekday: weekdayOf(day) }),
      sets: day.slots.reduce((sum, slot) => sum + plannedSets(slot), 0),
      cnsLoad,
      tier: cnsTier(cnsLoad),
      minutes: Math.round(seconds / 300) * 5,
    };
  });

  const saturday = addDays(REFERENCE_SUNDAY, 6);
  const report = buildVolumeReport({
    todayDate: saturday,
    now: Date.parse(`${saturday}T23:00:00.000Z`),
    window: 'last7',
    logs: filled.map((day) => plannedLog(day.slots, weekdayOf(day), day.dayId)),
    exerciseMap,
    attendance: [],
    painReports: [],
    profile,
  });

  const training = filled
    .map((day) => ({
      planned: days.find(({ dayId }) => dayId === day.dayId)!,
      weekday: weekdayOf(day),
      strain: plannedStrain(day.slots, exerciseMap),
    }))
    .sort((a, b) => a.weekday - b.weekday);
  // The week repeats, so Saturday is followed by Sunday.
  const pairs = training.flatMap((first) =>
    training
      .filter((second) => second !== first && second.weekday === (first.weekday + 1) % 7)
      .map((second) => ({ first, second })),
  );
  const overlaps = pairs.flatMap(({ first, second }): PlannedOverlap[] => {
    const overlap = plannedOverlap(first.strain, second.strain);
    if (overlap.kinds.size === 0) return [];
    return [
      {
        from: first.planned,
        to: second.planned,
        kinds: [...overlap.kinds],
        textAr: overlap.spinal ? `Squat و Deadlift تقال ورا بعض. ${overlapReasons(overlap)}` : overlapReasons(overlap),
        fixAr: overlap.kinds.has('axial')
          ? 'سيب يوم بينهم، أو بدّل ترتيب الأيام، أو حط سحب مدعوم (صدرك مسنود) بدل الحر.'
          : 'سيب يوم بينهم، أو بدّل ترتيب الأيام، أو شيل مجموعة من واحد فيهم.',
      },
    ];
  });

  const peakTwoDays = Math.max(0, ...pairs.map(({ first, second }) => first.planned.cnsLoad + second.planned.cnsLoad));
  const weeklyCns = round1(days.reduce((sum, { cnsLoad }) => sum + cnsLoad, 0));
  return {
    days,
    weeklySets: days.reduce((sum, { sets }) => sum + sets, 0),
    weeklyCns,
    weeklyTier: weeklyCnsTier(weeklyCns, peakTwoDays),
    muscles: report.muscles,
    neglected: report.neglected,
    overlaps,
    assumesWeekdays: known === undefined,
    unknownSlots: filled.flatMap(({ slots }) => slots).filter(({ exerciseId }) => !exerciseMap.has(exerciseId)).length,
  };
}

/** Names of the least trained muscles, for one line of text. */
export const neglectedNames = ({ neglected }: ProgramAudit, count: number): string =>
  neglected.slice(0, count).map(({ muscle }) => MUSCLE_LABELS[muscle]).join('، ');
