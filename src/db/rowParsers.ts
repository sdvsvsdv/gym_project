import {
  bool,
  day,
  key,
  list,
  num,
  object,
  oneOf,
  oneOfNumbers,
  optional,
  plainObject,
  record,
  text,
  timestamp,
  type Parse,
} from '../utils/parse.ts';
import type { TableName, TableRows } from './database.ts';
import { derivePrimaryMuscles } from './primaryMuscles.ts';
import type {
  AddonFocus,
  AIProviderId,
  Big3Family,
  CoachActionChip,
  CoachActionType,
  Discipline,
  EquipmentGuide,
  EquipmentTag,
  EvidenceGrade,
  Exercise,
  FoodRule,
  LoggedExercise,
  LoggedSet,
  MarketQuote,
  MovementPattern,
  MuscleGroup,
  MuscleWeight,
  PainArea,
  ProgramDay,
  ProgramExerciseSlot,
  ProgramSystemId,
  StretchRoutine,
  SupplementSchedulePrefs,
  SupplementSlot,
  TweakKnobDef,
  TweakPerfTag,
  UserProfile,
  WaveStep,
  WorkoutPrefs,
} from './types.ts';

// Checks structure and types only. Training limits (RPE range, sane weights) belong to the engine.

const addon = oneOf<AddonFocus>({ mobility: true, grip: true, core: true, compounds: true });
const muscle = oneOf<MuscleGroup>({
  quads: true, hamstrings: true, glutes: true, calves: true, soleus: true, adductors: true,
  abductors: true, tibialis: true, chest: true, lats: true, upper_back: true, lower_back: true,
  traps: true, neck: true, front_delt: true, side_delt: true, rear_delt: true, rotator_cuff: true,
  biceps: true, triceps: true, forearms: true, grip: true, abs: true, obliques: true,
  deep_core: true, cardio_system: true,
});
const movementPattern = oneOf<MovementPattern>({
  squat: true, hinge: true, horizontal_push: true, vertical_push: true, horizontal_pull: true,
  vertical_pull: true, lunge: true, carry: true, isolation: true, core_anti_extension: true,
  core_rotation: true, conditioning: true, mobility: true, prehab: true,
});
const equipment = oneOf<EquipmentTag>({
  barbell: true, dumbbell: true, kettlebell: true, cable: true, machine: true, smith: true,
  bench: true, rack: true, pullup_bar: true, bands: true, bodyweight: true,
  chest_support_pad: true, belt: true, straps: true,
});
const big3 = oneOf<Big3Family>({ squat: true, bench: true, deadlift: true });
const painArea = oneOf<PainArea>({
  shoulder: true, traps_neck: true, elbow: true, wrist: true,
  lower_back: true, hip: true, knee: true, ankle: true,
});
const evidenceGrade = oneOf<EvidenceGrade>({
  strong: true, moderate: true, weak: true, myth: true, safety_caution: true,
});
type GuideVariant = NonNullable<EquipmentGuide['variantsAr']>[number];
const provider = oneOf<AIProviderId>({ gemini: true, groq: true, workers_ai: true, openrouter: true });
const score5 = oneOfNumbers<1 | 2 | 3 | 4 | 5>({ 1: true, 2: true, 3: true, 4: true, 5: true });
const bodyFeel = oneOf({ short: true, avg: true, long: true });
const texts = list(text);
const currency = oneOf({ EGP: true, USD: true });
const discipline = oneOf<Discipline>({ powerlifting: true, bodybuilding: true, crossfit: true, hybrid: true });

const supplementSlot = oneOf<SupplementSlot>({
  morning_fasted: true, with_breakfast: true, midday: true, pre_workout: true, post_workout: true, before_bed: true,
});

const goalMix = object<Record<Discipline, number>>({
  powerlifting: num, bodybuilding: num, crossfit: num, hybrid: num,
});

const exercise = object<Exercise>({
  id: key,
  nameEn: text,
  nameAr: text,
  aliases: optional(texts),
  movementPattern,
  big3Family: optional(big3),
  isVariationOf: optional(text),
  stickingPointTargets: optional(texts),
  isCompound: bool,
  isSupported: bool,
  equipment: list(equipment),
  muscleWeights: list(
    object<MuscleWeight>({ muscle, factor: oneOfNumbers({ 1: true, 0.5: true, 0.25: true }) }),
  ),
  primaryMuscles: list(muscle),
  cnsCost: score5,
  jointStress: record(painArea, oneOfNumbers({ 1: true, 2: true, 3: true })),
  mediaUrl: optional(text),
  svgTemplateId: text,
  svgMeta: optional(
    object<NonNullable<Exercise['svgMeta']>>({
      angles: optional(texts),
      barPath: optional(oneOf({ vertical: true, j_curve: true, arc: true })),
      setupNotesAr: texts,
    }),
  ),
  howToStepsAr: texts,
  commonMistakesAr: texts,
  directSwapIds: texts,
  supportedSwapIds: texts,
  tweakKnobs: list(
    object<TweakKnobDef>({
      key: text, labelAr: text, labelEn: text, options: texts, defaultOption: text, effectNoteAr: text,
    }),
  ),
  warmupCueIds: texts,
  painRiskAreas: list(painArea),
  isMinorAccessory: optional(bool),
  recommendedFor: optional(
    list(
      oneOf<Discipline | AddonFocus>({
        powerlifting: true, bodybuilding: true, crossfit: true, hybrid: true,
        mobility: true, grip: true, core: true, compounds: true,
      }),
    ),
  ),
  isCustom: optional(bool),
  sourceUrl: optional(text),
  captionText: optional(text),
  localRefNote: optional(text),
});

const programSystem = oneOf<ProgramSystemId>({
  linear: true, wendler_531: true, gzcl: true, texas_method: true, dup: true,
  conjugate: true, sheiko_volume: true, rts_rpe: true, peaking: true,
});
const programDay = object<ProgramDay>({
  dayId: text,
  labelAr: text,
  splitType: oneOf({
    lower: true, upper: true, push: true, pull: true, full_body: true, conditioning: true, mobility: true,
  }),
  slots: list(
    object<ProgramExerciseSlot>({
      slotId: text,
      exerciseId: text,
      targetSets: num,
      repRange: text,
      intensityType: oneOf({ percent_1rm: true, rpe: true, rir: true, bodyweight: true }),
      targetValue: optional(num),
      restSec: num,
      isTopSet: optional(bool),
      backoffSets: optional(num),
      backoffDropPct: optional(num),
      backoffRepRange: optional(text),
      percentBase: optional(oneOf({ '1rm': true, training_max: true })),
      capRpe: optional(num),
      waves: optional(list(list(object<WaveStep>({ percent: num, reps: num, isAmrap: optional(bool) })))),
      notesAr: optional(text),
    }),
  ),
  weekday: optional(oneOfNumbers({ 0: true, 1: true, 2: true, 3: true, 4: true, 5: true, 6: true })),
  preStretchRoutineId: optional(text),
  postStretchRoutineId: optional(text),
});

const loggedExercise = object<LoggedExercise>({
  exerciseId: text,
  replacedFromExerciseId: optional(text),
  swapReason: optional(oneOf({ busy: true, fatigue: true, pain: true, preference: true })),
  activeTweaksSnapshot: optional(record(text, text)),
  sets: list(
    object<LoggedSet>({
      setId: text,
      weight: num,
      reps: num,
      rpe: optional(num),
      rir: optional(num),
      computedE1RM: optional(num),
      percent1RM: optional(num),
      isWarmup: optional(bool),
      completedAt: optional(timestamp),
    }),
  ),
  feelingTag: optional(oneOf({ too_heavy: true, solid: true, easy: true, tightness: true, pain: true })),
  discomfortArea: optional(painArea),
  note: optional(text),
});

const actionChip = object<CoachActionChip>({
  labelAr: text,
  type: oneOf<CoachActionType>({
    SWAP_EXERCISE: true, LOG_TWEAK: true, ADJUST_LOAD: true, OPEN_GUIDE: true, START_WARMUP: true,
    CHECK_EVIDENCE: true, LOG_HIDDEN_INTAKE: true, MARK_REST: true,
  }),
  payload: plainObject,
});

/** One validator per table. Adding a field in types.ts will not compile until it is covered here. */
export const ROW_PARSERS: { [K in TableName]: Parse<TableRows[K]> } = {
  profile: object<UserProfile>({
    id: oneOf({ me: true }),
    nickname: text,
    preferredTone: oneOf({ egyptian_coach: true, concise_pro: true }),
    goalMix,
    addons: list(addon),
    daysPerWeek: num,
    preferredDays: list(num),
    availableEquipment: list(equipment),
    bodyStats: optional(
      object<NonNullable<UserProfile['bodyStats']>>({
        weightKg: optional(num),
        heightCm: optional(num),
        femurFeel: optional(bodyFeel),
        armFeel: optional(bodyFeel),
      }),
    ),
    estimated1RM: record(big3, num),
    monthlySuppBudget: num,
    currency,
    bedtimeHour: num,
    unit: oneOf({ kg: true, lb: true }),
    activeProgramId: optional(text),
    updatedAt: timestamp,
  }),
  exercises: (value) => {
    const row = exercise(value);
    return { ...row, primaryMuscles: derivePrimaryMuscles(row.muscleWeights) };
  },
  programs: object({
    id: key,
    name: text,
    notesAr: optional(text),
    goalMixSnapshot: goalMix,
    blockType: optional(
      oneOf({ accumulation: true, strength: true, peaking: true, deload: true, general: true }),
    ),
    weekCount: num,
    currentWeek: num,
    days: list(programDay),
    isActive: bool,
    activatedAt: optional(timestamp),
    programSystem: optional(programSystem),
    commitmentWeeks: optional(num),
    startedAt: optional(timestamp),
    baseline1RM: optional(record(big3, num)),
    createdAt: timestamp,
    updatedAt: timestamp,
  }),
  workoutLogs: object({
    id: key,
    date: day,
    programId: optional(text),
    programDayId: optional(text),
    isCondensed: optional(bool),
    titleAr: text,
    startedAt: timestamp,
    endedAt: optional(timestamp),
    exercises: list(loggedExercise),
    sessionRpe: optional(num),
    cnsLoadScore: optional(num),
    debriefAr: optional(text),
  }),
  tweakExperiments: object({
    id: key,
    exerciseId: text,
    knobs: record(text, text),
    changedVariable: text,
    date: day,
    workoutLogId: optional(text),
    bestE1RM: optional(num),
    avgRpe: optional(num),
    comfortScore: score5,
    barFeelNotesAr: text,
    isSweetSpot: bool,
    perfTags: optional(
      list(
        oneOf<TweakPerfTag>({
          more_stable: true, stronger: true, deeper: true, less_strain: true, uncomfortable: true,
        }),
      ),
    ),
    photoNote: optional(text),
    loggedAt: optional(timestamp),
  }),
  attendanceLog: object({
    date: day,
    status: oneOf({ trained: true, rest: true, missed: true, active_recovery: true }),
    sleepScore: optional(score5),
    energyScore: optional(score5),
    sorenessScore: optional(score5),
    missReason: optional(oneOf({ busy: true, tired: true, sick: true, other: true })),
    rescheduleChoice: optional(oneOf({ shift_forward: true, skip_day: true, shorten: true })),
    note: optional(text),
  }),
  supplements: object({
    id: key,
    nameEn: text,
    nameAr: text,
    category: oneOf({ performance: true, health: true, recovery: true, hydration: true, experimental: true }),
    doseText: text,
    timingAr: text,
    monthlyCostEst: num,
    evidenceGrade,
    roiScore: num,
    roiVerdict: oneOf({ essential: true, useful: true, situational: true, skip: true }),
    reasonAr: text,
    isActiveInStack: bool,
    reminderTime: optional(text),
    notesAr: optional(text),
    packPrice: optional(num),
    packServings: optional(num),
    weeklyServings: optional(num),
    priceCurrency: optional(currency),
    isPriceEstimate: optional(bool),
    caffeineMg: optional(num),
    goalFit: optional(record(discipline, num)),
    isNeedBased: optional(bool),
    foodFirstAr: optional(text),
    cautionAr: optional(text),
    isCustom: optional(bool),
    scheduleSlot: optional(supplementSlot),
    customTime: optional(text),
    foodRule: optional(oneOf<FoodRule>({ with_food: true, with_fat: true, empty_stomach: true, any: true })),
    timingTipAr: optional(text),
    priceSource: optional(oneOf({ estimate: true, market_auto: true, user: true })),
    priceUpdatedAt: optional(day),
    marketPriceNoteAr: optional(text),
    marketQuote: optional(
      object<MarketQuote>({ packPrice: num, packServings: num, currency, updatedAt: day }),
    ),
  }),
  supplementLogs: object({
    id: key,
    date: day,
    supplementId: text,
    taken: bool,
    takenAt: optional(timestamp),
    caffeineMg: optional(num),
  }),
  hiddenIntakeLogs: object({
    id: key,
    date: day,
    timestamp,
    category: oneOf({
      energy_drink: true, sauce: true, sugar_drink: true, cheese: true, coffee_addon: true, snack: true,
      sweets: true,
    }),
    labelAr: text,
    estKcal: num,
    estSugarG: num,
    estCaffeineMg: num,
    servings: num,
  }),
  painReports: object({
    id: key,
    date: day,
    area: painArea,
    symptomType: oneOf({
      tightness: true, soreness: true, fatigue: true, sharp_pain: true,
      numbness: true, instability: true, pop_swelling: true,
    }),
    severity: score5,
    isRedFlag: bool,
    relatedExerciseId: optional(text),
    actionTakenAr: optional(text),
    resolved: optional(bool),
  }),
  equipmentGuides: object({
    id: key,
    nameAr: text,
    nameEn: text,
    whenToUseAr: text,
    howToWearStepsAr: texts,
    sizingTipsAr: texts,
    commonMistakesAr: texts,
    whenNotToUseAr: optional(texts),
    variantsAr: optional(list(object<GuideVariant>({ nameAr: text, noteAr: text }))),
    svgTemplateId: optional(text),
  }),
  stretchRoutines: object({
    id: key,
    titleAr: text,
    timing: oneOf({ pre_dynamic: true, post_static: true }),
    splitTags: list(
      oneOf({ lower: true, upper: true, push: true, pull: true, full_body: true, big3: true }),
    ),
    drills: list(
      object<StretchRoutine['drills'][number]>({
        nameAr: text,
        durationOrReps: text,
        targetAr: text,
        cueAr: text,
        svgTemplateId: optional(text),
      }),
    ),
  }),
  coachMessages: object({
    id: key,
    role: oneOf({ user: true, assistant: true, system_nudge: true }),
    text,
    source: oneOf({
      offline_rules: true, gemini: true, groq: true, workers_ai: true, openrouter: true, cache: true,
    }),
    fallbackUsed: optional(bool),
    actions: optional(list(actionChip)),
    contextSummary: optional(text),
    createdAt: timestamp,
  }),
  aiCache: object({
    cacheKey: key,
    queryOriginal: text,
    mode: oneOf({ evidence_check: true, pain_info: true, coach_chat: true }),
    responseJson: text,
    evidenceGrade: optional(evidenceGrade),
    provider,
    createdAt: timestamp,
    expiresAt: timestamp,
    hitCount: num,
  }),
  settings: object({
    id: oneOf({ app: true }),
    aiProxyUrl: optional(text),
    aiInviteToken: optional(text),
    byokProvider: optional(oneOf({ gemini: true, groq: true, openrouter: true })),
    byokApiKey: optional(text),
    voiceInputEnabled: bool,
    darkMode: bool,
    lastBackupAt: optional(timestamp),
    workoutPrefs: optional(
      object<WorkoutPrefs>({
        restSec: num,
        autoRest: bool,
        sound: bool,
        keepAwake: bool,
        effortScale: oneOf({ rpe: true, rir: true }),
        preferredSwaps: optional(record(text, text)),
        skippedTweakKnobs: optional(record(text, texts)),
      }),
    ),
    priceFeedUrl: optional(text),
    lastPriceSyncAt: optional(timestamp),
    autoSyncPrices: optional(bool),
    supplementSchedulePrefs: optional(
      object<SupplementSchedulePrefs>({
        slotTimes: optional(record(supplementSlot, text)),
        notificationsEnabled: optional(bool),
        snoozedUntil: optional(record(text, timestamp)),
        notifiedAt: optional(record(text, timestamp)),
      }),
    ),
    schemaVersion: num,
  }),
};
