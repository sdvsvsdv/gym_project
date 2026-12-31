import { MUSCLE_LABELS, PAIN_AREA_LABELS } from '../config/exerciseLabels.ts';
import type {
  AttendanceEntry,
  Discipline,
  Exercise,
  ISODate,
  LoggedSet,
  MuscleGroup,
  PainArea,
  PainReport,
  UserProfile,
  WorkoutLog,
} from '../db/types.ts';
import { addDays } from '../utils/dates.ts';
import { needsDeload } from './coachRules.ts';
import {
  cnsTier,
  intensityMultiplier,
  isWorkingSet,
  logCnsLoad,
  rollingCns,
  type CnsTier,
  type RollingCns,
} from './workoutMath.ts';

// Weekly volume and fatigue (TRAINING_RULES.md section 3). Three separate pillars: each muscle, the
// nervous system, and the joints. Only finished sessions and completed working sets count anywhere.

// --- Windows ---

export const VOLUME_WINDOWS = ['last7', 'prev7', 'last14'] as const;
export type VolumeWindow = (typeof VOLUME_WINDOWS)[number];

export interface DateRange {
  /** Both ends are included. */
  from: ISODate;
  to: ISODate;
  days: number;
}

const WINDOW_SHAPE: Record<VolumeWindow, { endsDaysAgo: number; days: number }> = {
  last7: { endsDaysAgo: 0, days: 7 },
  prev7: { endsDaysAgo: 7, days: 7 },
  last14: { endsDaysAgo: 0, days: 14 },
};

export function windowRange(window: VolumeWindow, todayDate: ISODate): DateRange {
  const { endsDaysAgo, days } = WINDOW_SHAPE[window];
  const to = addDays(todayDate, -endsDaysAgo);
  return { from: addDays(to, 1 - days), to, days };
}

const inRange = (date: ISODate, { from, to }: DateRange) => date >= from && date <= to;

// --- Muscle groups and weekly targets ---

export const MAJOR_MUSCLES: readonly MuscleGroup[] = [
  'chest', 'lats', 'upper_back', 'front_delt', 'side_delt', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes',
];
export const MINOR_MUSCLES: readonly MuscleGroup[] = [
  'rear_delt', 'rotator_cuff', 'traps', 'neck', 'forearms', 'grip', 'lower_back', 'abs', 'obliques', 'deep_core',
  'adductors', 'abductors', 'calves', 'soleus', 'tibialis',
];

export interface SetRange {
  min: number;
  max: number;
}

type RangeByGoal = Record<Discipline, readonly [min: number, max: number]>;

/** Effective sets a week. Rough guidance around the 6 to 20 band of TRAINING_RULES.md, not rules. */
const RANGES: Record<'big3' | 'isolation' | 'support' | 'small', RangeByGoal> = {
  big3: { powerlifting: [8, 20], bodybuilding: [8, 20], crossfit: [6, 18], hybrid: [6, 18] },
  isolation: { powerlifting: [4, 14], bodybuilding: [8, 20], crossfit: [4, 16], hybrid: [6, 18] },
  support: { powerlifting: [3, 14], bodybuilding: [4, 16], crossfit: [3, 14], hybrid: [3, 14] },
  small: { powerlifting: [2, 12], bodybuilding: [2, 14], crossfit: [2, 12], hybrid: [2, 12] },
};

const ISOLATION: ReadonlySet<MuscleGroup> = new Set(['side_delt', 'biceps']);
const SUPPORT: ReadonlySet<MuscleGroup> = new Set([
  'rear_delt', 'traps', 'lower_back', 'abs', 'calves', 'forearms', 'grip', 'cardio_system',
]);

const ADDON_MUSCLES: Record<UserProfile['addons'][number], readonly MuscleGroup[]> = {
  grip: ['grip', 'forearms'],
  core: ['abs', 'obliques', 'deep_core'],
  mobility: ['tibialis', 'rotator_cuff', 'adductors', 'abductors'],
  compounds: ['quads', 'glutes', 'chest', 'upper_back'],
};
/** An add-on for small muscles asks for a little more work on them. */
const ADDON_EXTRA_SETS = 2;

type GoalProfile = Pick<UserProfile, 'goalMix' | 'addons'>;

const kindOf = (muscle: MuscleGroup): keyof typeof RANGES => {
  if (ISOLATION.has(muscle)) return 'isolation';
  if (MAJOR_MUSCLES.includes(muscle)) return 'big3';
  return SUPPORT.has(muscle) ? 'support' : 'small';
};

const DISCIPLINES: readonly Discipline[] = ['powerlifting', 'bodybuilding', 'crossfit', 'hybrid'];

/** Range of one week, blended by the user's goal mix. Without a mix, the hybrid range applies. */
export function weeklyTarget(muscle: MuscleGroup, profile?: GoalProfile): SetRange {
  const ranges = RANGES[kindOf(muscle)];
  const share = (goal: Discipline) => Math.max(0, profile?.goalMix[goal] ?? 0);
  const total = DISCIPLINES.reduce((sum, goal) => sum + share(goal), 0);
  const blend = (end: 0 | 1) =>
    total > 0
      ? Math.round(DISCIPLINES.reduce((sum, goal) => sum + ranges[goal][end] * share(goal), 0) / total)
      : ranges.hybrid[end];
  const isAddon =
    !MAJOR_MUSCLES.includes(muscle) && (profile?.addons ?? []).some((addon) => ADDON_MUSCLES[addon].includes(muscle));
  const extra = isAddon ? ADDON_EXTRA_SETS : 0;
  return { min: blend(0) + extra, max: blend(1) + extra };
}

// --- Muscles ---

export interface Contribution {
  exerciseId: string;
  nameAr: string;
  factor: number;
  sets: number;
  /** `sets` × `factor`. */
  effectiveSets: number;
}

export type VolumeStatus = 'low' | 'ok' | 'high';
export type Readiness = 'ready' | 'recovering' | 'fatigued';

export interface MuscleVolume {
  muscle: MuscleGroup;
  isMajor: boolean;
  /** Effective sets, already multiplied by the factor. The three add up to `totalEffectiveSets`. */
  directSets: number;
  synergistSets: number;
  stabilizerSets: number;
  totalEffectiveSets: number;
  /** Same length of time, right before the window. */
  previousEffectiveSets: number;
  /** For the whole window: two weeks have twice the range of one. */
  target: SetRange;
  status: VolumeStatus;
  /** Last session ever that trained it at factor 0.5 or more. */
  lastTrainedDate?: ISODate;
  daysSinceLastHit?: number;
  /** How the muscle is now, whatever window is shown. */
  readiness: Readiness;
  /** Largest first. */
  contributingExercises: Contribution[];
}

type ExerciseMap = ReadonlyMap<string, Exercise>;

/** Muscles that recover within a day or so, and are often trained daily. */
const FAST_RECOVERY: ReadonlySet<MuscleGroup> = new Set([
  'abs', 'obliques', 'deep_core', 'calves', 'soleus', 'tibialis', 'neck', 'grip', 'forearms', 'rotator_cuff',
  'cardio_system',
]);

const HOUR_MS = 3_600_000;

/** Hours a muscle needs after a session with this many effective sets. Stabilizer work is not counted. */
export function recoveryHours(muscle: MuscleGroup, effectiveSets: number): number {
  if (effectiveSets < 1) return 0;
  const hours = effectiveSets < 3 ? 24 : effectiveSets < 6 ? 48 : 72;
  return FAST_RECOVERY.has(muscle) ? Math.max(24, hours - 24) : hours;
}

/** Fatigued in the first half of a recovery of two days or more, then recovering. */
function readinessAfter(neededHours: number, elapsedHours: number): Readiness {
  if (elapsedHours >= neededHours) return 'ready';
  return neededHours >= 48 && elapsedHours < neededHours / 2 ? 'fatigued' : 'recovering';
}

const READINESS_ORDER: readonly Readiness[] = ['ready', 'recovering', 'fatigued'];

/** Working sets of each exercise the library still knows. */
const workOf = (log: WorkoutLog, exerciseMap: ExerciseMap) =>
  log.exercises.flatMap(({ exerciseId, sets }) => {
    const exercise = exerciseMap.get(exerciseId);
    const working = sets.filter(isWorkingSet);
    return exercise && working.length > 0 ? [{ exercise, sets: working }] : [];
  });

const factorFor = ({ muscleWeights }: Exercise, muscle: MuscleGroup): number =>
  muscleWeights.find((weight) => weight.muscle === muscle)?.factor ?? 0;

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const round1 = (value: number) => Math.round(value * 10) / 10;

function contributions(logs: readonly WorkoutLog[], exerciseMap: ExerciseMap, muscle: MuscleGroup): Contribution[] {
  const byExercise = new Map<string, Contribution>();
  for (const { exercise, sets } of logs.flatMap((log) => workOf(log, exerciseMap))) {
    const factor = factorFor(exercise, muscle);
    if (factor === 0) continue;
    const total = (byExercise.get(exercise.id)?.sets ?? 0) + sets.length;
    byExercise.set(exercise.id, {
      exerciseId: exercise.id,
      nameAr: exercise.nameAr,
      factor,
      sets: total,
      effectiveSets: total * factor,
    });
  }
  return [...byExercise.values()].sort((a, b) => b.effectiveSets - a.effectiveSets);
}

const dayNumber = (date: ISODate) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;
const daysBetween = (from: ISODate, to: ISODate) => dayNumber(to) - dayNumber(from);

function muscleVolume(muscle: MuscleGroup, context: Context): MuscleVolume {
  const { finished, windowLogs, previousLogs, exerciseMap, profile, range, todayDate, now } = context;
  const contributingExercises = contributions(windowLogs, exerciseMap, muscle);
  const setsAt = (factor: number) =>
    sum(contributingExercises.filter((entry) => entry.factor === factor).map(({ effectiveSets }) => effectiveSets));
  const totalEffectiveSets = sum(contributingExercises.map(({ effectiveSets }) => effectiveSets));

  const weeks = range.days / 7;
  const week = weeklyTarget(muscle, profile);
  const target = { min: week.min * weeks, max: week.max * weeks };

  // `finished` is newest first, so the first hit is the latest.
  const hits = finished.flatMap((log) => {
    const sets = sum(
      workOf(log, exerciseMap).map(({ exercise, sets: working }) => {
        const factor = factorFor(exercise, muscle);
        return factor >= 0.5 ? working.length * factor : 0;
      }),
    );
    return sets > 0 ? [{ log, sets }] : [];
  });
  const lastTrainedDate = hits[0]?.log.date;
  const readiness = hits
    .map(({ log, sets }) =>
      readinessAfter(recoveryHours(muscle, sets), (now - Date.parse(log.endedAt ?? log.startedAt)) / HOUR_MS),
    )
    .reduce((worst, next) => (READINESS_ORDER.indexOf(next) > READINESS_ORDER.indexOf(worst) ? next : worst), 'ready');

  return {
    muscle,
    isMajor: MAJOR_MUSCLES.includes(muscle),
    directSets: setsAt(1),
    synergistSets: setsAt(0.5),
    stabilizerSets: setsAt(0.25),
    totalEffectiveSets,
    previousEffectiveSets: sum(contributions(previousLogs, exerciseMap, muscle).map((entry) => entry.effectiveSets)),
    target,
    status: totalEffectiveSets < target.min ? 'low' : totalEffectiveSets > target.max ? 'high' : 'ok',
    ...(lastTrainedDate && { lastTrainedDate, daysSinceLastHit: daysBetween(lastTrainedDate, todayDate) }),
    readiness,
    contributingExercises,
  };
}

/** Muscles with less than half of their minimum. What the user cares about comes first, then the emptiest. */
function neglected(muscles: readonly MuscleVolume[], profile: GoalProfile | undefined): MuscleVolume[] {
  const addonMuscles = new Set((profile?.addons ?? []).flatMap((addon) => ADDON_MUSCLES[addon]));
  const priority = ({ muscle, isMajor }: MuscleVolume) => (addonMuscles.has(muscle) ? 2 : isMajor ? 1 : 0);
  return muscles
    .filter(({ totalEffectiveSets, target }) => totalEffectiveSets < target.min / 2)
    .sort((a, b) => priority(b) - priority(a) || a.totalEffectiveSets - b.totalEffectiveSets);
}

// --- Joints ---

export const JOINTS = Object.keys(PAIN_AREA_LABELS) as PainArea[];

/** Weekly points above which a joint had a lot. Half of it is moderate. Big joints take more than small ones. */
const JOINT_HIGH: Record<PainArea, number> = {
  shoulder: 60,
  knee: 60,
  hip: 45,
  lower_back: 45,
  elbow: 50,
  wrist: 30,
  ankle: 30,
  traps_neck: 30,
};

export type JointLevel = 'low' | 'moderate' | 'high';

export interface JointLoad {
  joint: PainArea;
  /** Working sets × intensity × `jointStress`, over the whole window. */
  score: number;
  /** Where "high" starts for this window. */
  highFrom: number;
  level: JointLevel;
  /** Latest unresolved report of the last 14 days, a red flag before any other. */
  painReport?: PainReport;
}

const setIntensity = ({ rpe, percent1RM }: LoggedSet) => intensityMultiplier(rpe, percent1RM);

/** Points of one session on a joint. `minStress` 2 leaves out exercises that barely touch it. */
function jointScore(log: WorkoutLog, exerciseMap: ExerciseMap, joint: PainArea, minStress = 1): number {
  return sum(
    workOf(log, exerciseMap).map(({ exercise, sets }) => {
      const stress = exercise.jointStress[joint] ?? 0;
      return stress >= minStress ? stress * sum(sets.map(setIntensity)) : 0;
    }),
  );
}

function jointLoad(joint: PainArea, { windowLogs, exerciseMap, range, painReports, todayDate }: Context): JointLoad {
  const score = round1(sum(windowLogs.map((log) => jointScore(log, exerciseMap, joint))));
  const highFrom = JOINT_HIGH[joint] * (range.days / 7);
  // Always recent ones, so looking at last week never hides a red flag.
  const reports = painReports
    .filter(
      ({ area, date, resolved }) =>
        area === joint && !resolved && date > addDays(todayDate, -PAIN_REPORT_DAYS) && date <= todayDate,
    )
    .sort((a, b) => Number(b.isRedFlag) - Number(a.isRedFlag) || b.date.localeCompare(a.date));
  return {
    joint,
    score,
    highFrom,
    level: score >= highFrom ? 'high' : score >= highFrom / 2 ? 'moderate' : 'low',
    ...(reports[0] && { painReport: reports[0] }),
  };
}

export const PAIN_REPORT_DAYS = 14;

// --- Overlap of close sessions ---

export type OverlapKind = 'cns' | 'axial' | 'shoulder' | 'muscle';

export interface OverlapWarning {
  /** The same date when both sessions were on one day. */
  fromDate: ISODate;
  toDate: ISODate;
  kinds: OverlapKind[];
  muscles: MuscleGroup[];
  textAr: string;
  fixAr: string;
}

/** Points from exercises with stress 2 or 3: about five sets of squats, or four hard deadlifts. */
const AXIAL_LIMIT = 10;
const SHOULDER_LIMIT = 8;
/** Direct sets at RPE 8 or more, in both sessions. */
const HARD_SETS_LIMIT = 3;

/** A set logged without any effort counts, or people who never enter RPE would never be warned. */
const isHardSet = ({ rpe, percent1RM }: LoggedSet) =>
  rpe !== undefined ? rpe >= 8 : percent1RM === undefined || percent1RM >= 80;

function hardMuscles(log: WorkoutLog, exerciseMap: ExerciseMap): Set<MuscleGroup> {
  const counts = new Map<MuscleGroup, number>();
  for (const { exercise, sets } of workOf(log, exerciseMap)) {
    const hard = sets.filter(isHardSet).length;
    for (const { muscle, factor } of exercise.muscleWeights) {
      if (factor === 1 && !FAST_RECOVERY.has(muscle)) counts.set(muscle, (counts.get(muscle) ?? 0) + hard);
    }
  }
  return new Set([...counts].filter(([, sets]) => sets >= HARD_SETS_LIMIT).map(([muscle]) => muscle));
}

const joinAr = (parts: readonly string[]) => parts.join('، و');

/** What one session asks of the parts that need time before the next one. */
export interface SessionStrain {
  tier: CnsTier;
  axial: number;
  shoulder: number;
  hard: ReadonlySet<MuscleGroup>;
}

export const sessionStrain = (log: WorkoutLog, exerciseMap: ExerciseMap): SessionStrain => ({
  tier: cnsTier(logCnsLoad(log, exerciseMap)),
  axial: jointScore(log, exerciseMap, 'lower_back', 2),
  shoulder: jointScore(log, exerciseMap, 'shoulder', 2),
  hard: hardMuscles(log, exerciseMap),
});

export interface Overlap {
  kinds: Set<OverlapKind>;
  muscles: Set<MuscleGroup>;
}

/** Why `second` comes too soon after `first`. No kinds when it does not. */
export function overlapBetween(first: SessionStrain, second: SessionStrain): Overlap {
  const muscles = new Set([...second.hard].filter((muscle) => first.hard.has(muscle)));
  const kinds = new Set<OverlapKind>();
  if (first.tier !== 'light' && second.tier === 'heavy') kinds.add('cns');
  if (first.axial >= AXIAL_LIMIT && second.axial >= AXIAL_LIMIT) kinds.add('axial');
  if (first.shoulder >= SHOULDER_LIMIT && second.shoulder >= SHOULDER_LIMIT) kinds.add('shoulder');
  if (muscles.size > 0) kinds.add('muscle');
  return { kinds, muscles };
}

export function overlapReasons({ kinds, muscles }: Overlap): string {
  const names = [...muscles].slice(0, 3).map((muscle) => MUSCLE_LABELS[muscle]);
  const reasons = [
    kinds.has('cns') && 'حمل عصبي تقيل ورا بعضه',
    kinds.has('axial') && 'ضغط كبير على القطنية في المرتين',
    kinds.has('shoulder') && 'ضغط كبير على الكتف في المرتين',
    kinds.has('muscle') && `شغل مباشر صعب على نفس العضلات (${joinAr(names)})`,
  ].filter((reason) => typeof reason === 'string');
  return `${joinAr(reasons)}.`;
}

/** One warning per pair of days, however many reasons it has. Newest first. */
function overlapWarnings({ finished, exerciseMap, range }: Context): OverlapWarning[] {
  const sessions = finished
    .filter(({ date }) => date >= addDays(range.from, -1) && date <= range.to)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
    .map((log) => ({ date: log.date, strain: sessionStrain(log, exerciseMap) }));

  const pairs = new Map<string, { from: ISODate; to: ISODate } & Overlap>();
  sessions.forEach((second, index) => {
    if (second.date < range.from) return;
    for (const first of sessions.slice(0, index)) {
      if (daysBetween(first.date, second.date) > 1) continue;
      const key = `${first.date} ${second.date}`;
      const pair = pairs.get(key) ?? { from: first.date, to: second.date, kinds: new Set(), muscles: new Set() };
      pairs.set(key, pair);
      const { kinds, muscles } = overlapBetween(first.strain, second.strain);
      for (const kind of kinds) pair.kinds.add(kind);
      for (const muscle of muscles) pair.muscles.add(muscle);
    }
  });

  return [...pairs.values()]
    .filter(({ kinds }) => kinds.size > 0)
    .map(({ from, to, kinds, muscles }) => ({
      fromDate: from,
      toDate: to,
      kinds: [...kinds],
      muscles: [...muscles],
      textAr: overlapReasons({ kinds, muscles }),
      fixAr: kinds.has('axial')
        ? 'المرة الجاية بدّل ترتيب اليومين، أو استخدم تمرينة مدعومة (ضهرك مسنود)، أو خلّي واحدة فيهم أخف.'
        : 'المرة الجاية سيب يوم بينهم، أو بدّل ترتيب الأيام، أو خلّي واحدة فيهم أخف.',
    }))
    .sort((a, b) => b.toDate.localeCompare(a.toDate) || b.fromDate.localeCompare(a.fromDate));
}

// --- Report ---

export interface DeloadHint {
  /** `combined`: tired days on top of a high load. `load`: the load alone passed the top limit. */
  kind: 'combined' | 'load' | 'recovery';
  textAr: string;
}

function deloadHint(cns: RollingCns, joints: readonly JointLoad[], tired: boolean): DeloadHint | undefined {
  const highCns = cns.tier === 'high' || cns.tier === 'deload';
  const highJoint = joints.some(({ level }) => level === 'high');
  if (tired && (highCns || highJoint)) {
    const source = highCns ? 'حمل جهازك العصبي عالي' : 'حمل مفاصلك عالي';
    return {
      kind: 'combined',
      textAr: `${source}، ونومك أو طاقتك واطيين. أسبوع أخف هيفيدك: قلل المجموعات من 30 لـ 40%، أو نزّل الأوزان من 10 لـ 15%.`,
    };
  }
  if (cns.tier === 'deload') {
    return {
      kind: 'load',
      textAr: 'اتمرنت بقوة الأسبوع ده. قلل المجموعات من 30 لـ 40% كام يوم عشان ترجع أقوى.',
    };
  }
  if (tired) {
    return { kind: 'recovery', textAr: 'حمل تمرينك مش عالي، بس نومك أو طاقتك واطيين. ابدأ بالنوم، وخفف لو لسه تعبان.' };
  }
  return undefined;
}

export interface VolumeInput {
  todayDate: ISODate;
  /** Milliseconds, for hours since a session. */
  now: number;
  window: VolumeWindow;
  /** Any order. The session in progress is ignored. */
  logs: readonly WorkoutLog[];
  exerciseMap: ExerciseMap;
  attendance: readonly AttendanceEntry[];
  painReports: readonly PainReport[];
  profile?: GoalProfile | undefined;
}

interface Context extends VolumeInput {
  range: DateRange;
  /** Newest first. */
  finished: readonly WorkoutLog[];
  windowLogs: readonly WorkoutLog[];
  previousLogs: readonly WorkoutLog[];
}

export interface VolumeReport {
  range: DateRange;
  /** Whether any session was ever finished. */
  hasHistory: boolean;
  sessions: number;
  workingSets: number;
  /** Sets of exercises that were deleted from the library. They count for the nervous system only. */
  unknownSets: number;
  muscles: MuscleVolume[];
  neglected: MuscleVolume[];
  /** The last seven days of the window. */
  cns: RollingCns;
  /** The seven days before those. */
  previousCnsScore: number;
  /** Hardest worked first. A joint with a pain report is always there. */
  joints: JointLoad[];
  overlaps: OverlapWarning[];
  /** About now, so only for windows that end today. */
  deload?: DeloadHint;
  /** Set when muscles and nervous system tell different stories. */
  insightAr?: string;
}

function pillarInsight(muscles: readonly MuscleVolume[], cns: RollingCns): string | undefined {
  const tired = muscles.filter(({ readiness }) => readiness === 'fatigued').length;
  const highCns = cns.tier === 'high' || cns.tier === 'deload';
  if (highCns && tired <= muscles.length / 4) {
    return 'أغلب عضلاتك فايقة، بس جهازك العصبي لسه شايل حمل الأيام اللي فاتت. لو الوزن حاسه أتقل من العادي، ده السبب.';
  }
  if (cns.tier === 'light' && tired > 0) {
    return 'في عضلات لسه مجهدة، بس جهازك العصبي مرتاح. تقدر تتمرن عضلات تانية عادي.';
  }
  return undefined;
}

export function buildVolumeReport(input: VolumeInput): VolumeReport {
  const { todayDate, window, logs, exerciseMap, attendance, profile } = input;
  const range = windowRange(window, todayDate);
  const previousTo = addDays(range.from, -1);
  const previous = { from: addDays(previousTo, 1 - range.days), to: previousTo, days: range.days };
  const finished = logs
    .filter((log) => log.endedAt !== undefined && log.date <= todayDate)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const windowLogs = finished.filter(({ date }) => inRange(date, range));
  const context: Context = {
    ...input,
    range,
    finished,
    windowLogs,
    previousLogs: finished.filter(({ date }) => inRange(date, previous)),
  };

  // `cardio_system` is not a muscle: it is only followed for people who train CrossFit.
  const tracked = [
    ...MAJOR_MUSCLES,
    ...MINOR_MUSCLES,
    ...((profile?.goalMix.crossfit ?? 0) >= 20 ? (['cardio_system'] as const) : []),
  ];
  const muscles = tracked.map((muscle) => muscleVolume(muscle, context));
  const cns = rollingCns(finished, exerciseMap, range.to);
  const joints = JOINTS.map((joint) => jointLoad(joint, context))
    .filter(({ score, painReport }) => score > 0 || painReport)
    .sort((a, b) => b.score / b.highFrom - a.score / a.highFrom);
  const endsToday = range.to === todayDate;
  const deload = endsToday ? deloadHint(cns, joints, needsDeload(attendance, todayDate)) : undefined;
  const insightAr = endsToday ? pillarInsight(muscles, cns) : undefined;
  const windowSets = windowLogs.flatMap((log) =>
    log.exercises.map(({ exerciseId, sets }) => ({ exerciseId, count: sets.filter(isWorkingSet).length })),
  );

  return {
    range,
    hasHistory: finished.length > 0,
    sessions: windowLogs.length,
    workingSets: sum(windowSets.map(({ count }) => count)),
    unknownSets: sum(windowSets.filter(({ exerciseId }) => !exerciseMap.has(exerciseId)).map(({ count }) => count)),
    muscles,
    neglected: neglected(muscles, profile),
    cns,
    previousCnsScore: rollingCns(finished, exerciseMap, addDays(range.to, -7)).score,
    joints,
    overlaps: overlapWarnings(context),
    ...(deload && { deload }),
    ...(insightAr && { insightAr }),
  };
}
