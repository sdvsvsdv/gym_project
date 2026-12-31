import { derivePrimaryMuscles } from '../primaryMuscles.ts';
import type {
  AddonFocus,
  Big3Family,
  Discipline,
  EquipmentTag,
  Exercise,
  MovementPattern,
  MuscleGroup,
  MuscleWeight,
  PainArea,
  TweakKnobDef,
} from '../types.ts';

/** Short form used to write the built-in library. `define` expands it to a full `Exercise`. */
interface Definition {
  en: string;
  ar: string;
  /** Other names people search for: Arabic, franco and English. */
  aka: string[];
  pattern: MovementPattern;
  big3?: Big3Family;
  variationOf?: string;
  sticking?: string[];
  isolation?: boolean;
  supported?: boolean;
  gear: EquipmentTag[];
  /** Muscles at factor 1, 0.5 and 0.25. */
  work: [direct: MuscleGroup[], synergist: MuscleGroup[], stabilizer?: MuscleGroup[]];
  cns: Exercise['cnsCost'];
  joints: Exercise['jointStress'];
  svg: string;
  angles?: string[];
  path?: 'vertical' | 'j_curve' | 'arc';
  /** Note `i` explains anchor `i` of the scene in `visual/scenes.ts`. */
  notes: string[];
  steps: string[];
  mistakes: string[];
  swaps: string[];
  supportedSwaps?: string[];
  knobs?: TweakKnobDef[];
  minor?: boolean;
  goodFor?: (Discipline | AddonFocus)[];
}

/** Keeps "الـ" on the same line as the English word after it. */
const glue = (text: string) => text.replaceAll('الـ ', 'الـ\u00a0');

export function define(id: string, d: Definition): Exercise {
  const weights = ([1, 0.5, 0.25] as const).flatMap((factor, i) =>
    (d.work[i] ?? []).map((muscle): MuscleWeight => ({ muscle, factor })),
  );
  const risky = (Object.entries(d.joints) as [PainArea, number][]).filter(([, load]) => load >= 2);
  return {
    id,
    nameEn: d.en,
    nameAr: d.ar,
    aliases: d.aka,
    movementPattern: d.pattern,
    ...(d.big3 && { big3Family: d.big3 }),
    ...(d.variationOf && { isVariationOf: d.variationOf }),
    ...(d.sticking && { stickingPointTargets: d.sticking }),
    isCompound: !d.isolation,
    isSupported: d.supported ?? false,
    equipment: d.gear,
    muscleWeights: weights,
    primaryMuscles: derivePrimaryMuscles(weights),
    cnsCost: d.cns,
    jointStress: d.joints,
    svgTemplateId: d.svg,
    svgMeta: {
      ...(d.angles && { angles: d.angles }),
      ...(d.path && { barPath: d.path }),
      setupNotesAr: d.notes.map(glue),
    },
    howToStepsAr: d.steps.map(glue),
    commonMistakesAr: d.mistakes.map(glue),
    directSwapIds: d.swaps,
    supportedSwapIds: d.supportedSwaps ?? [],
    tweakKnobs: d.knobs ?? [],
    warmupCueIds: [], // unused: warm-ups are matched to the session by movement pattern
    painRiskAreas: risky.map(([area]) => area),
    ...(d.minor && { isMinorAccessory: true }),
    ...(d.goodFor && { recommendedFor: d.goodFor }),
  };
}

const knob = (
  key: string,
  labelAr: string,
  labelEn: string,
  options: string[],
  defaultOption: string,
  effectNoteAr: string,
): TweakKnobDef => ({ key, labelAr, labelEn, options, defaultOption, effectNoteAr: glue(effectNoteAr) });

/** Technique knobs shared between lifts. Option labels live in `config/exerciseLabels.ts`. */
export const KNOBS = {
  squatStance: knob('stance_width', 'عرض الوقفة', 'Stance width', ['narrow', 'hip', 'shoulder', 'wide', 'very_wide'], 'shoulder',
    'الأوسع بيدخّل الضامة والـ Glutes أكتر ويقلل ميل الجذع، والأضيق بيزوّد شغل الركبة والـ Quads.'),
  toeFlare: knob('toe_flare', 'فتحة المشط', 'Toe flare', ['0deg', '15deg', '30deg', '45deg'], '30deg',
    'فتحة بسيطة بتدي للحوض مساحة ينزل. المهم الركبة تمشي في اتجاه المشط.'),
  barPosition: knob('bar_position', 'مكان البار', 'Bar position', ['high', 'low'], 'high',
    'High-bar بيخلي الجذع أرفع والشغل على الـ Quads، وLow-bar بيميّلك أكتر ويدخّل الحوض.'),
  squatGrip: knob('grip_width', 'عرض المسكة', 'Grip width', ['close', 'medium', 'wide'], 'medium',
    'المسكة الأضيق بتشد الضهر أكتر، والأوسع أريح لو الكتف أو الكوع بيضايقوك.'),
  heel: knob('heel_height', 'الكعب', 'Heel height', ['flat', 'raised'], 'flat',
    'رفع الكعب بيساعد لو الـ Ankle ناشف، وبيخلي الجذع أرفع.'),
  benchGrip: knob('grip_width', 'عرض المسكة', 'Grip width', ['close', 'medium', 'wide', 'max_legal'], 'medium',
    'الأوسع بيقصّر المشوار ويحمّل الصدر والكتف، والأضيق بيزوّد شغل الـ Triceps.'),
  arch: knob('arch', 'تقويسة الضهر', 'Arch', ['flat', 'moderate', 'high'], 'moderate',
    'تقويسة مريحة بتثبّت لوح الكتف وتقصّر المشوار. الحوض يفضل على البنش.'),
  touchPoint: knob('touch_point', 'مكان اللمس', 'Touch point', ['upper_chest', 'mid_chest', 'lower_chest'], 'mid_chest',
    'كل ما الكوع يقرب من الجسم، مكان اللمس بينزل لتحت.'),
  elbowTuck: knob('elbow_tuck', 'زاوية الكوع', 'Elbow tuck', ['tucked', '45deg', '60deg', 'flared'], '45deg',
    'الكوع المفتوح أوي بيضغط على الكتف، والمقفول أوي بينقل الشغل للـ Triceps.'),
  pullStance: knob('stance_width', 'عرض الوقفة', 'Stance width', ['narrow', 'hip', 'shoulder'], 'hip',
    'وقفة على قد الحوض بتسيب مكان للإيد وبتخلي الدفع من الأرض أقوى.'),
  sumoStance: knob('stance_width', 'عرض الوقفة', 'Stance width', ['shoulder', 'wide', 'very_wide'], 'wide',
    'الأوسع بيقصّر المشوار بس محتاج مرونة حوض. لو الركبة بتدخل لجوه، ضيّق.'),
  hipHeight: knob('hip_height', 'ارتفاع الحوض', 'Hip height', ['low', 'medium', 'high'], 'medium',
    'حوض واطي أوي بيبعد البار عنك، وعالي أوي بيحوّلها لشغل ضهر.'),
  deadGrip: knob('grip_type', 'نوع المسكة', 'Grip type', ['double_overhand', 'mixed', 'hook', 'straps'], 'double_overhand',
    'ابدأ بـ Double overhand لحد ما تفلت، وبعدها Hook أو Mixed. الـ Straps للأحجام مش للاختبار.'),
  rowGrip: knob('grip_orientation', 'اتجاه المسكة', 'Grip orientation', ['overhand', 'neutral', 'underhand'], 'overhand',
    'Underhand بيدخّل الـ Biceps والـ Lats، وOverhand بيزوّد أعلى الضهر.'),
  torsoAngle: knob('torso_angle', 'ميل الجذع', 'Torso angle', ['45deg', '60deg', 'parallel'], '60deg',
    'كل ما تقرب من موازاة الأرض، أعلى الضهر يشتغل أكتر والقطنية تتعب أكتر.'),
  pullGrip: knob('grip_width', 'عرض المسكة', 'Grip width', ['close', 'medium', 'wide'], 'medium',
    'المتوسطة بتدي أطول مشوار. الأوسع بيقصّر الحركة، والأضيق بيدخّل الـ Biceps.'),
  pressGrip: knob('grip_width', 'عرض المسكة', 'Grip width', ['close', 'medium', 'wide'], 'medium',
    'اختار العرض اللي يخلي الساعد عمودي وانت تحت.'),
  footPlacement: knob('foot_placement', 'مكان الرجل', 'Foot placement', ['low', 'middle', 'high'], 'middle',
    'رجل أعلى بتدخّل الـ Glutes والـ Hamstrings، وأوطى بتزوّد الـ Quads وضغط الركبة.'),
  strideLength: knob('stride_length', 'طول الخطوة', 'Stride length', ['short', 'medium', 'long'], 'medium',
    'خطوة أطول بتحمّل الـ Glutes، وأقصر بتحمّل الـ Quads.'),
  leverLength: knob('lever_length', 'طول الذراع', 'Lever length', ['short', 'medium', 'long'], 'short',
    'كل ما تفرد أكتر، الحمل على البطن يزيد. طوّل بالتدريج وضهرك ثابت.'),
} satisfies Record<string, TweakKnobDef>;
