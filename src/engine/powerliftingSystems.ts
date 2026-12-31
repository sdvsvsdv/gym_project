import type { ProgramDay, ProgramExerciseSlot, ProgramSystemId, TrainingProgram, WaveStep } from '../db/types.ts';

// The nine classic systems as data (TRAINING_RULES.md section 4). `powerliftingEngine.ts` turns them into programs.

export type LifterLevel = 'beginner' | 'intermediate' | 'advanced';
export type SlotDose = Omit<ProgramExerciseSlot, 'slotId' | 'exerciseId'>;

export interface SystemDay {
  name: string;
  splitType: ProgramDay['splitType'];
  slots: readonly (readonly [exerciseId: string, dose: SlotDose])[];
}

export interface PowerliftingSystem {
  id: ProgramSystemId;
  titleEn: string;
  titleAr: string;
  philosophyAr: string;
  level: LifterLevel;
  daysPerWeek: number;
  repsAr: string;
  intensityAr: string;
  frequencyAr: string;
  prosAr: readonly string[];
  tradeoffsAr: readonly string[];
  /** Agreed weeks: the suggestion, and the choices next to it. */
  commitmentWeeks: { suggested: number; choices: readonly number[] };
  usesTrainingMax: boolean;
  blockType: NonNullable<TrainingProgram['blockType']>;
  /** The order of the days is the system itself, so it is never rearranged. */
  keepsOrder?: boolean;
  progressionAr: string;
  days: readonly SystemDay[];
}

// --- Doses ---

/** Reads `82.5x3*5 70x5+`: percent, reps, how many times, and `+` for as many reps as possible. */
function steps(text: string): WaveStep[] {
  return text.split(' ').flatMap((part) => {
    const [, percent, reps, times = '1', plus] = /^([\d.]+)x(\d+)(?:\*(\d+))?(\+)?$/.exec(part)!;
    const step: WaveStep = { percent: Number(percent), reps: Number(reps), ...(plus && { isAmrap: true }) };
    return Array.from({ length: Number(times) }, () => ({ ...step }));
  });
}

const HEAVY_REST = 240;
const MEDIUM_REST = 180;

/** One text per week. */
function wave(weeks: readonly string[], options: Partial<SlotDose> = {}): SlotDose {
  const waves = weeks.map(steps);
  const first = waves[0]!;
  return {
    targetSets: first.length,
    repRange: String(first[0]!.reps),
    intensityType: 'percent_1rm',
    targetValue: Math.max(...first.map(({ percent }) => percent)),
    restSec: HEAVY_REST,
    waves,
    ...options,
  };
}

const rpe = (targetSets: number, repRange: string, targetValue: number, restSec = 90, notesAr?: string): SlotDose => ({
  targetSets,
  repRange,
  intensityType: 'rpe',
  targetValue,
  restSec,
  ...(notesAr && { notesAr }),
});

const topBackoff = (reps: string, effort: number, backoffSets: number, backoffRepRange: string, backoffDropPct: number, notesAr?: string): SlotDose => ({
  ...rpe(1, reps, effort, HEAVY_REST, notesAr),
  isTopSet: true,
  backoffSets,
  backoffRepRange,
  backoffDropPct,
});

const TM: Partial<SlotDose> = { percentBase: 'training_max' };
const FIVES = wave(['65x5 75x5 85x5+', '70x3 80x3 90x3+', '75x5 85x3 95x1+', '40x5 50x5 60x5'], {
  ...TM,
  notesAr: 'علامة + يعني أكبر عدد نضيف وفاضلك عدة أو اتنين. الأسبوع الرابع خفيف عن قصد.',
});
const ADD_LINEAR = 'زوّد 2.5 كجم كل جلسة طول ما كل العدات نضيفة.';

export const POWERLIFTING_SYSTEMS: readonly PowerliftingSystem[] = [
  {
    id: 'linear',
    titleEn: 'Linear Progression',
    titleAr: 'زيادة ثابتة كل جلسة',
    philosophyAr: 'نفس الرفعات 3 مرات في الأسبوع، وكل مرة وزن أعلى سنّة. جسمك لسه بيتعلم، فبيستحمل زيادة سريعة من غير حسابات.',
    level: 'beginner',
    daysPerWeek: 3,
    repsAr: '3×5',
    intensityAr: 'متوسطة وبتزيد كل جلسة',
    frequencyAr: 'Squat 3 مرات، Bench مرتين، Deadlift مرة',
    prosAr: ['أبسط نظام وأسرع تقدم في الأول', 'مش محتاج تعرف الـ 1RM'],
    tradeoffsAr: ['بيقف بعد كام شهر، وده طبيعي', 'لو اتعطلت مرتين ورا بعض انزل 10% وكمّل'],
    commitmentWeeks: { suggested: 12, choices: [8, 12, 16] },
    usesTrainingMax: false,
    blockType: 'strength',
    progressionAr: 'كل جلسة: +2.5 كجم في الـ Bench و +2.5 لـ 5 كجم في الـ Squat والـ Deadlift.',
    days: [
      {
        name: 'Full Body A',
        splitType: 'full_body',
        slots: [
          ['barbell_back_squat', rpe(3, '5', 7.5, MEDIUM_REST, ADD_LINEAR)],
          ['bench_press', rpe(3, '5', 7.5, MEDIUM_REST, ADD_LINEAR)],
          ['barbell_row', rpe(3, '6-8', 7.5, 120)],
          ['dead_bug', rpe(2, '8-12', 7, 60)],
        ],
      },
      {
        name: 'Full Body B',
        splitType: 'full_body',
        slots: [
          ['barbell_back_squat', rpe(2, '5', 6.5, MEDIUM_REST, 'خفيف: حوالي 80% من وزن اليوم اللي قبله.')],
          ['overhead_press', rpe(3, '5', 7.5, MEDIUM_REST, ADD_LINEAR)],
          ['conventional_deadlift', rpe(1, '5', 8, HEAVY_REST, 'مجموعة واحدة تقيلة كفاية. زوّد 2.5 لـ 5 كجم كل أسبوع.')],
          ['lat_pulldown', rpe(3, '8-10', 7.5)],
        ],
      },
      {
        name: 'Full Body C',
        splitType: 'full_body',
        slots: [
          ['barbell_back_squat', rpe(3, '5', 7.5, MEDIUM_REST, ADD_LINEAR)],
          ['bench_press', rpe(3, '5', 7.5, MEDIUM_REST, ADD_LINEAR)],
          ['seated_cable_row', rpe(3, '8-10', 7.5)],
          ['dumbbell_curl', rpe(2, '10-12', 8, 60)],
        ],
      },
    ],
  },
  {
    id: 'wendler_531',
    titleEn: '5/3/1 Wave',
    titleAr: 'موجات بأوزان أقل من الأقصى',
    philosophyAr: 'بتحسب على Training Max (‏90% من رقمك)، وتزوّد ببطء شهر ورا شهر. الفكرة إنك تكسب بالصبر، مش بالضغط كل أسبوع.',
    level: 'intermediate',
    daysPerWeek: 4,
    repsAr: '5 ثم 3 ثم 1+',
    intensityAr: '65–95% من الـ Training Max',
    frequencyAr: 'كل رفعة مرة في الأسبوع',
    prosAr: ['ينفع مع شغل ومذاكرة', 'أسبوع خفيف جاهز كل رابع أسبوع'],
    tradeoffsAr: ['التقدم بطيء عن قصد', 'التكرار قليل لو الـ Bench عندك محتاج شغل أكتر'],
    commitmentWeeks: { suggested: 16, choices: [8, 12, 16, 20] },
    usesTrainingMax: true,
    blockType: 'strength',
    progressionAr: 'كل 4 أسابيع: زوّد الـ 1RM في ملفك 2.5 كجم للـ Bench و 5 كجم للـ Squat والـ Deadlift.',
    days: [
      {
        name: 'Squat Day',
        splitType: 'lower',
        slots: [
          ['barbell_back_squat', FIVES],
          ['leg_press', rpe(3, '10', 7.5, 120)],
          ['lying_leg_curl', rpe(3, '10-12', 8)],
          ['hanging_leg_raise', rpe(3, '8-15', 7.5, 60)],
        ],
      },
      {
        name: 'Bench Day',
        splitType: 'upper',
        slots: [
          ['bench_press', FIVES],
          ['dumbbell_bench_press', rpe(3, '10', 7.5, 120)],
          ['chest_supported_row_machine', rpe(4, '8-12', 8)],
          ['triceps_pushdown', rpe(3, '10-15', 8, 60)],
        ],
      },
      {
        name: 'Deadlift Day',
        splitType: 'lower',
        slots: [
          ['conventional_deadlift', FIVES],
          ['hip_thrust', rpe(3, '8-10', 7.5, 120)],
          ['leg_extension', rpe(3, '10-15', 8, 60)],
          ['pallof_press', rpe(3, '10-12', 7, 60)],
        ],
      },
      {
        name: 'Press Day',
        splitType: 'upper',
        slots: [
          ['overhead_press', FIVES],
          ['lat_pulldown', rpe(4, '8-12', 8)],
          ['lateral_raise', rpe(3, '12-15', 8, 60)],
          ['face_pull', rpe(3, '12-20', 8, 60)],
        ],
      },
    ],
  },
  {
    id: 'gzcl',
    titleEn: 'GZCL',
    titleAr: 'مستويات T1 / T2 / T3',
    philosophyAr: 'T1 رفعة تقيلة بعدات قليلة، T2 رفعة تانية بحجم متوسط، T3 عزل بعدات كتير. كل مستوى له شغلانة، فمفيش تمرينة ضايعة.',
    level: 'intermediate',
    daysPerWeek: 4,
    repsAr: 'T1: 3 · T2: 8–10 · T3: 15',
    intensityAr: 'T1: 85–90% · T2: 65–70%',
    frequencyAr: 'كل رفعة مرتين: تقيل مرة ومتوسط مرة',
    prosAr: ['ترتيب واضح لكل يوم', 'قوة وحجم مع بعض'],
    tradeoffsAr: ['الأيام أطول شوية', 'محتاج تلتزم إن T3 يفضل خفيف'],
    commitmentWeeks: { suggested: 12, choices: [8, 12, 16] },
    usesTrainingMax: false,
    blockType: 'strength',
    progressionAr: 'الموجة 4 أسابيع. لو خلصت T1 كله نضيف، زوّد الـ 1RM في ملفك 2.5 كجم وابدأ موجة جديدة.',
    days: [
      {
        name: 'T1 Squat',
        splitType: 'full_body',
        slots: [
          ['barbell_back_squat', wave(['82.5x3*5', '85x3*4', '87.5x2*5', '70x3*3'], { notesAr: 'T1' })],
          ['bench_press', wave(['65x10*3', '67.5x8*3', '70x8*3', '60x8*2'], { restSec: 150, notesAr: 'T2' })],
          ['lat_pulldown', rpe(3, '15', 8, 60, 'T3')],
          ['leg_extension', rpe(3, '15', 8, 60, 'T3')],
        ],
      },
      {
        name: 'T1 Press',
        splitType: 'upper',
        slots: [
          ['overhead_press', rpe(4, '4-5', 8, MEDIUM_REST, 'T1')],
          ['close_grip_bench_press', rpe(3, '8-10', 7.5, 150, 'T2')],
          ['chest_supported_row_machine', rpe(3, '12-15', 8, 60, 'T3')],
          ['lateral_raise', rpe(3, '15', 8, 60, 'T3')],
        ],
      },
      {
        name: 'T1 Deadlift',
        splitType: 'lower',
        slots: [
          ['conventional_deadlift', wave(['82.5x3*4', '85x3*3', '87.5x2*4', '70x3*2'], { notesAr: 'T1' })],
          ['leg_press', rpe(3, '10', 7.5, 120, 'T2')],
          ['lying_leg_curl', rpe(3, '15', 8, 60, 'T3')],
          ['hanging_leg_raise', rpe(3, '10-15', 8, 60, 'T3')],
        ],
      },
      {
        name: 'T1 Bench',
        splitType: 'upper',
        slots: [
          ['bench_press', wave(['82.5x3*5', '85x3*4', '87.5x2*5', '70x3*3'], { notesAr: 'T1' })],
          ['seated_db_shoulder_press', rpe(3, '8-10', 7.5, 120, 'T2')],
          ['seated_cable_row', rpe(3, '12-15', 8, 60, 'T3')],
          ['triceps_pushdown', rpe(3, '15', 8, 60, 'T3')],
        ],
      },
    ],
  },
  {
    id: 'texas_method',
    titleEn: 'Texas Method',
    titleAr: 'يوم حجم / استشفاء / شدة',
    philosophyAr: 'أول الأسبوع تتعب نفسك بالحجم، نصه ترتاح وانت بتتحرك، وآخره ترفع أتقل مجموعة. الأسبوع كله موجة واحدة.',
    level: 'intermediate',
    daysPerWeek: 3,
    repsAr: '5×5 ثم 1×5',
    intensityAr: '75–80% حجم، وحوالي 85% شدة',
    frequencyAr: 'Squat 3 مرات، Bench مرتين، Deadlift مرة',
    prosAr: ['خطوة طبيعية بعد الـ Linear', 'بتشوف رقم جديد كل أسبوع تقريباً'],
    tradeoffsAr: ['يوم الحجم طويل ومتعب', 'محتاج نوم وأكل مظبوطين'],
    commitmentWeeks: { suggested: 12, choices: [8, 12, 16] },
    usesTrainingMax: false,
    blockType: 'strength',
    keepsOrder: true,
    progressionAr: '3 أسابيع بتزيد والرابع خفيف. بعدها زوّد الـ 1RM في ملفك 2.5 لـ 5 كجم.',
    days: [
      {
        name: 'Volume Day',
        splitType: 'full_body',
        slots: [
          ['barbell_back_squat', wave(['75x5*5', '77.5x5*5', '80x5*4', '67.5x5*3'])],
          ['bench_press', wave(['75x5*5', '77.5x5*5', '80x5*4', '67.5x5*3'], { restSec: MEDIUM_REST })],
          ['chest_supported_row_machine', rpe(3, '8-10', 7.5)],
        ],
      },
      {
        name: 'Recovery Day',
        splitType: 'full_body',
        slots: [
          ['front_squat', rpe(2, '5', 6, MEDIUM_REST, 'خفيف عن قصد. لو طلعت تعبان، يبقى تقيل.')],
          ['overhead_press', rpe(3, '5', 7, MEDIUM_REST)],
          ['lat_pulldown', rpe(3, '8-10', 7)],
          ['hanging_leg_raise', rpe(2, '8-15', 7, 60)],
        ],
      },
      {
        name: 'Intensity Day',
        splitType: 'full_body',
        slots: [
          ['barbell_back_squat', wave(['80x5', '82.5x5', '85x5', '70x5'])],
          ['bench_press', wave(['80x5', '82.5x5', '85x5', '70x5'])],
          ['conventional_deadlift', wave(['80x5', '82.5x5', '85x5', '70x5'])],
          ['face_pull', rpe(3, '12-20', 8, 60)],
        ],
      },
    ],
  },
  {
    id: 'dup',
    titleEn: 'DUP',
    titleAr: 'تنويع يومي للعدات والشدة',
    philosophyAr: 'كل يوم له طعم: حجم، قوة، سرعة. بتكرر الرفعة كتير من غير ما تكرر نفس الضغط، فبتتعلمها أسرع ومش بتزهق.',
    level: 'intermediate',
    daysPerWeek: 3,
    repsAr: '8 / 4 / 2–3',
    intensityAr: '67–85% حسب اليوم',
    frequencyAr: 'Squat مرتين، Bench 3 مرات، Deadlift مرة',
    prosAr: ['تكرار عالي للتكنيك', 'مناسب لـ 3 أيام مليانين'],
    tradeoffsAr: ['محتاج تعرف الـ 1RM بشكل معقول', 'يوم السرعة لازم يفضل سريع مش تقيل'],
    commitmentWeeks: { suggested: 12, choices: [8, 12, 16] },
    usesTrainingMax: false,
    blockType: 'strength',
    progressionAr: 'النسبة بتزيد 3 أسابيع والرابع خفيف. راجع الـ e1RM كل 4 أسابيع وعدّل الـ 1RM.',
    days: [
      {
        name: 'Size Day',
        splitType: 'full_body',
        slots: [
          ['barbell_back_squat', wave(['67.5x8*4', '70x8*4', '72.5x7*4', '60x8*2'], { restSec: MEDIUM_REST })],
          ['bench_press', wave(['67.5x8*4', '70x8*4', '72.5x7*4', '60x8*2'], { restSec: MEDIUM_REST })],
          ['chest_supported_row_machine', rpe(3, '8-12', 8)],
          ['lateral_raise', rpe(2, '12-15', 8, 60)],
        ],
      },
      {
        name: 'Deadlift + Speed Bench',
        splitType: 'full_body',
        slots: [
          ['conventional_deadlift', wave(['77.5x4*4', '80x4*4', '82.5x3*4', '67.5x4*2'])],
          ['bench_press', wave(['65x3*6', '67.5x3*6', '70x3*6', '60x3*4'], { restSec: 90, notesAr: 'أسرع طلعة نضيفة. لو البار بطّأ، نزّل الوزن.' })],
          ['lat_pulldown', rpe(3, '8-12', 8)],
          ['hanging_leg_raise', rpe(3, '8-15', 7.5, 60)],
        ],
      },
      {
        name: 'Strength Day',
        splitType: 'full_body',
        slots: [
          ['barbell_back_squat', wave(['80x4*4', '82.5x3*5', '85x3*4', '70x3*3'])],
          ['bench_press', wave(['80x4*4', '82.5x3*5', '85x3*4', '70x3*3'])],
          ['lying_leg_curl', rpe(3, '10-12', 8)],
          ['triceps_pushdown', rpe(2, '10-15', 8, 60)],
        ],
      },
    ],
  },
  {
    id: 'conjugate',
    titleEn: 'Conjugate / Westside',
    titleAr: 'أقصى مجهود + سرعة + بدائل',
    philosophyAr: 'يوم أقصى مجهود على رفعة بديلة، ويوم سرعة بوزن خفيف. البدائل بتتغير باستمرار عشان تضرب نقط ضعفك من غير ما تتحرق.',
    level: 'advanced',
    daysPerWeek: 4,
    repsAr: '1–3 تقيل، و8×2 سرعة',
    intensityAr: 'RPE 9 على بديل، و50–70% سرعة',
    frequencyAr: 'رجل مرتين، وزق مرتين',
    prosAr: ['بيشتغل على نقطة الوقوف مباشرة', 'تنويع كبير'],
    tradeoffsAr: ['محتاج خبرة ومعدات', 'صعب تقارن أرقامك لما البديل يتغير'],
    commitmentWeeks: { suggested: 16, choices: [12, 16, 20] },
    usesTrainingMax: false,
    blockType: 'strength',
    progressionAr: 'غيّر رفعة أقصى المجهود كل 2–3 أسابيع من «بدّل»، وسيب السرعة تزيد على موجة 3 أسابيع.',
    days: [
      {
        name: 'Max Effort Lower',
        splitType: 'lower',
        slots: [
          ['pin_squat', topBackoff('2-3', 9, 2, '4-5', 12, 'أقصى مجهود النهارده بشكل نضيف. غيّر البديل كل 2–3 أسابيع.')],
          ['romanian_deadlift', rpe(3, '6-8', 7.5, 150)],
          ['lying_leg_curl', rpe(3, '10-12', 8)],
          ['hanging_leg_raise', rpe(3, '8-15', 8, 60)],
        ],
      },
      {
        name: 'Max Effort Upper',
        splitType: 'upper',
        slots: [
          ['floor_press', topBackoff('2-3', 9, 2, '4-5', 10, 'أقصى مجهود النهارده بشكل نضيف. غيّر البديل كل 2–3 أسابيع.')],
          ['dumbbell_bench_press', rpe(3, '8-10', 8, 120)],
          ['chest_supported_row_machine', rpe(4, '8-12', 8)],
          ['triceps_pushdown', rpe(4, '10-15', 8, 60)],
        ],
      },
      {
        name: 'Dynamic Lower',
        splitType: 'lower',
        slots: [
          ['barbell_back_squat', wave(['55x2*8', '60x2*8', '65x2*6'], { restSec: 75, notesAr: 'سرعة: انفجر من تحت وارتاح دقيقة وربع.' })],
          ['conventional_deadlift', wave(['60x1*6', '65x1*6', '70x1*5'], { restSec: 60, notesAr: 'عدة واحدة سريعة ونضيفة.' })],
          ['hip_thrust', rpe(3, '8-10', 7.5, 120)],
          ['pallof_press', rpe(3, '10-12', 7, 60)],
        ],
      },
      {
        name: 'Dynamic Upper',
        splitType: 'upper',
        slots: [
          ['bench_press', wave(['50x3*8', '55x3*8', '60x3*8'], { restSec: 60, notesAr: 'سرعة: كل العدات بنفس السرعة.' })],
          ['seated_db_shoulder_press', rpe(3, '8-10', 8, 120)],
          ['lat_pulldown', rpe(4, '8-12', 8)],
          ['face_pull', rpe(3, '15-20', 8, 60)],
        ],
      },
    ],
  },
  {
    id: 'sheiko_volume',
    titleEn: 'High-Volume / Sheiko-style',
    titleAr: 'حجم عالي بشدة متوسطة',
    philosophyAr: 'مجموعات كتير على 70–80%، ونادراً ما تقرب من الفشل. كل عدة تدريب على الشكل المثالي، والقوة بتيجي من الإتقان.',
    level: 'advanced',
    daysPerWeek: 3,
    repsAr: '3–5 عدات في مجموعات كتير',
    intensityAr: '70–80%',
    frequencyAr: 'Squat مرتين، Bench 3 مرات، Deadlift مرة',
    prosAr: ['تكنيك ثابت تحت التعب', 'قليل الضغط النفسي: مفيش فشل'],
    tradeoffsAr: ['الجلسات طويلة', 'لازم 1RM حقيقي، مش رقم أحلام'],
    commitmentWeeks: { suggested: 12, choices: [8, 12, 16] },
    usesTrainingMax: false,
    blockType: 'accumulation',
    progressionAr: '3 أسابيع حجم والرابع خفيف. اختبر أو عدّل الـ 1RM كل 8–12 أسبوع بس.',
    days: [
      {
        name: 'Squat + Bench',
        splitType: 'full_body',
        slots: [
          ['barbell_back_squat', wave(['70x4*2 75x3*4', '70x4*2 77.5x3*4', '70x4*2 80x3*4', '65x3*4'], { restSec: MEDIUM_REST })],
          ['bench_press', wave(['70x4*2 75x3*4', '70x4*2 77.5x3*4', '70x4*2 80x3*4', '65x3*4'], { restSec: MEDIUM_REST })],
          ['dead_bug', rpe(3, '8-12', 7, 60)],
        ],
      },
      {
        name: 'Deadlift + Bench',
        splitType: 'full_body',
        slots: [
          ['conventional_deadlift', wave(['70x3*2 75x3*3', '70x3*2 77.5x3*3', '70x3*2 80x2*4', '65x3*3'], { restSec: MEDIUM_REST })],
          ['bench_press', wave(['70x5*4', '70x5*5', '72.5x4*5', '65x4*3'], { restSec: 150 })],
          ['chest_supported_row_machine', rpe(3, '8-10', 7)],
        ],
      },
      {
        name: 'Technique Day',
        splitType: 'full_body',
        slots: [
          ['barbell_back_squat', wave(['70x3*5', '72.5x3*5', '75x3*5', '65x3*3'], { restSec: 150 })],
          ['bench_press', wave(['70x3*2 77.5x3*4', '70x3*2 80x3*4', '70x3*2 80x2*5', '65x3*3'], { restSec: MEDIUM_REST })],
          ['lat_pulldown', rpe(3, '8-12', 7)],
          ['triceps_pushdown', rpe(2, '10-15', 7, 60)],
        ],
      },
    ],
  },
  {
    id: 'rts_rpe',
    titleEn: 'RTS / RPE Autoregulated',
    titleAr: 'مجموعة قمة + Back-offs حسب يومك',
    philosophyAr: 'مفيش نسبة مكتوبة على حجر. بتطلع لمجموعة قمة على RPE محدد، وبعدها تنزل 8–12% وتشتغل. اليوم الحلو بيكسب، والوحش مش بيكسرك.',
    level: 'advanced',
    daysPerWeek: 4,
    repsAr: '1×3 ثم 3×5',
    intensityAr: 'RPE 8 ثم ‎-10%',
    frequencyAr: 'Bench 3 مرات بأشكاله، Squat و Deadlift مرة',
    prosAr: ['بيمشي مع نومك وتعبك', 'مش محتاج 1RM محدّث'],
    tradeoffsAr: ['لازم تكون صادق في تقييم الـ RPE', 'سهل تجامل نفسك لو لسه مبتدئ'],
    commitmentWeeks: { suggested: 12, choices: [8, 12, 16] },
    usesTrainingMax: false,
    blockType: 'strength',
    progressionAr: 'نفس الـ RPE كل أسبوع. لما الوزن يزيد على نفس المجهود، يبقى انت قويت.',
    days: [
      {
        name: 'Squat Top Set',
        splitType: 'lower',
        slots: [
          ['barbell_back_squat', topBackoff('3', 8, 3, '4-5', 10, 'الـ Back-offs بتتحسب من وزن القمة اللي رفعته النهارده.')],
          ['romanian_deadlift', rpe(2, '8', 7, 120)],
          ['lying_leg_curl', rpe(3, '10-12', 8)],
          ['hanging_leg_raise', rpe(2, '8-15', 7.5, 60)],
        ],
      },
      {
        name: 'Bench Top Set',
        splitType: 'upper',
        slots: [
          ['bench_press', topBackoff('3', 8, 3, '4-5', 10, 'الـ Back-offs بتتحسب من وزن القمة اللي رفعته النهارده.')],
          ['chest_supported_row_machine', rpe(4, '8-10', 8)],
          ['lateral_raise', rpe(3, '12-15', 8, 60)],
          ['triceps_pushdown', rpe(3, '10-15', 8, 60)],
        ],
      },
      {
        name: 'Deadlift Top Set',
        splitType: 'lower',
        slots: [
          ['conventional_deadlift', topBackoff('3', 8, 2, '4-5', 12, 'مجموعتين بعد القمة كفاية: الـ Deadlift بياخد وقت في الاستشفاء.')],
          ['leg_press', rpe(3, '8-10', 7.5, 120)],
          ['pallof_press', rpe(3, '10-12', 7, 60)],
        ],
      },
      {
        name: 'Bench Variations',
        splitType: 'upper',
        slots: [
          ['pause_bench_press', topBackoff('4', 7.5, 2, '5-6', 8)],
          ['close_grip_bench_press', rpe(2, '6-8', 7.5, 150)],
          ['lat_pulldown', rpe(3, '8-12', 8)],
          ['face_pull', rpe(3, '15-20', 8, 60)],
        ],
      },
    ],
  },
  {
    id: 'peaking',
    titleEn: 'Peaking / Meet Prep',
    titleAr: 'تجهيز لاختبار أو بطولة',
    philosophyAr: 'القوة اتبنت خلاص، وده وقت تطلعها. الحجم بينزل، الوزن بيطلع، وآخر أسبوع راحة نشطة. مش نظام تعيش عليه.',
    level: 'advanced',
    daysPerWeek: 3,
    repsAr: '3 ثم 2 ثم 1',
    intensityAr: '82–93%، وبعدها تخفيف',
    frequencyAr: 'كل رفعة تقيل مرة، و Bench مرتين',
    prosAr: ['بيطلع أحسن رقم في يوم محدد', 'مدته قصيرة وواضحة'],
    tradeoffsAr: ['مش بيبني حجم ولا قوة جديدة', 'لازم قبله بلوك قوة، وبعده أسبوع خفيف'],
    commitmentWeeks: { suggested: 6, choices: [4, 6, 8] },
    usesTrainingMax: false,
    blockType: 'peaking',
    keepsOrder: true,
    progressionAr: 'الأسبوع الأخير تخفيف. الاختبار بعده بـ 2–3 أيام راحة، ومع Spotter.',
    days: [
      {
        name: 'Heavy Squat',
        splitType: 'full_body',
        slots: [
          ['barbell_back_squat', wave(['82.5x3 75x3*3', '85x3 77.5x3*3', '87.5x2 80x2*3', '90x2 80x2*2', '92.5x1 77.5x2*2', '60x3 70x2 80x1'], { restSec: 270 })],
          ['pause_bench_press', rpe(3, '3', 7, MEDIUM_REST, 'خفيف وتكنيك: وقفة واضحة على الصدر.')],
          ['lying_leg_curl', rpe(2, '10-12', 7)],
        ],
      },
      {
        name: 'Heavy Bench',
        splitType: 'upper',
        slots: [
          ['bench_press', wave(['82.5x3 75x3*4', '85x3 77.5x3*3', '87.5x2 80x2*3', '90x2 80x2*3', '92.5x1 77.5x2*2', '60x3 70x2 80x1'], { restSec: 270 })],
          ['chest_supported_row_machine', rpe(3, '8-10', 7)],
          ['face_pull', rpe(2, '15-20', 7, 60)],
        ],
      },
      {
        name: 'Heavy Deadlift',
        splitType: 'lower',
        slots: [
          ['conventional_deadlift', wave(['82.5x3 75x3*2', '85x3 77.5x3*2', '87.5x2 80x2*2', '90x1 80x2*2', '92.5x1 75x2', '60x3 70x1'], { restSec: 300 })],
          ['lat_pulldown', rpe(3, '8-10', 7)],
          ['dead_bug', rpe(2, '8-12', 7, 60)],
        ],
      },
    ],
  },
];
