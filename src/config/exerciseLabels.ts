import type { Exercise, LoggedExercise, MovementPattern, MuscleGroup, PainArea } from '../db/types.ts';

export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  quads: 'الأمامية (Quads)',
  hamstrings: 'الخلفية (Hamstrings)',
  glutes: 'المؤخرة (Glutes)',
  calves: 'السمانة',
  soleus: 'Soleus',
  adductors: 'الضامة',
  abductors: 'المبعدة (Abductors)',
  tibialis: 'Tibialis',
  chest: 'الصدر',
  lats: 'Lats',
  upper_back: 'أعلى الضهر',
  lower_back: 'القطنية',
  traps: 'Traps',
  neck: 'الرقبة',
  front_delt: 'كتف أمامي',
  side_delt: 'كتف جانبي',
  rear_delt: 'كتف خلفي',
  rotator_cuff: 'Rotator Cuff',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'السواعد',
  grip: 'المسكة',
  abs: 'البطن',
  obliques: 'الجوانب (Obliques)',
  deep_core: 'Core عميق',
  cardio_system: 'النَفَس والقلب',
};

/** Order used when picking muscles by hand. */
export const MUSCLE_SECTIONS: readonly { label: string; muscles: readonly MuscleGroup[] }[] = [
  { label: 'الرجل', muscles: ['quads', 'hamstrings', 'glutes', 'adductors', 'abductors', 'calves', 'soleus', 'tibialis'] },
  { label: 'الصدر والضهر', muscles: ['chest', 'lats', 'upper_back', 'traps', 'lower_back', 'neck'] },
  { label: 'الكتف والدراع', muscles: ['front_delt', 'side_delt', 'rear_delt', 'rotator_cuff', 'biceps', 'triceps', 'forearms', 'grip'] },
  { label: 'الـ\u00a0Core واللياقة', muscles: ['abs', 'obliques', 'deep_core', 'cardio_system'] },
];

export const PATTERN_LABELS: Record<MovementPattern, string> = {
  squat: 'Squat',
  hinge: 'Hinge (شد من الحوض)',
  lunge: 'Lunge',
  horizontal_push: 'زق لقدام',
  vertical_push: 'زق لفوق',
  horizontal_pull: 'سحب أفقي',
  vertical_pull: 'سحب من فوق',
  core_anti_extension: 'Core ثبات وثني',
  core_rotation: 'Core جوانب ودوران',
  carry: 'شيل ومشي',
  isolation: 'عزل',
  prehab: 'وقاية',
  conditioning: 'لياقة',
  mobility: 'مرونة',
};

export const PATTERNS = Object.keys(PATTERN_LABELS) as MovementPattern[];

export const PAIN_AREA_LABELS: Record<PainArea, string> = {
  shoulder: 'الكتف',
  traps_neck: 'الرقبة',
  elbow: 'الكوع',
  wrist: 'الرسغ',
  lower_back: 'القطنية',
  hip: 'الحوض',
  knee: 'الركبة',
  ankle: 'الكاحل',
};

export const SWAP_REASON_LABELS: Record<NonNullable<LoggedExercise['swapReason']>, string> = {
  busy: 'الجهاز زحمة',
  fatigue: 'إرهاق أو شد',
  pain: 'وجع خفيف',
  preference: 'تفضيل',
};

export const CNS_LABELS: Record<Exercise['cnsCost'], string> = {
  1: 'خفيف جداً',
  2: 'خفيف',
  3: 'متوسط',
  4: 'عالي',
  5: 'عالي جداً',
};

const KNOB_OPTION_LABELS: Record<string, string> = {
  narrow: 'ضيقة',
  hip: 'قد الحوض',
  shoulder: 'قد الكتف',
  wide: 'واسعة',
  very_wide: 'واسعة جداً',
  max_legal: 'أقصى عرض مسموح',
  close: 'ضيقة',
  medium: 'متوسط',
  flat: 'مستوي',
  raised: 'مرفوع',
  moderate: 'متوسطة',
  high: 'عالي',
  low: 'واطي',
  middle: 'في النص',
  upper_chest: 'أعلى الصدر',
  mid_chest: 'نص الصدر',
  lower_chest: 'أسفل الصدر',
  tucked: 'لازق في الجسم',
  flared: 'مفتوح',
  double_overhand: 'Double overhand',
  mixed: 'Mixed',
  hook: 'Hook',
  straps: 'Straps',
  overhand: 'Overhand',
  neutral: 'Neutral',
  underhand: 'Underhand',
  parallel: 'موازي للأرض',
  short: 'قصير',
  long: 'طويل',
};

/** Stored option keys are stable English; angles such as `45deg` read as `45°`. */
export function knobOptionLabel(option: string): string {
  return KNOB_OPTION_LABELS[option] ?? option.replace(/deg$/, '°');
}
