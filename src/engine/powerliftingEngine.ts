import type {
  Big3Family,
  EquipmentTag,
  Exercise,
  ISODate,
  ProgramDay,
  ProgramExerciseSlot,
  ProgramSystemId,
  TrainingProgram,
  UserProfile,
  WorkoutLog,
} from '../db/types.ts';
import { toISODate } from '../utils/dates.ts';
import { bestDayOrder, pickWeekdays, type GeneratedProgram, type Substitution } from './programEngine.ts';
import { POWERLIFTING_SYSTEMS, type PowerliftingSystem, type SlotDose } from './powerliftingSystems.ts';
import { hasEquipmentFor, rankSwapCandidates } from './swapEngine.ts';
import { bestHistoricalE1RM, topE1RM } from './workoutMath.ts';

export { POWERLIFTING_SYSTEMS, type LifterLevel, type PowerliftingSystem, type SlotDose } from './powerliftingSystems.ts';
export { resolvePercent1RMWeight, TRAINING_MAX_PCT } from './slotLoads.ts';

// Systems, intensity zones, sticking points and the commitment window (TRAINING_RULES.md section 4).

export const BIG3: readonly Big3Family[] = ['squat', 'bench', 'deadlift'];

/** Competition lifts, whose numbers can be compared with each other. */
const MAIN_LIFT_IDS: Record<Big3Family, readonly string[]> = {
  squat: ['barbell_back_squat', 'low_bar_squat'],
  bench: ['bench_press', 'pause_bench_press'],
  deadlift: ['conventional_deadlift', 'sumo_deadlift'],
};

/** Arabic counting: أسبوع واحد، أسبوعين، 3 أسابيع، 12 أسبوع. */
export function weeksLabel(count: number): string {
  if (count === 1) return 'أسبوع واحد';
  if (count === 2) return 'أسبوعين';
  return `${count} ${count >= 3 && count <= 10 ? 'أسابيع' : 'أسبوع'}`;
}

export const findSystem = (id: string | undefined): PowerliftingSystem | undefined =>
  POWERLIFTING_SYSTEMS.find((system) => system.id === id);

// --- Generator ---

export interface PowerliftingOptions {
  name?: string | undefined;
  /** 0 is Sunday. */
  preferredDays: readonly number[];
  availableEquipment: readonly EquipmentTag[];
  preferredSwaps?: Readonly<Record<string, string>> | undefined;
  commitmentWeeks?: number;
}

export const MIN_COMMITMENT = 1;
export const MAX_COMMITMENT = 52;
const clampWeeks = (weeks: number) => Math.min(MAX_COMMITMENT, Math.max(MIN_COMMITMENT, Math.round(weeks) || MIN_COMMITMENT));

/** Fewer exercises than this and the day is filled up with whatever the equipment allows. */
const MIN_SLOTS = 3;

/** Percentages mean nothing on another kind of lift, so a stand-in is trained by effort. */
function byEffort({ waves, percentBase: _, capRpe: __, ...dose }: SlotDose): SlotDose {
  if (dose.intensityType !== 'percent_1rm') return dose;
  const { targetValue: percent = 75 } = dose;
  return {
    ...dose,
    targetSets: Math.min(5, waves?.[0]?.length ?? dose.targetSets),
    intensityType: 'rpe',
    targetValue: percent < 70 ? 7 : 8,
  };
}

/** Fits a taper to the agreed weeks: a short block starts later, a long one repeats its first week. */
function fitPeak(dose: SlotDose, weeks: number): SlotDose {
  if (!dose.waves) return dose;
  const extra = weeks - dose.waves.length;
  const waves =
    extra > 0 ? [...Array.from({ length: extra }, () => dose.waves![0]!), ...dose.waves] : dose.waves.slice(-weeks);
  const first = waves[0]!;
  return { ...dose, waves, targetSets: first.length, repRange: String(first[0]!.reps), targetValue: Math.max(...first.map(({ percent }) => percent)) };
}

/** A week of a classic system, fitted to the equipment and favourite swaps. Not active until the user says so. */
export function generatePowerliftingProgram(
  systemId: ProgramSystemId,
  options: PowerliftingOptions,
  exercises: readonly Exercise[],
  { newId, now }: { newId: () => string; now: string },
): GeneratedProgram {
  const system = findSystem(systemId)!;
  const { availableEquipment, preferredSwaps = {} } = options;
  const commitmentWeeks = clampWeeks(options.commitmentWeeks ?? system.commitmentWeeks.suggested);
  const exerciseMap = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const fits = (exercise: Exercise) => hasEquipmentFor(exercise, availableEquipment);
  const substitutions: Substitution[] = [];
  const dropped = new Set<string>();

  const built = system.days.map((day, dayIndex) => {
    const slots: ProgramExerciseSlot[] = [];
    const wanted = day.slots.map(([id]) => id);
    day.slots.forEach(([id, template], index) => {
      const taken = new Set([...slots.map(({ exerciseId }) => exerciseId), ...wanted.slice(index + 1)]);
      const original = exerciseMap.get(id);
      if (!original) return;
      let exercise: Exercise | undefined = original;
      let reason: Substitution['reason'] | undefined;
      const favourite = exerciseMap.get(preferredSwaps[id] ?? '');
      if (favourite && favourite.id !== id && fits(favourite) && !taken.has(favourite.id)) {
        exercise = favourite;
        reason = 'preferred';
      } else if (!fits(original) || taken.has(id)) {
        reason = 'equipment';
        exercise = rankSwapCandidates({
          sourceExercise: original,
          allExercises: exercises,
          availableEquipment,
          options: { reason: 'preference', alreadyInSessionIds: [...taken] },
        }).find((candidate) => candidate.isRelevant && !candidate.isInSession)?.exercise;
      }
      if (!exercise) {
        dropped.add(id);
        return;
      }
      const slotId = newId();
      if (reason) substitutions.push({ slotId, fromId: id, reason });
      const sameLift = exercise.id === id || (exercise.big3Family !== undefined && exercise.big3Family === original.big3Family);
      const dose = system.id === 'peaking' ? fitPeak(template, commitmentWeeks) : template;
      slots.push({ slotId, exerciseId: exercise.id, ...structuredClone(sameLift ? dose : byEffort(dose)) });
    });
    // Little equipment can leave a day short. A different start each day, so they do not all end up the same.
    const spare = exercises.filter((exercise) => !exercise.isCustom && fits(exercise) && exercise.movementPattern !== 'conditioning');
    for (let i = 0; i < spare.length && slots.length < MIN_SLOTS; i += 1) {
      const { id } = spare[(i + dayIndex * 3) % spare.length]!;
      if (slots.some(({ exerciseId }) => exerciseId === id)) continue;
      slots.push({ slotId: newId(), exerciseId: id, targetSets: 3, repRange: '8-12', intensityType: 'rpe', targetValue: 7.5, restSec: 90 });
    }
    return { day, slots };
  });

  const weekdays = pickWeekdays(system.daysPerWeek, options.preferredDays);
  const order = system.keepsOrder ? built.map((_, index) => index) : bestDayOrder(built.map(({ slots }) => slots), weekdays, exerciseMap);
  return {
    program: {
      name: options.name?.trim() || system.titleEn,
      goalMixSnapshot: { powerlifting: 100, bodybuilding: 0, crossfit: 0, hybrid: 0 },
      blockType: system.blockType,
      weekCount: Math.max(...built.flatMap(({ slots }) => slots.map(({ waves }) => waves?.length ?? 1)), 1),
      currentWeek: 1,
      programSystem: system.id,
      commitmentWeeks,
      days: order.map((from, index): ProgramDay => {
        const { day, slots } = built[from]!;
        return { dayId: newId(), labelAr: day.name, splitType: day.splitType, weekday: weekdays[index]!, slots };
      }),
      isActive: false,
      createdAt: now,
      updatedAt: now,
    },
    substitutions,
    droppedIds: [...dropped],
  };
}

// --- Intensity zones ---

export interface IntensityZone {
  percent: 100 | 90 | 80 | 70;
  rangeAr: string;
  nameAr: string;
  repsAr: string;
  setsAr: string;
  rpeAr: string;
  whenAr: string;
  ruleAr: string;
  /** Rare on purpose: shown in amber. */
  isRare?: boolean;
}

export const INTENSITY_ZONES: readonly IntensityZone[] = [
  {
    percent: 100, rangeAr: '95–100%', nameAr: 'اختبار / ذروة', repsAr: '1', setsAr: '1', rpeAr: '9.5–10', isRare: true,
    whenAr: 'يوم اختبار أو بطولة بس، بعد بلوك Peaking وراحة.',
    ruleAr: 'مش كل أسبوع! الماكس بيقيس القوة، مش بيبنيها. كل 3–4 شهور كفاية، ومع Spotter.',
  },
  {
    percent: 90, rangeAr: '88–93%', nameAr: 'تقيل ومهارة', repsAr: '1–3', setsAr: '1–2', rpeAr: '8–9',
    whenAr: 'بلوك قوة أو آخر أسابيع قبل الاختبار.',
    ruleAr: 'Top set واحدة، وبعدها Back-offs أخف. لو البار بطّأ أوي، اكتفي بيها.',
  },
  {
    percent: 80, rangeAr: '80–87%', nameAr: 'شغل القوة الأساسي', repsAr: '3–6', setsAr: '3–5', rpeAr: '7.5–9',
    whenAr: 'معظم أسابيع السنة. هنا القوة بتتبني.',
    ruleAr: 'سيب عدة أو اتنين في الخزنة، وزوّد لما كل المجموعات تبقى نضيفة.',
  },
  {
    percent: 70, rangeAr: '70–79%', nameAr: 'حجم وتكنيك', repsAr: '5–8', setsAr: '3–5', rpeAr: '6.5–8',
    whenAr: 'بلوك تجميع، أو وانت بتثبّت تعديل في التكنيك.',
    ruleAr: 'كل عدة شبه اللي قبلها. ده مش وزن خفيف، ده وزن بتتعلم عليه.',
  },
];

// --- Top sets and back-offs ---

export type SetGoal = 'strength' | 'size' | 'speed';
export type WeekPhase = 'accumulation' | 'strength' | 'peaking' | 'deload' | 'test';
export type Readiness = 'fresh' | 'normal' | 'tired';

export interface SetStructureAdvice {
  structure: 'top_backoff' | 'two_top' | 'straight' | 'wave';
  titleAr: string;
  whyAr: string;
  /** Ready to compute weights from, or to put in a program. */
  dose: SlotDose;
  isRare?: boolean;
}

/** How many top sets, how many back-offs and how heavy, for today's goal. */
export function recommendSetStructure({ goal, weekPhase, readiness, lift }: {
  goal: SetGoal;
  weekPhase: WeekPhase;
  readiness: Readiness;
  lift: Big3Family;
}): SetStructureAdvice {
  const isDeadlift = lift === 'deadlift';
  const percent = (targetSets: number, repRange: string, targetValue: number, capRpe: number, restSec = 240): SlotDose => ({
    targetSets, repRange, intensityType: 'percent_1rm', targetValue, capRpe, restSec,
  });
  const topBackoff = (reps: string, value: number, capRpe: number, backoffSets: number, drop: number, backoffRepRange: string): SlotDose => ({
    ...percent(1, reps, value, capRpe), isTopSet: true, backoffSets, backoffDropPct: drop, backoffRepRange,
  });

  if (weekPhase === 'deload') {
    return {
      structure: 'straight', titleAr: 'مجموعتين خفاف',
      whyAr: 'أسبوع تخفيف: الهدف تتحرك وتستشفى، مش تثبت حاجة.',
      dose: percent(2, '5', 62.5, 6, 150),
    };
  }
  if (weekPhase === 'test') {
    return {
      structure: 'two_top', titleAr: 'عدة واحدة تقيلة', isRare: true,
      whyAr: 'يوم اختبار: عدة واحدة على رقم واثق فيه، ومن غير Back-offs. ده مرة كل كام شهر، مش كل أسبوع.',
      dose: { ...percent(1, '1', 97.5, 9.5, 300), isTopSet: true },
    };
  }
  if (goal === 'speed') {
    return {
      structure: 'wave', titleAr: 'مجموعات سرعة قصيرة',
      whyAr: 'مجهود ديناميكي: وزن خفيف وراحة قصيرة، وكل عدة بأقصى سرعة. لو البار بطّأ، وقف.',
      dose: isDeadlift ? percent(6, '1', 65, 6.5, 60) : percent(lift === 'bench' ? 8 : 6, lift === 'bench' ? '3' : '2', 60, 6.5, 60),
    };
  }
  if (weekPhase === 'peaking') {
    return isDeadlift || readiness === 'tired'
      ? {
          structure: 'top_backoff', titleAr: 'Top set واحدة + مجموعتين Back-off',
          whyAr: 'قريب من الاختبار التعب أغلى من الحجم: مجموعة تقيلة واحدة للمهارة، ونزول واضح بعدها.',
          dose: topBackoff('2', readiness === 'tired' ? 85 : 90, 8.5, 2, 12, '2'),
        }
      : {
          structure: 'two_top', titleAr: 'مجموعتين Top',
          whyAr: 'مجموعتين تقال يعوّدوك على الوزن من غير ما يجمّعوا تعب قبل الاختبار.',
          dose: { ...percent(2, '2', readiness === 'fresh' ? 90 : 87.5, 8.5), isTopSet: true },
        };
  }
  if (weekPhase === 'strength' && goal === 'strength') {
    const drop = { fresh: 8, normal: 10, tired: 12 }[readiness];
    const backoffs = (isDeadlift ? 2 : 3) - (readiness === 'tired' ? 1 : 0);
    return {
      structure: 'top_backoff', titleAr: 'Top set واحدة + Back-offs',
      whyAr:
        readiness === 'tired'
          ? 'يومك تعبان: مجموعة قمة أخف سنّة، ونزول أكبر، ومجموعات أقل. حافظت على المهارة ووفرت الباقي.'
          : 'مجموعة تقيلة واحدة وانت فايق للمهارة، وبعدها حجم بوزن أخف وشكل نضيف.',
      dose: topBackoff('3', { fresh: 87.5, normal: 85, tired: 80 }[readiness], readiness === 'tired' ? 8 : 8.5, backoffs, drop, '4-5'),
    };
  }
  const sets = (isDeadlift ? 3 : 4) - (readiness === 'tired' ? 1 : 0);
  return {
    structure: 'straight', titleAr: `${sets}${readiness === 'fresh' ? '+' : ''} مجموعات عمل متساوية`,
    whyAr:
      goal === 'size'
        ? 'العضلة بتكبر من مجموع الشغل النضيف، فالأوزان المتساوية أوضح من مجموعة قمة.'
        : 'مرحلة بناء: حجم على وزن متوسط يثبّت التكنيك ويجهزك للأتقل.',
    dose: goal === 'size' ? percent(sets, '8', 70, 8, 150) : percent(sets, '5', 77.5, 8, 180),
  };
}

/** Quick shapes of the calculator. */
export const QUICK_STRUCTURES: readonly { id: string; labelAr: string; hintAr: string; dose: SlotDose }[] = [
  {
    id: 'top_backoff', labelAr: '1 Top + 3 Back-offs', hintAr: 'أيام القوة: مهارة تقيلة ثم حجم أخف.',
    dose: { targetSets: 1, repRange: '3', intensityType: 'percent_1rm', targetValue: 85, restSec: 240, isTopSet: true, backoffSets: 3, backoffDropPct: 10, backoffRepRange: '5' },
  },
  {
    id: 'two_top', labelAr: '2 Top Sets', hintAr: 'قريب من اختبار، أو وقتك قليل.',
    dose: { targetSets: 2, repRange: '2', intensityType: 'percent_1rm', targetValue: 87.5, restSec: 240, isTopSet: true },
  },
  {
    id: 'work', labelAr: '3+ مجموعات عمل', hintAr: 'مرحلة بناء حجم وتكنيك.',
    dose: { targetSets: 4, repRange: '5', intensityType: 'percent_1rm', targetValue: 77.5, restSec: 180 },
  },
];

// --- Sticking points ---

export type StickingPoint = 'bottom' | 'mid_range' | 'lockout' | 'off_chest' | 'off_floor' | 'mid_shin';

export const STICKING_POINTS: Record<Big3Family, readonly { id: StickingPoint; labelAr: string; hintAr: string }[]> = {
  squat: [
    { id: 'bottom', labelAr: 'تحت في الحفرة', hintAr: 'بتنزل كويس وماتعرفش تطلع.' },
    { id: 'mid_range', labelAr: 'نص الطلعة', hintAr: 'ضهرك بيميل قدام أو حوضك بيسبق.' },
    { id: 'lockout', labelAr: 'القفلة فوق', hintAr: 'الوزن بيقف قبل ما تفرد.' },
  ],
  bench: [
    { id: 'off_chest', labelAr: 'أول الطلعة من الصدر', hintAr: 'البار بيلزق على صدرك.' },
    { id: 'mid_range', labelAr: 'نص الطلعة', hintAr: 'بيطلع ويقف في النص.' },
    { id: 'lockout', labelAr: 'قفل الكوع فوق', hintAr: 'آخر كام سنتي مش راضيين.' },
  ],
  deadlift: [
    { id: 'off_floor', labelAr: 'الفصل عن الأرض', hintAr: 'البار مش بيتحرك من مكانه.' },
    { id: 'mid_shin', labelAr: 'عند الركبة', hintAr: 'بيطلع ويقف حوالين الركبة.' },
    { id: 'lockout', labelAr: 'قفل الحوض والضهر', hintAr: 'فوق الركبة ومش عارف تفرد.' },
  ],
};

interface VariationPick {
  exerciseId: string;
  whyAr: string;
  cueAr: string;
  sets: number;
  reps: string;
  rpe: number;
  /** Gear the equipment list has no name for, and what to do without it. */
  gearAr?: string;
}

const pick = (exerciseId: string, sets: number, reps: string, rpe: number, whyAr: string, cueAr: string, gearAr?: string): VariationPick => ({
  exerciseId, sets, reps, rpe, whyAr, cueAr, ...(gearAr && { gearAr }),
});

const VARIATIONS: Record<Big3Family, Partial<Record<StickingPoint, readonly VariationPick[]>>> = {
  squat: {
    bottom: [
      pick('pause_squat', 3, '3-4', 7.5, 'الوقفة بتلغي الارتداد، فبتتعلم تطلع من تحت بقوتك انت.', 'ثبّت 2–3 ثواني تحت وانت شادد، وبعدها انفجر.'),
      pick('pin_squat', 3, '3', 8, 'بتبدأ من وزن ميت في أصعب زاوية، فبتقوّي أول الطلعة بالظبط.', 'ظبط الـ Pins على عمقك، وسيب البار يهدى قبل كل عدة.'),
      pick('leg_press', 3, '8-10', 8, 'حجم زيادة للـ Quads من غير ما تتعب ضهرك.', 'انزل لأعمق نقطة وحوضك لازق في الكرسي.'),
    ],
    mid_range: [
      pick('front_squat', 3, '4-6', 7.5, 'لو ملت قدام البار هيقع، فبيجبرك تفضل واقف وتشغّل الـ Quads وأعلى الضهر.', 'كوعك عالي طول الطلعة.'),
      pick('safety_bar_squat', 3, '4-6', 8, 'البار ده بيحاول يطويك لقدام، ومقاومته بتقوّي أعلى الضهر في نفس نقطة وقوفك.', 'شد المقابض لتحت وصدرك قدامك.', 'محتاج Safety Bar. لو مش في جيمك، الـ Front Squat بيعمل نفس الشغلانة.'),
      pick('leg_extension', 3, '10-15', 8, 'لما الـ Quads يتعبوا الحوض بيسبق. قوّيهم لوحدهم.', 'ثبّت ثانية فوق.'),
    ],
    lockout: [
      pick('hip_thrust', 3, '6-8', 8, 'آخر الطلعة شغل الـ Glutes. هنا بتقفل الحوض بأعلى شد.', 'اقفل الحوض فوق ثانية من غير ما تقوّس ضهرك.'),
      pick('pin_squat', 3, '2-3', 8, 'حط الـ Pins أعلى من الموازي، فبتتمرن على الجزء اللي بتقف فيه بوزن أتقل.', 'فوق الموازي بشوية، ومن وقفة كاملة على الـ Pins.'),
      pick('romanian_deadlift', 3, '6-8', 7.5, 'بيقوّي الـ Hamstrings والـ Glutes اللي بيفردوا الحوض.', 'ارجع بحوضك، وافرد لآخره.'),
    ],
  },
  bench: {
    off_chest: [
      pick('pause_bench_press', 3, '3-5', 7.5, 'بتشيل الارتداد من على صدرك، فالزقة الأولى تبقى قوتك انت.', 'وقفة 2–3 ثواني وانت شادد لوحك.'),
      pick('spoto_press', 3, '4-6', 7.5, 'بتوقف البار فوق الصدر بسنتي، في أصعب زاوية وانت متحكم.', 'وقفة ثانية من غير ما تلمس صدرك.'),
      pick('dumbbell_bench_press', 3, '8-10', 8, 'مدى أطول وحجم زيادة للصدر.', 'انزل لحد ما تحس بشد مريح.'),
    ],
    mid_range: [
      pick('close_grip_bench_press', 3, '5-6', 8, 'بتحمّل الـ Triceps أكتر، وهو اللي بيستلم الوزن من نص الطلعة.', 'مسكة على عرض الكتف وكوع قريب.'),
      pick('floor_press', 3, '4-6', 8, 'الأرض بتوقفك عند النص، فبتبدأ من نقطة وقوفك من غير زخم.', 'سيب دراعك يهدى على الأرض ثانية.'),
      pick('dips', 3, '6-10', 8, 'صدر و Triceps مع بعض بوزن جسمك.', 'ميل خفيف لقدام وانزل لحد راحة كتفك.'),
    ],
    lockout: [
      pick('floor_press', 3, '3-5', 8, 'نص المدى العلوي بس، يعني شغل القفلة بوزن أتقل.', 'افرد الكوع لآخره كل عدة.'),
      pick('close_grip_bench_press', 3, '6-8', 8, 'أكتر تمرينة شبه البنش وبتقوّي الـ Triceps.', 'مسكة على عرض الكتف، مش أضيق.'),
      pick('triceps_pushdown', 3, '10-15', 8.5, 'حجم للـ Triceps من غير تعب على الكتف.', 'ثبّت كوعك جنبك وافرد لآخره.'),
    ],
  },
  deadlift: {
    off_floor: [
      pick('deficit_deadlift', 3, '3-5', 7.5, 'الأرض بقت أبعد، فبتقوّي زقة الرجل في أول الحركة.', 'طبلية 2–5 سم كفاية. زق الأرض برجلك.', 'مفيش طبلية؟ اقف على طارة مسطحة ثابتة.'),
      pick('front_squat', 3, '4-6', 7.5, 'أول الشدة زقة رجل. الـ Quads الأقوى بيفصلوا البار أسرع.', 'انزل عميق وصدرك مرفوع.'),
      pick('leg_press', 3, '8-10', 8, 'قوة رجل زيادة من غير تعب على القطنية.', 'زق بكل القدم.'),
    ],
    mid_shin: [
      pick('romanian_deadlift', 3, '6-8', 7.5, 'بيقوّي الـ Hamstrings في النص اللي البار بيقف فيه.', 'البار لازق في رجلك، وانزل لتحت الركبة.'),
      pick('block_pull', 3, '3-4', 8, 'بتبدأ من تحت الركبة، يعني من نقطة وقوفك بالظبط.', 'خد الشد من البار قبل ما ترفع.', 'مفيش بلوكات؟ حط البار على طارات أو Pins الراك.'),
      pick('barbell_row', 3, '6-8', 8, 'ضهر ولاتس أقوى يخلوا البار قريب من جسمك.', 'ضهرك ثابت ومن غير مرجحة.'),
    ],
    lockout: [
      pick('block_pull', 3, '3-5', 8, 'وزن أتقل في آخر المشوار، فبتتعود على القفلة.', 'حط البار عند الركبة، واقفل بحوضك مش بضهرك.', 'مفيش بلوكات؟ حط البار على طارات أو Pins الراك.'),
      pick('hip_thrust', 3, '6-8', 8, 'القفلة شغل الـ Glutes، وهنا بياخدوا الحمل كله.', 'ثبّت ثانية فوق.'),
      pick('romanian_deadlift', 3, '6-8', 7.5, 'بيقوّي فرد الحوض تحت الشد.', 'افرد لآخره من غير ما ترجع لورا.'),
    ],
  },
};

export interface VariationAdvice extends VariationPick {
  exercise: Exercise;
  /** The user's equipment covers it. */
  fits: boolean;
  /** Closest exercise the user can do, when this one does not fit. */
  fallback?: Exercise;
  /** Ready to go in a program. */
  dose: SlotDose;
}

/** Variations that train the exact place where the bar slows down. */
export function getStickingPointRecommendations(
  lift: Big3Family,
  point: StickingPoint,
  exercises: readonly Exercise[],
  availableEquipment: readonly EquipmentTag[],
): VariationAdvice[] {
  const picks = VARIATIONS[lift][point] ?? [];
  const shown = new Set(picks.map(({ exerciseId }) => exerciseId));
  return picks.flatMap((entry): VariationAdvice[] => {
    const exercise = exercises.find(({ id }) => id === entry.exerciseId);
    if (!exercise) return [];
    const fits = hasEquipmentFor(exercise, availableEquipment);
    const fallback = fits
      ? undefined
      : rankSwapCandidates({
          sourceExercise: exercise,
          allExercises: exercises,
          availableEquipment,
          options: { reason: 'preference', alreadyInSessionIds: [...shown] },
        }).find((candidate) => candidate.isRelevant && !candidate.isInSession)?.exercise;
    if (fallback) shown.add(fallback.id);
    const dose: SlotDose = {
      targetSets: entry.sets, repRange: entry.reps, intensityType: 'rpe', targetValue: entry.rpe,
      restSec: exercise.big3Family ? 180 : 90, notesAr: entry.cueAr,
    };
    return [{ ...entry, exercise, fits, dose, ...(fallback && { fallback }) }];
  });
}

// --- Commitment ---

/** Best number known for each lift: the profile's, or the best estimate in the logs. */
export function baselineMaxes(
  estimated1RM: UserProfile['estimated1RM'] | undefined,
  logs: readonly WorkoutLog[],
): Partial<Record<Big3Family, number>> {
  return Object.fromEntries(
    BIG3.flatMap((lift) => {
      const known = estimated1RM?.[lift] || Math.max(0, ...MAIN_LIFT_IDS[lift].map((id) => bestHistoricalE1RM(logs, id) ?? 0));
      return known > 0 ? [[lift, known]] : [];
    }),
  );
}

export interface LiftProgress {
  lift: Big3Family;
  baselineKg?: number;
  /** Best estimate from the sessions of this program. */
  currentKg?: number;
  deltaKg?: number;
}

export interface CommitmentReport {
  /** `open`: no length was agreed. */
  status: 'open' | 'active' | 'complete';
  agreedWeeks?: number;
  /** Full weeks behind the user, never more than agreed. */
  elapsedWeeks: number;
  /** Week in progress, never more than agreed. */
  currentWeek: number;
  remainingWeeks: number;
  progressPct: number;
  sessionsLoggedUnderProgram: number;
  /** Sessions the plan asked for so far. */
  expectedSessions: number;
  adherenceHint: string;
  lifts: LiftProgress[];
}

const DAY_MS = 86_400_000;

/** Where the user stands in the weeks agreed on. Safe without any logs. */
export function evaluateCommitment(
  program: Pick<TrainingProgram, 'id' | 'days' | 'commitmentWeeks' | 'startedAt' | 'activatedAt' | 'createdAt' | 'baseline1RM'>,
  profile: Pick<UserProfile, 'estimated1RM'> | undefined,
  workoutLogs: readonly WorkoutLog[],
  todayDate: ISODate,
): CommitmentReport {
  const agreed = program.commitmentWeeks && program.commitmentWeeks > 0 ? clampWeeks(program.commitmentWeeks) : undefined;
  const start = toISODate(new Date(program.startedAt ?? program.activatedAt ?? program.createdAt));
  const days = Math.max(0, Math.round((Date.parse(todayDate) - Date.parse(start)) / DAY_MS) || 0);
  const weeksSince = Math.floor(days / 7);
  const elapsedWeeks = Math.min(agreed ?? weeksSince, weeksSince);
  const status = agreed === undefined ? 'open' : weeksSince >= agreed ? 'complete' : 'active';

  const logs = workoutLogs.filter((log) => log.programId === program.id && log.endedAt !== undefined && log.date >= start);
  const perWeek = program.days.filter(({ slots }) => slots.length > 0).length;
  // Only finished weeks are expected: nobody is behind on a Tuesday.
  const expectedSessions = elapsedWeeks * perWeek;
  const adherence = expectedSessions > 0 ? logs.length / expectedSessions : undefined;
  const adherenceHint =
    logs.length === 0
      ? 'أول تمرينة هي اللي بتبدأ العداد بجد.'
      : adherence === undefined
        ? 'بداية حلوة. خلي الأسبوع الأول عادة مش بطولة.'
        : adherence >= 0.8
          ? 'التزامك ممتاز، وده اللي بيعمل الفرق.'
          : adherence >= 0.5
            ? 'ماشي كويس. يوم زيادة في الأسبوع هيفرق أكتر من تغيير البرنامج.'
            : 'الأيام بتفوتك. جرّب تقلل أيام البرنامج بدل ما تغيره كله.';

  const lifts = BIG3.map((lift): LiftProgress => {
    const sessions = logs
      .map((log) => ({
        startedAt: log.startedAt,
        best: topE1RM(log.exercises.filter(({ exerciseId }) => MAIN_LIFT_IDS[lift].includes(exerciseId)).flatMap(({ sets }) => sets)),
      }))
      .filter((session): session is { startedAt: string; best: number } => session.best !== undefined)
      .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
    const currentKg = sessions.length > 0 ? Math.max(...sessions.map(({ best }) => best)) : undefined;
    const baselineKg = program.baseline1RM?.[lift] ?? sessions[0]?.best ?? profile?.estimated1RM[lift];
    return {
      lift,
      ...(baselineKg !== undefined && { baselineKg }),
      ...(currentKg !== undefined && { currentKg }),
      ...(baselineKg !== undefined && currentKg !== undefined && { deltaKg: Math.round((currentKg - baselineKg) * 100) / 100 }),
    };
  });

  return {
    status,
    ...(agreed !== undefined && { agreedWeeks: agreed }),
    elapsedWeeks,
    currentWeek: Math.min(agreed ?? Infinity, weeksSince + 1),
    remainingWeeks: agreed === undefined ? 0 : Math.max(0, agreed - weeksSince),
    progressPct: agreed === undefined ? 0 : Math.min(100, Math.round((days / (agreed * 7)) * 100)),
    sessionsLoggedUnderProgram: logs.length,
    expectedSessions,
    adherenceHint,
    lifts,
  };
}
