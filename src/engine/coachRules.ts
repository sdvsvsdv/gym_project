import type { AttendanceEntry, CoachActionChip, ISODate, UserProfile } from '../db/types.ts';
import { addDays, weekdayOf } from '../utils/dates.ts';
import { computeAttendanceStats } from './attendance.ts';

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
  /** From the fatigue engine, once workouts are logged. */
  recentCnsLevel?: 'low' | 'moderate' | 'high' | undefined;
  /** From the active program, such as "Lower A". */
  activeProgramLabel?: string | undefined;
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
function needsDeload(attendance: readonly AttendanceEntry[], todayDate: ISODate): boolean {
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

function missedDayLines({ missReason, rescheduleChoice }: AttendanceEntry, say: Say): string[] {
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
        ? planLine[rescheduleChoice]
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

function warmupNote(profile: BriefingProfile | undefined, say: Say): string {
  const later = 'التدرّج المحسوب قريب.';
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
  // Isolated, so a Latin nickname cannot reorder the Arabic around it.
  const name = `\u2068${profile?.nickname ?? 'بطل'}\u2069`;

  const recent = input.attendance.filter(({ date }) => date > addDays(todayDate, -14) && date <= todayDate);
  const today = recent.find(({ date }) => date === todayDate);
  const yesterdayDate = addDays(todayDate, -1);
  const yesterday = recent.find(({ date }) => date === yesterdayDate);
  const preferredDays = profile?.preferredDays ?? [];
  const isTrainingDay = preferredDays.includes(weekdayOf(todayDate));

  const deloadSuggested = needsDeload(recent, todayDate);
  const recovery = todaysRecovery(today, recentCnsLevel);
  const recoveryStatus = deloadSuggested ? 'deload_hint' : recovery;
  const library = openScreen('مكتبة التمارين', '/exercises');

  let headlineAr: string;
  let bodyLinesAr: string[];
  let actions: CoachActionChip[];

  switch (today?.status) {
    case 'trained': {
      const { streak } = computeAttendanceStats(input.attendance, preferredDays, todayDate);
      headlineAr = say('عاش! تمرينة النهارده في الجيب.', 'تمرينة النهارده اتسجلت.');
      bodyLinesAr = [
        streak >= 2
          ? say(`${streakLabel(streak)}. كمّل كده!`, `${streakLabel(streak)}.`)
          : say('أول خطوة في سلسلة جديدة.', 'بداية سلسلة جديدة.'),
        recoveryLine(recovery, true, say),
      ];
      actions = [library];
      break;
    }
    case 'rest':
    case 'active_recovery':
      headlineAr =
        today.status === 'rest'
          ? say('يوم راحة، وده جزء من التمرين.', 'يوم راحة.')
          : say('حلو، حركة خفيفة وجسمك بيتشحن.', 'استشفاء خفيف.');
      bodyLinesAr = [
        today.status === 'rest'
          ? say('العضلة بتكبر وانت مرتاح. كُل كويس واشرب مية.', 'كُل بروتين كفاية واشرب مية.')
          : say('خليها سهلة: مشي أو إطالة، من غير ما تنهج.', 'مشي أو إطالة بمجهود خفيف.'),
        recoveryLine(recovery, false, say),
      ];
      actions = [library];
      break;
    case 'missed':
      headlineAr = say('ولا يهمك، يوم وعدّى.', 'يوم فات، نكمل عادي.');
      bodyLinesAr = missedDayLines(today, say);
      actions = [library];
      break;
    case undefined: {
      const note = yesterdayLine(yesterday, preferredDays.includes(weekdayOf(yesterdayDate)), recent.length > 0, say);
      headlineAr = isTrainingDay
        ? activeProgramLabel
          ? say(`النهارده عليك ${activeProgramLabel}.`, `النهارده: ${activeProgramLabel}.`)
          : say('النهارده يوم تمرين. جاهز؟', 'النهارده يوم تمرين.')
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
          ? [openScreen('افتح التمرين', '/workout'), library]
          : [markRest('سجّلها راحة', todayDate), openScreen('افتح التمرين', '/workout')];
      break;
    }
  }

  return {
    greetingAr: say(`أهلاً يا ${name}!`, `أهلاً ${name}.`),
    headlineAr,
    bodyLinesAr,
    recoveryStatus,
    warmupFocusNoteAr: warmupNote(profile, say),
    deloadSuggested,
    ...(deloadSuggested && {
      deloadNoteAr: say(
        'نومك أو طاقتك واطيين بقالهم كام يوم. قلل مجموعاتك من 30 لـ 40% الأسبوع ده، أو خد يوم راحة. دي خطوة ذكية مش تراجع.',
        'نوم أو طاقة واطيين في يومين أو أكتر. Deload مقترح: قلل المجموعات من 30 لـ 40% الأسبوع ده، أو يوم راحة.',
      ),
    }),
    actions,
  };
}
