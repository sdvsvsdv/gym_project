import type {
  AttendanceEntry,
  CoachActionChip,
  ISODate,
  LoggedExercise,
  LoggedSet,
  PainReport,
  UserProfile,
  WorkoutLog,
} from '../db/types.ts';
import { WEEKDAYS } from '../config/profileOptions.ts';
import { addDays, weekdayOf } from '../utils/dates.ts';
import { fromKg, toKg, type WeightUnit } from '../utils/numbers.ts';
import { computeAttendanceStats } from './attendance.ts';
import type { TodaySchedule, UpcomingDay } from './programSchedule.ts';
import type { SwapRequest } from './swapEngine.ts';
import { cnsTier, sessionTotals, topE1RM, type CnsTier, type WeeklyCnsTier } from './workoutMath.ts';

export { computeAttendanceStats } from './attendance.ts';

// Offline coach (TRAINING_RULES.md sections 1 and 3). Every rule returns short text plus
// `CoachActionChip`s, the shape the online coach answers with, so both feed the same screens.

export type RecoveryStatus = 'fresh' | 'moderate' | 'low' | 'deload_hint' | 'unknown';

type BriefingProfile = Pick<
  UserProfile,
  'nickname' | 'preferredTone' | 'goalMix' | 'addons' | 'daysPerWeek' | 'preferredDays'
>;

export interface BriefingInput {
  todayDate: ISODate;
  /** Missing when storage is blocked. */
  profile?: BriefingProfile | undefined;
  /** Any range and order. Rules look at the last 14 days, the streak as far back as it goes. */
  attendance: readonly AttendanceEntry[];
  /** Load of the last seven days, once workouts are logged. */
  recentCnsLevel?: 'low' | 'moderate' | 'high' | undefined;
  /** Name of the active program. */
  activeProgramLabel?: string | undefined;
  /** What the active program asks for today. */
  schedule?: TodaySchedule | undefined;
  /** Weekdays of the active program. The preferred days when missing. */
  trainingDays?: readonly number[] | undefined;
}

export interface DailyBriefing {
  greetingAr: string;
  headlineAr: string;
  /** 2 to 4 short lines. */
  bodyLinesAr: string[];
  recoveryStatus: RecoveryStatus;
  warmupFocusNoteAr: string;
  deloadSuggested: boolean;
  /** Set together with `deloadSuggested`. */
  deloadNoteAr?: string;
  /** 1 to 3 quick actions. */
  actions: CoachActionChip[];
}

/** Picks the wording for the user's tone: gym buddy first, brief second. */
type Say = (buddy: string, brief: string) => string;

const DELOAD_WINDOW_DAYS = 5;
const DELOAD_LOW_DAYS = 2;

const openScreen = (labelAr: string, route: string): CoachActionChip => ({
  labelAr,
  type: 'OPEN_GUIDE',
  payload: { route },
});
const markRest = (labelAr: string, date: ISODate): CoachActionChip => ({
  labelAr,
  type: 'MARK_REST',
  payload: { date },
});

const isLowDay = ({ sleepScore = 5, energyScore = 5 }: AttendanceEntry) => sleepScore <= 2 || energyScore <= 2;

/** Two or more days of poor sleep or energy among the last five. */
export function needsDeload(attendance: readonly AttendanceEntry[], todayDate: ISODate): boolean {
  const from = addDays(todayDate, 1 - DELOAD_WINDOW_DAYS);
  const lowDays = attendance.filter((entry) => entry.date >= from && entry.date <= todayDate && isLowDay(entry));
  return lowDays.length >= DELOAD_LOW_DAYS;
}

/** How today feels. Yesterday's scores say little about it, so without new ones it is `unknown`. */
function todaysRecovery(
  today: AttendanceEntry | undefined,
  recentCnsLevel: BriefingInput['recentCnsLevel'],
): Exclude<RecoveryStatus, 'deload_hint'> {
  const { sleepScore, energyScore, sorenessScore } = today ?? {};
  if (today && (isLowDay(today) || sorenessScore === 5)) return 'low';
  if (sleepScore === undefined && energyScore === undefined && sorenessScore === undefined) return 'unknown';
  const isGood = (sleepScore ?? 4) >= 4 && (energyScore ?? 4) >= 4 && (sorenessScore ?? 1) <= 2;
  return isGood && recentCnsLevel !== 'high' ? 'fresh' : 'moderate';
}

/** Arabic counting of sessions in a row. */
export function streakLabel(streak: number): string {
  if (streak === 0) return 'ابدأ سلسلة جديدة';
  if (streak === 1) return 'تمرينة واحدة';
  if (streak === 2) return 'تمرينتين ورا بعض';
  const lastTwo = streak % 100;
  return `${streak} ${lastTwo >= 3 && lastTwo <= 10 ? 'تمرينات' : 'تمرينة'} ورا بعض`;
}

function missedDayLines(
  { missReason, rescheduleChoice }: AttendanceEntry,
  /** When the active program continues. */
  nextLine: string | undefined,
  say: Say,
): string[] {
  const reasonLine = {
    busy: say('الدنيا بتزحم ساعات، عادي جداً.', 'يوم زحمة، عادي.'),
    tired: say('جسمك طلب راحة وانت سمعته. نام بدري النهارده.', 'جسمك محتاج راحة. نام بدري.'),
    sick: say(
      'ألف سلامة عليك! ارتاح لحد ما تتحسن، ولو التعب طوّل شوف دكتور.',
      'سلامتك. ارتاح لحد ما تتحسن، ولو التعب طوّل شوف دكتور.',
    ),
    other: say('مش لازم سبب، كلنا بيعدي علينا أيام كده.', 'مفيش مشكلة، بتحصل.'),
  };
  const planLine = {
    shift_forward: say('التمرينة مستنياك في أقرب يوم فاضي.', 'التمرينة اترحّلت لأقرب يوم فاضي.'),
    skip_day: say('هنعدّي اليوم ده ونكمل جدولنا عادي.', 'اليوم اتعدّى، والجدول زي ما هو.'),
    shorten: say(
      'بكرة تمرينة مختصرة: تمرينين تلاتة أساسيين وتروّح.',
      'بكرة تمرينة مختصرة: 2 أو 3 تمارين أساسية.',
    ),
  };
  return [
    missReason ? reasonLine[missReason] : say('يوم واحد مش هيضيّع تعبك.', 'يوم واحد مش هيأثر على تقدمك.'),
    // While sick, "come back tomorrow" would be the wrong push.
    missReason === 'sick' && rescheduleChoice !== 'skip_day'
      ? say('التمرينة مش هتطير، نكمل لما تخف.', 'كمّل لما تخف.')
      : rescheduleChoice
        ? (nextLine ?? planLine[rescheduleChoice])
        : say('قولي نعوضها إزاي، وأنا هفكرك.', 'اختار هتعوضها إزاي.'),
  ];
}

/** What yesterday means for a day that is still open, if anything. */
function yesterdayLine(
  yesterday: AttendanceEntry | undefined,
  wasTrainingDay: boolean,
  hasHistory: boolean,
  say: Say,
): string | undefined {
  if (!yesterday) {
    // A new user has not forgotten anything.
    if (!wasTrainingDay || !hasHistory) return undefined;
    return say('إمبارح ماتسجلش. لو اتمرنت، سجّله من شريط الأسبوع.', 'إمبارح مش متسجل. تقدر تسجله من شريط الأسبوع.');
  }
  if (yesterday.status !== 'missed') return undefined;
  if (yesterday.missReason === 'sick') {
    return say('لو لسه تعبان من إمبارح، كمّل راحة.', 'لو لسه تعبان، كمّل راحة.');
  }
  if (yesterday.rescheduleChoice === 'shorten') {
    return say('زي ما اتفقنا: النهارده تمرينين تلاتة أساسيين وخلاص.', 'النهارده تمرينة مختصرة: 2 أو 3 تمارين أساسية.');
  }
  if (yesterday.rescheduleChoice === 'shift_forward') {
    return say('تمرينة إمبارح لسه مستنياك. لو فاضي، النهارده وقتها.', 'تمرينة إمبارح مترحّلة. لو فاضي، اعملها النهارده.');
  }
  return undefined;
}

function recoveryLine(status: RecoveryStatus, trained: boolean, say: Say): string {
  switch (status) {
    case 'fresh':
      return trained
        ? say('وكمان جسمك فايق. كده تمام أوي.', 'الريكافري كويس.')
        : say('جسمك فايق. استغلها في التمرينة الجاية.', 'الريكافري كويس للتمرينة الجاية.');
    case 'moderate':
      return say('جسمك ماشي حاله. نومة حلوة النهارده هتفرق.', 'الريكافري متوسط. اهتم بالنوم.');
    case 'low':
      return say(
        'جسمك تعبان شوية. نام بدري، وخفف التمرينة الجاية لو لسه كده.',
        'الريكافري واطي. نام بدري، وخفف التمرينة الجاية لو استمر.',
      );
    case 'deload_hint':
    case 'unknown':
      return say('وقولي نمت إزاي وطاقتك عاملة إيه.', 'سجّل النوم والطاقة كمان.');
  }
}

/** Keeps a Latin name from reordering the Arabic around it. Right-to-left inside, for names such as `Hybrid 5 أيام`. */
const isolate = (text: string) => `\u2067${text}\u2069`;

/** Arabic counting: تمرينة واحدة، تمرينتين، 3 تمارين، 11 تمرينة. */
export function exercisesLabel(count: number): string {
  if (count === 1) return 'تمرينة واحدة';
  if (count === 2) return 'تمرينتين';
  const lastTwo = count % 100;
  return `${count} ${lastTwo >= 3 && lastTwo <= 10 ? 'تمارين' : 'تمرينة'}`;
}

/** `بكرة`, `يوم الخميس`, or `المرة الجاية` for a program without weekdays. */
export function whenLabel({ date }: Pick<UpcomingDay, 'date'>, todayDate: ISODate): string {
  if (date === undefined) return 'المرة الجاية';
  return date === addDays(todayDate, 1) ? 'بكرة' : `يوم ${WEEKDAYS[weekdayOf(date)]}`;
}

export const nextDayLine = (next: UpcomingDay, todayDate: ISODate): string =>
  `الجاي ${whenLabel(next, todayDate)}: ${isolate(next.day.labelAr)}${next.isCondensed ? ' (مختصرة)' : ''}.`;

/** How a missed day changed the plan for today. */
export function outcomeLine(
  { outcome, missed, day }: Pick<TodaySchedule, 'outcome' | 'missed' | 'day'>,
  say: Say = (buddy) => buddy,
): string | undefined {
  const label = missed?.day && isolate(missed.day.labelAr);
  switch (outcome) {
    case 'shift':
      return label && label === (day && isolate(day.labelAr))
        ? say('اترحّلت من اليوم اللي فات، والباقي اتزق وراها.', 'مترحّلة من يوم فات، والباقي بعدها.')
        : say('الجدول اترحّل لقدام زي ما طلبت.', 'الجدول اترحّل لقدام.');
    case 'condense':
      return say('نسخة مختصرة زي ما اتفقنا: الأساسيات بس وتروّح.', 'نسخة مختصرة: الأساسيات بس.');
    case 'skip':
      return label && say(`عدّينا ${label}، والجدول ماشي عادي.`, `${label} اتعدّت، والجدول زي ما هو.`);
    case undefined:
      return undefined;
  }
}

/** Only a hard week is worth a line, and it never asks for a rest that is already happening. */
function weekLoadLine(status: AttendanceEntry['status'] | undefined, isTrainingDay: boolean, say: Say): string {
  if (status === 'trained') {
    return say(
      'حمل آخر 7 أيام عالي على جهازك العصبي. خلي الجاية أخف.',
      'الحمل العصبي لآخر 7 أيام عالي. خفف الجاية.',
    );
  }
  if (status !== undefined || !isTrainingDay) {
    return say(
      'حمل آخر 7 أيام عالي على جهازك العصبي، فالراحة دي جاية في وقتها.',
      'الحمل العصبي لآخر 7 أيام عالي. الراحة مناسبة.',
    );
  }
  return say(
    'حمل آخر 7 أيام عالي على جهازك العصبي. خلي النهارده أخف أو مسنود.',
    'الحمل العصبي لآخر 7 أيام عالي. خفف النهارده أو العب مسنود.',
  );
}

function warmupNote(profile: BriefingProfile | undefined, say: Say): string {
  const later = 'وزرار «تسخين» جوه التمرينة بيحسبلك التدرّج.';
  const { goalMix, addons = [] } = profile ?? {};
  const focus = addons.includes('mobility')
    ? say('خد 5 دقايق حركة للحوض والأنكل والكتف قبل البار.', '5 دقايق حركة للحوض والأنكل والكتف.')
    : addons.includes('core')
      ? say('صحّي وسطك الأول: مجموعتين Dead Bug و Bird Dog.', 'مجموعتين Dead Bug و Bird Dog.')
      : goalMix && goalMix.powerlifting >= Math.max(goalMix.bodybuilding, goalMix.crossfit, goalMix.hybrid)
        ? say('ابدأ بالبار الفاضي، وزوّد على 3 أو 4 مجموعات خفيفة.', 'بار فاضي، ثم 3 أو 4 مجموعات متدرجة.')
        : addons.includes('grip')
          ? say('سخّن رسغك وصوابعك دقيقتين قبل أي سحب.', 'دقيقتين للرسغ والصوابع قبل السحب.')
          : say('5 دقايق كارديو خفيف، وبعدها مجموعتين خفاف من أول تمرينة.', '5 دقايق كارديو، ثم مجموعتين خفاف.');
  return `${focus} ${later}`;
}

/** Card the user sees first every day: how things stand and what to do next. */
export function buildDailyBriefing(input: BriefingInput): DailyBriefing {
  const { todayDate, profile, recentCnsLevel, activeProgramLabel } = input;
  const say: Say = (buddy, brief) => (profile?.preferredTone === 'concise_pro' ? brief : buddy);
  const name = isolate(profile?.nickname ?? 'بطل');

  const recent = input.attendance.filter(({ date }) => date > addDays(todayDate, -14) && date <= todayDate);
  const today = recent.find(({ date }) => date === todayDate);
  const yesterdayDate = addDays(todayDate, -1);
  const yesterday = recent.find(({ date }) => date === yesterdayDate);
  const trainingDays = input.trainingDays ?? profile?.preferredDays ?? [];
  // A program without any exercises yet has nothing to say.
  const schedule = input.schedule?.kind === 'empty' ? undefined : input.schedule;
  const isTrainingDay = schedule ? schedule.day !== undefined : trainingDays.includes(weekdayOf(todayDate));
  const nextLine = schedule?.next && nextDayLine(schedule.next, todayDate);
  // A finished session counts, even when the check-in was left open.
  const status = today?.status ?? (schedule?.completedToday ? 'trained' : undefined);

  const deloadSuggested = needsDeload(recent, todayDate);
  const recovery = todaysRecovery(today, recentCnsLevel);
  const recoveryStatus = deloadSuggested ? 'deload_hint' : recovery;
  const library = openScreen('مكتبة التمارين', '/exercises');
  const planOrLibrary = schedule ? openScreen('برنامجي', '/programs') : library;

  let headlineAr: string;
  let bodyLinesAr: string[];
  let actions: CoachActionChip[];

  switch (status) {
    case 'trained': {
      const { streak } = computeAttendanceStats(input.attendance, trainingDays, todayDate);
      headlineAr = say('عاش! تمرينة النهارده في الجيب.', 'تمرينة النهارده اتسجلت.');
      bodyLinesAr = [
        streak >= 2
          ? say(`${streakLabel(streak)}. كمّل كده!`, `${streakLabel(streak)}.`)
          : say('أول خطوة في سلسلة جديدة.', 'بداية سلسلة جديدة.'),
        recoveryLine(recovery, true, say),
        ...(nextLine ? [nextLine] : []),
      ];
      actions = [planOrLibrary];
      break;
    }
    case 'rest':
    case 'active_recovery':
      headlineAr =
        status === 'rest'
          ? say('يوم راحة، وده جزء من التمرين.', 'يوم راحة.')
          : say('حلو، حركة خفيفة وجسمك بيتشحن.', 'استشفاء خفيف.');
      bodyLinesAr = [
        status === 'rest'
          ? say('العضلة بتكبر وانت مرتاح. كُل كويس واشرب مية.', 'كُل بروتين كفاية واشرب مية.')
          : say('خليها سهلة: مشي أو إطالة، من غير ما تنهج.', 'مشي أو إطالة بمجهود خفيف.'),
        recoveryLine(recovery, false, say),
        ...(nextLine ? [nextLine] : []),
      ];
      actions = [planOrLibrary];
      break;
    case 'missed':
      headlineAr = say('ولا يهمك، يوم وعدّى.', 'يوم فات، نكمل عادي.');
      bodyLinesAr = today ? missedDayLines(today, nextLine, say) : [];
      actions = [planOrLibrary];
      break;
    case undefined: {
      const moved = schedule && outcomeLine(schedule, say);
      const note =
        // The program already moved, so a reminder of how to make up for it would say the same twice.
        moved && yesterday?.missReason !== 'sick'
          ? undefined
          : yesterdayLine(yesterday, trainingDays.includes(weekdayOf(yesterdayDate)), recent.length > 0, say);
      const wait = openScreen(schedule ? 'تمرينة اليوم' : 'افتح التمرين', '/workout');
      if (schedule) {
        const { day, next } = schedule;
        const size = day && exercisesLabel(day.slots.length);
        headlineAr = day
          ? say(`النهارده عليك ${isolate(day.labelAr)}.`, `النهارده: ${isolate(day.labelAr)}.`)
          : say('النهارده راحة حسب جدولك.', 'راحة حسب الجدول.');
        bodyLinesAr = [
          ...(note ? [note] : []),
          ...(moved ? [moved] : []),
          ...(day
            ? moved
              ? []
              : [
                  activeProgramLabel
                    ? say(`${size} من ${isolate(activeProgramLabel)}، جاهزين بأهدافهم.`, `${size} من ${isolate(activeProgramLabel)}.`)
                    : `${size}.`,
                ]
            : next
              ? [nextDayLine(next, todayDate)]
              : []),
          recoveryLine('unknown', false, say),
        ];
        actions =
          day && !deloadSuggested && yesterday?.missReason !== 'sick'
            ? [wait, planOrLibrary]
            : [markRest('سجّلها راحة', todayDate), openScreen('افتح التمرين', '/workout')];
        break;
      }
      headlineAr = isTrainingDay
        ? say('النهارده يوم تمرين. جاهز؟', 'النهارده يوم تمرين.')
        : say('النهارده مش يوم تمرين في جدولك.', 'النهارده خارج أيام تمرينك.');
      bodyLinesAr = [
        ...(note ? [note] : []),
        isTrainingDay
          ? say('روحت الجيم ولا لسه؟ سجّلها أول ما تخلص.', 'سجّل حضورك بعد التمرينة.')
          : say('لو اتمرنت برضه سجّلها، ولو لأ ارتاح براحتك.', 'سجّل راحة، أو تمرينة لو اتمرنت.'),
        recoveryLine('unknown', false, say),
      ];
      actions =
        isTrainingDay && !deloadSuggested && yesterday?.missReason !== 'sick'
          ? [wait, library]
          : [markRest('سجّلها راحة', todayDate), openScreen('افتح التمرين', '/workout')];
      break;
    }
  }

  // With a deload hint, the load joins that note instead of nagging twice.
  if (recentCnsLevel === 'high' && !deloadSuggested) {
    const line = weekLoadLine(status, isTrainingDay, say);
    // On an open day it takes the place of the reminder to check in: the form right below asks the same,
    // and has to stay near the top of a small screen.
    bodyLinesAr = status
      ? [line, ...bodyLinesAr]
      : [...bodyLinesAr.slice(0, schedule ? -1 : -2), line, ...bodyLinesAr.slice(-1)];
  }

  return {
    greetingAr: say(`أهلاً يا ${name}!`, `أهلاً ${name}.`),
    headlineAr,
    bodyLinesAr,
    recoveryStatus,
    warmupFocusNoteAr: warmupNote(profile, say),
    deloadSuggested,
    ...(deloadSuggested && {
      deloadNoteAr:
        recentCnsLevel === 'high'
          ? say(
              'حمل آخر 7 أيام عالي، ونومك أو طاقتك واطيين. قلل مجموعاتك من 30 لـ 40% الأسبوع ده، أو خد يوم راحة. خطوة ذكية مش تراجع.',
              'حمل عصبي عالي مع نوم أو طاقة واطيين. Deload مقترح: قلل المجموعات من 30 لـ 40% الأسبوع ده، أو يوم راحة.',
            )
          : say(
              'نومك أو طاقتك واطيين بقالهم كام يوم. قلل مجموعاتك من 30 لـ 40% الأسبوع ده، أو خد يوم راحة. دي خطوة ذكية مش تراجع.',
              'نوم أو طاقة واطيين في يومين أو أكتر. Deload مقترح: قلل المجموعات من 30 لـ 40% الأسبوع ده، أو يوم راحة.',
            ),
    }),
    actions,
  };
}

// --- During a workout ---

export type FeelingChip = 'too_heavy' | 'easy' | 'busy' | 'tightness' | 'pain';

const RED_FLAG_SYMPTOMS: ReadonlySet<PainReport['symptomType']> = new Set([
  'sharp_pain',
  'numbness',
  'instability',
  'pop_swelling',
]);

/**
 * TRAINING_RULES.md section 9. Every `PainArea` is a joint or the spine, so severity alone is enough.
 * A strict yes or no: nothing in the app may soften it.
 */
export function isPainRedFlag(symptomType: PainReport['symptomType'] | undefined, severity: number | undefined): boolean {
  return (symptomType !== undefined && RED_FLAG_SYMPTOMS.has(symptomType)) || (severity ?? 0) >= 4;
}

export interface MidSetInput {
  feeling: FeelingChip;
  tone?: UserProfile['preferredTone'] | undefined;
  unit: WeightUnit;
  exerciseId: string;
  /** Where it hurts, from the triage. */
  area?: PainReport['area'] | undefined;
  /** The set the feeling is about. Missing before the first one. */
  lastSet?: Pick<LoggedSet, 'weight' | 'reps'> | undefined;
  /** `false` when the exercise was deleted from the library, or must simply stop. */
  canSwap: boolean;
  /** Pain only: the answers of the triage, as far as they are filled in. */
  symptomType?: PainReport['symptomType'] | undefined;
  severity?: number | undefined;
}

export interface MidSetReply {
  /** `stop` is the red flag banner. Nothing else may use it. */
  kind: 'tip' | 'stop';
  titleAr: string;
  linesAr: string[];
  actions: CoachActionChip[];
}

const unitLabel = (unit: WeightUnit) => (unit === 'kg' ? 'كجم' : 'رطل');
const LOAD_STEP: Record<WeightUnit, number> = { kg: 2.5, lb: 5 };

/** `payload` holds absolute values for the next set, so tapping twice changes nothing more. */
const adjustLoad = (labelAr: string, payload: { weightKg?: number; reps?: number }): CoachActionChip => ({
  labelAr,
  type: 'ADJUST_LOAD',
  payload,
});

const openSwaps = (labelAr: string, request: SwapRequest): CoachActionChip => ({
  labelAr,
  type: 'SWAP_EXERCISE',
  payload: { ...request },
});

/** A loadable weight 5 to 10% lighter. `undefined` when plates cannot land in that range. */
function lighterWeight(weight: number, step: number): number | undefined {
  const target = Math.floor((weight * 0.95) / step + 1e-6) * step;
  return target > 0 && target >= weight * 0.9 - 1e-6 ? target : undefined;
}

/** Instant answer to a feeling chip. Short enough to read between two sets. */
export function getMidSetCoachReply(input: MidSetInput): MidSetReply {
  const { feeling, unit, exerciseId, lastSet, canSwap } = input;
  const say: Say = (buddy, brief) => (input.tone === 'concise_pro' ? brief : buddy);
  const step = LOAD_STEP[unit];
  const weight = fromKg(lastSet?.weight ?? 0, unit);
  const reps = lastSet?.reps ?? 0;
  const exercisePage = `/exercises/${encodeURIComponent(exerciseId)}`;

  switch (feeling) {
    case 'too_heavy': {
      const lighter = lighterWeight(weight, step);
      return {
        kind: 'tip',
        titleAr: say('ولا يهمك، ننزّل شوية.', 'نزّل الحمل.'),
        linesAr: [
          lighter !== undefined
            ? `نزّل من 5 لـ 10% في المجموعة الجاية: حوالي ${lighter} ${unitLabel(unit)}.`
            : weight > 0
              ? 'نزّل لأقرب وزن أخف متاح، أو قلل عدتين.'
              : 'قلل عدتين تلاتة، أو خد راحة أطول.',
          say('أو شيل مجموعة من اللي باقي. عدات نضيفة أهم من رقم على البار.', 'أو قلل مجموعة. الأولوية للتكنيك.'),
        ],
        actions: [
          ...(lighter !== undefined
            ? [adjustLoad(`خليها ${lighter} ${unitLabel(unit)}`, { weightKg: toKg(lighter, unit) })]
            : []),
          ...(lighter === undefined && reps > 3 ? [adjustLoad(`خليها ${reps - 2} عدات`, { reps: reps - 2 })] : []),
        ],
      };
    }
    case 'easy': {
      const heavier = Math.round((weight + step) * 100) / 100;
      return {
        kind: 'tip',
        titleAr: say('حلو! جسمك جاهز لأكتر.', 'زوّد الحمل.'),
        linesAr: [
          weight > 0
            ? `المجموعة الجاية زوّد ${step} ${unitLabel(unit)}، أو عدة لعدتين بنفس الوزن.`
            : 'المجموعة الجاية زوّد عدة لعدتين.',
          say('بس الفورم يفضل زي ما هو. لو اتكسر، ارجع للوزن ده.', 'بشرط ثبات التكنيك.'),
        ],
        actions: [
          ...(weight > 0
            ? [adjustLoad(`خليها ${heavier} ${unitLabel(unit)}`, { weightKg: toKg(heavier, unit) })]
            : []),
          ...(reps > 0 ? [adjustLoad(`خليها ${reps + 1} عدات`, { reps: reps + 1 })] : []),
        ],
      };
    }
    case 'busy':
      return {
        kind: 'tip',
        titleAr: say('عادي، الجيم كله هنا النهارده.', 'الجهاز مشغول.'),
        linesAr: [
          say('اسأل اللي عليه فاضله كام مجموعة، وممكن تبدّلوا سوا.', 'اسأل فاضل كام مجموعة، أو بدّلوا سوا.'),
          canSwap ? 'أو خد بديل قريب منها بضغطة واحدة.' : 'أو العب تمرينة تانية وارجعلها.',
        ],
        actions: canSwap ? [openSwaps('شوف البدايل', { reason: 'busy' })] : [],
      };
    case 'tightness':
      return {
        kind: 'tip',
        titleAr: say('استنى، نهدّيها.', 'خفف وراجع الوضع.'),
        linesAr: [
          'خد دقيقة حركة خفيفة من غير وزن، وراجع مسكتك ووقفتك في صفحة التمرينة.',
          say(
            'كمّل بوزن أخف ونزول بطيء. لو الشد زاد، وقّف التمرينة أو خد بديل مسنود.',
            'كمّل أخف وبنزول بطيء. لو زاد، وقّف أو خد بديل مسنود.',
          ),
          'لو ده وجع مش شد، دوس «حاسس بوجع».',
        ],
        actions: [
          ...(canSwap
            ? [openSwaps('هات بديل مدعوم (ضهرك مسنود)', { reason: 'fatigue', supportedOnly: true })]
            : []),
          openScreen('راجع التكنيك', exercisePage),
        ],
      };
    case 'pain':
      return isPainRedFlag(input.symptomType, input.severity)
        ? {
            kind: 'stop',
            titleAr: 'وقّف التمرينة دي دلوقتي',
            // Same words in every tone: safety text is not a matter of style.
            linesAr: [
              'العلامات دي مش تعب تمرين عادي. ماتكملش عليها، وماتجربش وزن أخف.',
              'نزّل الحمل بهدوء وريّح المكان، ومن غير إطالة قوية.',
              'لو الألم مستمر أو بيزيد، اكشف عند دكتور أو أخصائي علاج طبيعي. لو في تنميل أو ضعف أو ورم، ماتستناش.',
            ],
            actions: [],
          }
        : {
            kind: 'tip',
            titleAr: say('خلينا نتطمن الأول.', 'تقييم سريع.'),
            linesAr: [
              'لو خفيف: وقّف لحظة، راجع مسكتك ووقفتك، وكمّل أخف بمدى مريح أو بديل مسنود.',
              'لو زاد أو بقى حاد، وقّف التمرينة على طول.',
            ],
            actions: canSwap
              ? [
                  openSwaps('شوف بديل أخف على المفصل', {
                    reason: 'pain',
                    ...(input.area && { discomfortArea: input.area }),
                  }),
                ]
              : [],
          };
  }
}

/** Arabic counting: مجموعة واحدة، مجموعتين، 3 مجموعات، 11 مجموعة. */
export function setsLabel(count: number): string {
  if (count === 0) return 'مفيش مجموعات';
  if (count === 1) return 'مجموعة واحدة';
  if (count === 2) return 'مجموعتين';
  const lastTwo = count % 100;
  return `${count} ${lastTwo >= 3 && lastTwo <= 10 ? 'مجموعات' : 'مجموعة'}`;
}

export const CNS_TIER_LABELS: Record<CnsTier, string> = { light: 'خفيف', moderate: 'متوسط', heavy: 'تقيل' };

export const WEEKLY_CNS_LABELS: Record<WeeklyCnsTier, string> = {
  light: 'خفيف',
  moderate: 'متوسط',
  high: 'عالي',
  deload: 'محتاج تخفيف',
};

export interface DebriefContext {
  tone?: UserProfile['preferredTone'] | undefined;
  unit: WeightUnit;
  cnsLoad: number;
  /** Best e1RM of the session that beat an earlier one. */
  record?: { nameAr: string; e1RMKg: number } | undefined;
  hadPain: boolean;
  hadRedFlag: boolean;
  hadTweak: boolean;
}

/** Best improvement over an earlier e1RM. A first session has nothing to beat, so it sets no record. */
export function findRecord(
  exercises: readonly LoggedExercise[],
  previousBest: (exerciseId: string) => number | undefined,
): { exerciseId: string; e1RMKg: number } | undefined {
  let record: { exerciseId: string; e1RMKg: number; gain: number } | undefined;
  for (const { exerciseId, sets } of exercises) {
    const best = topE1RM(sets);
    const before = previousBest(exerciseId);
    if (best === undefined || before === undefined || best <= before) continue;
    const gain = best / before;
    if (!record || gain > record.gain) record = { exerciseId, e1RMKg: best, gain };
  }
  return record && { exerciseId: record.exerciseId, e1RMKg: record.e1RMKg };
}

/** Closing words of a session. Saved with the log, and the user may edit them. */
export function buildPostWorkoutDebrief(log: Pick<WorkoutLog, 'exercises'>, context: DebriefContext): string {
  const { unit, cnsLoad, record, hadPain, hadRedFlag, hadTweak } = context;
  const say: Say = (buddy, brief) => (context.tone === 'concise_pro' ? brief : buddy);
  const { workingSets, volumeKg } = sessionTotals(log.exercises);
  const volume = Math.round(fromKg(volumeKg, unit)).toLocaleString('en-US');
  const tier = cnsTier(cnsLoad);
  const total = volumeKg > 0 ? `${setsLabel(workingSets)} بحجم ${volume} ${unitLabel(unit)}` : setsLabel(workingSets);

  return [
    say(`عاش! خلّصت ${total}.`, `الإجمالي: ${total}.`),
    record &&
      say(
        `رقم جديد في ${record.nameAr}: e1RM حوالي ${Math.round(fromKg(record.e1RMKg, unit))} ${unitLabel(unit)}!`,
        `أعلى e1RM في ${record.nameAr}: ${Math.round(fromKg(record.e1RMKg, unit))} ${unitLabel(unit)}.`,
      ),
    `الحمل العصبي ${CNS_TIER_LABELS[tier]}${tier === 'heavy' ? '، فخلي بكرة راحة أو تمرينة خفيفة' : ''}.`,
    hadRedFlag
      ? 'سجّلت وجع محتاج اهتمام: ماترجعش للتمرينة دي قبل ما تتطمن، ولو مستمر اكشف عند دكتور.'
      : hadPain
        ? 'خد بالك من المكان اللي ضايقك، ولو فضل موجود خفف المرة الجاية.'
        : hadTweak
          ? 'غيّرت حاجة في التكنيك؟ اكتب كانت مريحة قد إيه.'
          : say('كُل كويس ونام بدري.', 'اهتم بالأكل والنوم.'),
  ]
    .filter(Boolean)
    .join(' ');
}
