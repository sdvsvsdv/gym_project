import type { Exercise, MovementPattern } from '../db/types.ts';

// What can be tested on each lift, in the order the guided queue walks through it.
// Keys and values are stored in experiments and workout logs: never rename one, only relabel it.

export interface TweakOption {
  value: string;
  labelAr: string;
}

export interface TweakKnob {
  key: string;
  labelAr: string;
  options: readonly TweakOption[];
  /** Where to start. One of `options`. */
  baseline: string;
  /** What this changes in the lift, in one line. */
  effectAr: string;
}

/** Keeps "الـ" on the same line as the English word after it. */
const glue = (text: string) => text.replaceAll('الـ ', 'الـ\u00a0');

const knob = (
  key: string,
  labelAr: string,
  options: Record<string, string>,
  baseline: string,
  effectAr: string,
): TweakKnob => ({
  key,
  labelAr: glue(labelAr),
  options: Object.entries(options).map(([value, label]) => ({ value, labelAr: glue(label) })),
  baseline,
  effectAr: glue(effectAr),
});

const KNOBS = {
  // --- Squat ---
  squatStance: knob('stance_width', 'وسع الرجل',
    { narrow: 'ضيق', shoulder: 'بعرض الكتف', slightly_wide: 'أوسع شوية', wide: 'واسع', very_wide: 'واسع أوي' }, 'shoulder',
    'الأوسع بيدخّل الضامة والـ Glutes أكتر، والأضيق بيزوّد شغل الـ Quads.'),
  toeFlare: knob('toe_flare', 'زاوية المشط',
    { '0deg': 'مستقيم', '15deg': '15° بره', '30deg': '30° بره', '45deg': '45° بره' }, '30deg',
    'فتحة بسيطة بتدي للحوض مساحة ينزل. المهم الركبة تمشي في اتجاه المشط.'),
  barPosition: knob('bar_position', 'مكان البار',
    { high: 'High-bar على الترابيس', middle: 'في النص بينهم', low: 'Low-bar أوطى على الكتف' }, 'high',
    'العالي بيخلي الجذع أرفع، والواطي بيميّلك أكتر ويدخّل الحوض.'),
  squatGrip: knob('grip_width', 'مسكة البار',
    { close: 'ضيقة', medium: 'متوسطة', wide: 'واسعة' }, 'medium',
    'الأضيق بيشد الضهر أكتر، والأوسع أريح للكتف والكوع.'),
  heel: knob('heel_height', 'الكعب / الشوز',
    { flat: 'نعل مسطح', raised: 'شوز رفع بكعب', wedge: 'خشبة رفيعة تحت الكعب' }, 'flat',
    'رفع الكعب بيساعد لو الـ Ankle ناشف. جرّب الخشبة بوزن خفيف الأول.'),
  frontRack: knob('grip_type', 'مسكة الـ Front rack',
    { clean: 'Clean grip', crossed: 'إيد على إيد', straps: 'بالـ Straps' }, 'clean',
    'اختار اللي يخلي الكوع عالي من غير ما الرسغ يوجعك.'),
  pinHeight: knob('pin_height', 'ارتفاع الـ Pins',
    { below_parallel: 'تحت الموازي', parallel: 'عند الموازي', above_parallel: 'فوق الموازي' }, 'parallel',
    'حطها عند النقطة اللي بتقف عندها في السكوات العادي.'),

  // --- Bench ---
  benchGrip: knob('grip_width', 'وسع المسكة',
    { close: 'ضيقة', shoulder: 'بعرض الكتف', medium: 'أوسع شوية', wide: 'واسعة', max_legal: 'أقصى عرض مسموح' }, 'medium',
    'الأوسع بيقصّر المشوار ويحمّل الصدر والكتف، والأضيق بيزوّد شغل الـ Triceps.'),
  closeGrip: knob('grip_width', 'وسع المسكة',
    { close: 'أضيق من الكتف شوية', shoulder: 'بعرض الكتف', medium: 'أوسع من الكتف بصباع' }, 'shoulder',
    'أضيق من اللازم بيتعب الرسغ من غير ما يفيد الـ Triceps زيادة.'),
  touchPoint: knob('touch_point', 'نقطة اللمس على الصدر',
    { upper_chest: 'أعلى الصدر', mid_chest: 'نص الصدر', lower_chest: 'أسفل الصدر' }, 'mid_chest',
    'كل ما الكوع يقرب من الجسم، نقطة اللمس بتنزل لتحت.'),
  arch: knob('arch', 'الـ Arch ووضعية الرجلين',
    {
      flat: 'تقويسة خفيفة والرجل قدام',
      moderate: 'تقويسة متوسطة والرجل تحت الركبة',
      feet_back: 'تقويسة متوسطة والرجل راجعة لورا',
      high: 'تقويسة عالية والرجل راجعة لورا',
    }, 'moderate',
    'التقويسة بتثبّت لوح الكتف وتقصّر المشوار. الحوض يفضل على البنش.'),
  dumbbellArch: knob('arch', 'تقويسة الضهر',
    { flat: 'خفيفة', moderate: 'متوسطة', high: 'عالية' }, 'moderate',
    'تقويسة مريحة بتثبّت لوح الكتف. الحوض يفضل على البنش.'),
  elbowTuck: knob('elbow_tuck', 'زاوية الكوع',
    { tucked: 'قريب من الجسم', '45deg': '45°', '60deg': '60°', flared: 'مفتوح' }, '45deg',
    'المفتوح أوي بيضغط على الكتف، والمقفول أوي بينقل الشغل للـ Triceps.'),
  benchAngle: knob('bench_angle', 'ميل البنش',
    { '15deg': '15°', '30deg': '30°', '45deg': '45°' }, '30deg',
    'كل ما الميل يزيد، الكتف الأمامي ياخد شغل أكتر من الصدر.'),

  // --- Deadlift ---
  pullStance: knob('stance_width', 'وسع الوقفة',
    { narrow: 'ضيقة', hip: 'بعرض الحوض', shoulder: 'بعرض الكتف' }, 'hip',
    'وقفة على قد الحوض بتسيب مكان للإيد وبتقوّي الدفع من الأرض.'),
  sumoStance: knob('stance_width', 'وسع الوقفة',
    { shoulder: 'أوسع من الكتف شوية', wide: 'واسعة', very_wide: 'قريبة من الطارات' }, 'wide',
    'الأوسع بيقصّر المشوار بس محتاج مرونة حوض. لو الركبة بتدخل لجوه، ضيّق.'),
  deadGrip: knob('grip_type', 'نوع / وسع المسكة',
    { double_overhand: 'Double overhand', mixed: 'Mixed', hook: 'Hook', wide: 'أوسع من الرجل بشوية', straps: 'بالـ Straps' }, 'double_overhand',
    'ابدأ بـ Double overhand لحد ما تفلت. الـ Straps للأحجام مش لاختبار قوتك.'),
  hipHeight: knob('hip_height', 'ارتفاع الحوض في البداية',
    { low: 'واطي', medium: 'متوسط', high: 'عالي' }, 'medium',
    'واطي أوي بيبعد البار عنك، وعالي أوي بيحوّلها لشغل ضهر.'),
  barDistance: knob('bar_distance', 'قرب البار من القصبة',
    { touching: 'لازق في القصبة', midfoot: 'فوق نص القدم (2-3 سم)', forward: 'أبعد شوية (4-5 سم)' }, 'midfoot',
    'كل ما البار يبعد عنك، الضهر يشيل أكتر.'),
  kneeBend: knob('knee_bend', 'ثني الركبة',
    { straight: 'شبه مفرودة', soft: 'ثنية بسيطة', bent: 'ثنية أوضح' }, 'soft',
    'الأقل ثني بيزوّد شد الـ Hamstrings، والأكتر بيدخّل الـ Glutes.'),
  hingeDepth: knob('bottom_position', 'بتنزل لفين؟',
    { knee: 'تحت الركبة على طول', mid_shin: 'نص القصبة', stretch_limit: 'لحد آخر شد مريح' }, 'mid_shin',
    'وقّف قبل ما أسفل الضهر يلف، حتى لو لسه فيه مشوار.'),
  trapHandles: knob('handle_height', 'مقابض البار',
    { high: 'المقابض العالية', low: 'المقابض الواطية' }, 'high',
    'العالية بتقصّر المشوار وأريح للضهر، والواطية أقرب للديدليفت العادي.'),

  // --- Rows and pulls ---
  rowGrip: knob('grip_orientation', 'اتجاه المسكة',
    { overhand: 'Overhand', neutral: 'Neutral', underhand: 'Underhand' }, 'overhand',
    'Underhand بيدخّل الـ Biceps والـ Lats، وOverhand بيزوّد أعلى الضهر.'),
  dumbbellRowGrip: knob('grip_orientation', 'اتجاه المسكة',
    { overhand: 'Overhand', neutral: 'Neutral', underhand: 'Underhand' }, 'neutral',
    'Neutral أريح للكتف، وOverhand بيفتح الكوع ويزوّد أعلى الضهر.'),
  pullGrip: knob('grip_width', 'وسع المسكة',
    { close: 'ضيقة', medium: 'متوسطة', wide: 'واسعة' }, 'medium',
    'المتوسطة بتدي أطول مشوار، والأضيق بيدخّل الـ Biceps أكتر.'),
  torsoAngle: knob('torso_angle', 'ميل الجذع',
    { '45deg': '45°', '60deg': '60°', parallel: 'موازي للأرض' }, '60deg',
    'كل ما تقرب من موازاة الأرض، أعلى الضهر يشتغل أكتر والقطنية تتعب أكتر.'),
  pullTarget: knob('pull_target', 'بتسحب لفين؟',
    { chest: 'للصدر', upper_abs: 'لأعلى البطن', waist: 'للوسط' }, 'upper_abs',
    'السحب للصدر بيزوّد أعلى الضهر، وللوسط بيزوّد الـ Lats.'),
  pulldownLean: knob('torso_lean', 'ميل الجذع لورا',
    { upright: 'مفرود', slight: 'ميل بسيط', more: 'ميل أوضح' }, 'slight',
    'ميل بسيط بيفضّي مكان للبار. الأكتر بيحوّلها لسحب أفقي.'),

  // --- Presses ---
  pressGrip: knob('grip_width', 'وسع المسكة',
    { close: 'ضيقة', medium: 'متوسطة', wide: 'واسعة' }, 'medium',
    'اختار الوسع اللي يخلي الساعد عمودي وانت تحت.'),
  pressStance: knob('stance_width', 'وقفة الرجل',
    { hip: 'بعرض الحوض', shoulder: 'بعرض الكتف', staggered: 'رجل قدام ورجل ورا' }, 'shoulder',
    'الهدف تثبت من غير ما أسفل الضهر يتقوّس.'),
  dumbbellAngle: knob('dumbbell_angle', 'لفة الدمبل',
    { pronated: 'كف لقدام', diagonal: 'مايل 45°', neutral: 'كف لكف' }, 'diagonal',
    'المايل وكف لكف غالباً أريح للكتف.'),
  seatBack: knob('seat_back', 'ميل ضهر الكرسي',
    { upright: 'قايم خالص', slight: 'راجع سنة', reclined: 'راجع أكتر' }, 'slight',
    'كل ما يرجع لورا، الصدر العلوي يدخل أكتر.'),
  seatHeight: knob('seat_height', 'ارتفاع الكرسي',
    { low: 'واطي', medium: 'متوسط', high: 'عالي' }, 'medium',
    'ظبطه لحد ما محور الجهاز أو المقبض يبقى قصاد المفصل اللي شغال.'),
  dipLean: knob('torso_lean', 'ميل الجذع',
    { upright: 'مفرود', slight: 'ميل بسيط لقدام', forward: 'ميل واضح لقدام' }, 'slight',
    'الميل لقدام بيزوّد الصدر، والمفرود بيزوّد الـ Triceps.'),
  dipDepth: knob('depth', 'عمق النزول',
    { above_parallel: 'فوق الموازي', parallel: 'الدراع موازي للأرض', below_parallel: 'تحت الموازي بسنة' }, 'parallel',
    'انزل لحد ما الكتف لسه مرتاح، مش أكتر.'),

  // --- Legs ---
  footPlacement: knob('foot_placement', 'مكان الرجل على المنصة',
    { low: 'واطي', middle: 'في النص', high: 'عالي' }, 'middle',
    'الأعلى بيدخّل الـ Glutes والـ Hamstrings، والأوطى بيزوّد الـ Quads وضغط الركبة.'),
  platformWidth: knob('stance_width', 'وسع الرجل',
    { narrow: 'ضيق', shoulder: 'بعرض الكتف', wide: 'واسع' }, 'shoulder',
    'الأوسع بيدخّل الضامة، والأضيق بيركّز على الـ Quads.'),
  thrustFeet: knob('foot_placement', 'بُعد الرجل عن البنش',
    { close: 'قريبة', middle: 'القصبة عمودية فوق', far: 'بعيدة' }, 'middle',
    'البعيدة بتدخّل الـ Hamstrings، والقريبة بتزوّد الـ Quads.'),
  stride: knob('stride_length', 'طول الخطوة',
    { short: 'قصيرة', medium: 'متوسطة', long: 'طويلة' }, 'medium',
    'الأطول بيحمّل الـ Glutes، والأقصر بيحمّل الـ Quads.'),
  lungeTorso: knob('torso_lean', 'ميل الجذع',
    { upright: 'مفرود', slight: 'ميل بسيط لقدام', forward: 'ميل واضح لقدام' }, 'slight',
    'الميل لقدام بيزوّد الـ Glutes ويخفف الضغط على الركبة.'),
  footTurn: knob('toe_direction', 'اتجاه المشط',
    { inward: 'لجوه سنة', straight: 'مستقيم', outward: 'لبره سنة' }, 'straight',
    'فروق بسيطة. اختار الاتجاه اللي الركبة مرتاحة فيه.'),
  ankleFlex: knob('ankle_position', 'وضع القدم',
    { pulled: 'المشط مشدود ناحيتك', relaxed: 'مرتاح', pointed: 'المشط مفرود' }, 'pulled',
    'شد المشط بيدخّل السمانة تساعد، وفرده بيخلي الشغل على الـ Hamstrings.'),
  seatedRange: knob('start_range', 'نقطة البداية',
    { short: 'فتحة مريحة', medium: 'فتحة متوسطة', long: 'أوسع فتحة مريحة' }, 'medium',
    'وسّع بالتدريج. الشد المريح تمام، الوجع لأ.'),
  footBallPlacement: knob('foot_placement', 'القدم على الحافة',
    { toes: 'أطراف الصوابع', ball: 'نص المشط', deeper: 'أدخل شوية' }, 'ball',
    'نص المشط بيدي أثبت سند وأطول مشوار.'),
  heelDistance: knob('heel_distance', 'بُعد الكعب عن الحيطة',
    { close: 'قريب', medium: 'قدم واحدة', far: 'قدم ونص' }, 'medium',
    'كل ما تبعد، التمرينة تصعب.'),

  // --- Arms, shoulders and neck ---
  raisePlane: knob('arm_path', 'مسار الدراع',
    { side: 'على الجنب بالظبط', scapular: 'قدام الجسم سنة' }, 'scapular',
    'قدام الجسم بسنة بسيطة غالباً أريح للكتف.'),
  raiseLean: knob('torso_lean', 'ميل الجذع',
    { upright: 'مفرود', slight: 'ميل بسيط لقدام', sideways: 'ميل على الجنب وانت ساند' }, 'upright',
    'الميل بيغيّر فين الحركة تبقى أصعب.'),
  flyPath: knob('arm_path', 'مسار الدراع',
    { low: 'أوطى من الكتف', level: 'على مستوى الكتف', high: 'أعلى شوية' }, 'level',
    'اختار المسار اللي بتحس فيه بالكتف الخلفي مش بالترابيس.'),
  elbowPosition: knob('elbow_position', 'مكان الكوع',
    { behind: 'ورا الجسم سنة', beside: 'جنب الجسم', front: 'قدام الجسم سنة' }, 'beside',
    'المهم الكوع يفضل ثابت مكانه طول العدة.'),
  curlGrip: knob('grip_orientation', 'لفة الإيد',
    { supinated: 'كف لفوق', rotating: 'بتلف وانت طالع', neutral: 'Hammer' }, 'supinated',
    'كف لفوق بيركّز على الـ Biceps، وHammer بيدخّل الساعد.'),
  barGripWidth: knob('grip_width', 'وسع المسكة',
    { close: 'ضيقة', medium: 'بعرض الكتف', wide: 'أوسع شوية' }, 'medium',
    'اختار الوسع اللي الرسغ فيه مستقيم ومرتاح.'),
  forearmSupport: knob('forearm_support', 'سند الساعد',
    { bench: 'على البنش', thighs: 'على الفخد' }, 'bench',
    'السند الثابت بيعزل الساعد ويمنع الغش.'),
  attachment: knob('attachment', 'المقبض',
    { rope: 'حبل', straight_bar: 'بار مستقيم', v_bar: 'V-bar' }, 'rope',
    'الحبل أحرّ للرسغ، والبار بيشيل وزن أكتر.'),
  cableHeight: knob('cable_height', 'ارتفاع الكابل',
    { chest: 'قصاد الصدر', face: 'قصاد الوش', above_head: 'فوق الراس' }, 'face',
    'غيّر الارتفاع لحد ما الشد يبقى على الكتف الخلفي.'),
  chopHeight: knob('cable_height', 'اتجاه الكابل',
    { high_low: 'من فوق لتحت', level: 'على مستوى الصدر', low_high: 'من تحت لفوق' }, 'high_low',
    'كل اتجاه بيشغّل الجنب من زاوية مختلفة.'),
  elbowTowel: knob('elbow_support', 'سند الكوع',
    { free: 'جنب الجسم', towel: 'فوطة تحت الدراع' }, 'towel',
    'الفوطة بتفكّرك تثبّت الكوع مكانه.'),
  neckRange: knob('range', 'مدى الحركة',
    { short: 'مدى قصير', medium: 'مدى متوسط', full: 'المدى كله براحة' }, 'short',
    'ابدأ قصير وبطيء. أي تنميل أو دوخة، وقّف.'),

  // --- Core, carries and conditioning ---
  lever: knob('lever_length', 'طول الذراع',
    { short: 'قصير (أسهل)', medium: 'متوسط', long: 'طويل (أصعب)' }, 'short',
    'كل ما تفرد أكتر، الحمل على البطن يزيد. طوّل بالتدريج وضهرك ثابت.'),
  holdTime: knob('hold_time', 'مدة الثبات',
    { short: 'ثانية', medium: '3 ثواني', long: '5 ثواني' }, 'medium',
    'ثبات أطول بشكل مظبوط أحسن من عدات كتير مهزوزة.'),
  coreStance: knob('stance_width', 'وسع القاعدة',
    { narrow: 'ضيقة (أصعب)', shoulder: 'بعرض الكتف', wide: 'واسعة (أسهل)' }, 'shoulder',
    'كل ما القاعدة تضيق، التوازن يصعب.'),
  circleSize: knob('circle_size', 'حجم اللفة',
    { small: 'صغيرة', medium: 'متوسطة', large: 'كبيرة' }, 'small',
    'كبّر اللفة بس لما الوسط يفضل ثابت.'),
  weightPosition: knob('weight_position', 'مكان الوزن',
    { chest: 'على الصدر', behind_head: 'جنب الراس', extended: 'الدراع مفرود' }, 'chest',
    'كل ما الوزن يبعد عن الوسط، التمرينة تصعب.'),
  carryLoad: knob('load_style', 'تقل الشيلة',
    { light_long: 'أخف ومشي أطول', moderate: 'متوسط', heavy_short: 'تقيل ومشي أقصر' }, 'moderate',
    'التقيل بيشغّل القبضة، والأطول بيبني تحمّل.'),
  carryStep: knob('stride_length', 'طول الخطوة',
    { short: 'قصيرة وسريعة', medium: 'عادية' }, 'short',
    'الخطوة القصيرة بتقلل المرجحة.'),
  sledHands: knob('hand_height', 'ارتفاع الإيد',
    { low: 'واطي', medium: 'متوسط', high: 'عالي' }, 'medium',
    'الأوطى بيميّلك أكتر ويصعّب الدفع.'),
  sledArms: knob('arm_position', 'وضع الدراع',
    { straight: 'مفرود', bent: 'متني والكتف قريب' }, 'straight',
    'الدراع المفرود بيثبّت الجذع، والمتني بيقرّبك من الوزن.'),
  swingStance: knob('stance_width', 'وسع الرجل',
    { hip: 'بعرض الحوض', shoulder: 'بعرض الكتف', wide: 'أوسع شوية' }, 'shoulder',
    'لازم الكيتلبل يعدّي براحته من غير ما الركبة تدخل لجوه.'),
  swingHeight: knob('swing_height', 'ارتفاع السوينج',
    { belly: 'لحد البطن', chest: 'لحد الصدر' }, 'chest',
    'القوة من الحوض، والدراع بس بيوجّه.'),
  getUpBridge: knob('bridge_height', 'رفعة الحوض',
    { low: 'واطية', high: 'عالية' }, 'low',
    'الواطية أسرع، والعالية بتشغّل الـ Glutes أكتر.'),
  damper: knob('damper', 'مقاومة الجهاز',
    { low: '3-4', medium: '5-6', high: '7-8' }, 'medium',
    'الأعلى أتقل في كل شدة مش بالضرورة أحسن.'),
  strokeRate: knob('stroke_rate', 'عدد الشدات في الدقيقة',
    { slow: '18-22', medium: '23-27', fast: '28-32' }, 'medium',
    'شدة أبطأ وأقوى بتعلّمك تدفع بالرجل.'),

  // --- Any lift ---
  tempo: knob('tempo', 'سرعة النزول',
    { normal: 'ثانيتين', slow: '3-4 ثواني', paused: 'ثانيتين ووقفة تحت' }, 'normal',
    'النزول الأبطأ بيحسّسك بالعضلة، بس الوزن هيقل.'),
  range: knob('range', 'مدى الحركة',
    { comfortable: 'المدى المريح', full: 'المدى كله', stretched: 'تركيز على وضع الشد' }, 'full',
    'زوّد المدى بالتدريج طول ما المفصل مرتاح.'),
} satisfies Record<string, TweakKnob>;

type KnobName = keyof typeof KNOBS;

const SQUAT: KnobName[] = ['squatStance', 'toeFlare', 'barPosition', 'squatGrip', 'heel'];
const BENCH: KnobName[] = ['benchGrip', 'touchPoint', 'arch', 'elbowTuck'];
const DEADLIFT: KnobName[] = ['pullStance', 'deadGrip', 'hipHeight', 'barDistance'];

/**
 * Queue of every built-in lift. It stands in for the `tweakKnobs` seeded on the exercise: those rows
 * are already in users' databases and are never rewritten, while this list can grow with the app.
 */
const LIBRARY_QUEUES: Record<string, KnobName[]> = {
  barbell_back_squat: SQUAT,
  low_bar_squat: ['squatStance', 'toeFlare', 'squatGrip', 'heel'],
  front_squat: ['squatStance', 'toeFlare', 'frontRack', 'heel'],
  pause_squat: SQUAT,
  pin_squat: ['squatStance', 'toeFlare', 'barPosition', 'pinHeight'],
  safety_bar_squat: ['squatStance', 'toeFlare', 'heel'],
  bench_press: BENCH,
  pause_bench_press: BENCH,
  close_grip_bench_press: ['closeGrip', 'touchPoint', 'arch', 'elbowTuck'],
  spoto_press: BENCH,
  incline_bench_press: ['benchGrip', 'touchPoint', 'benchAngle', 'elbowTuck'],
  floor_press: ['benchGrip', 'elbowTuck'],
  conventional_deadlift: DEADLIFT,
  sumo_deadlift: ['sumoStance', 'toeFlare', 'deadGrip', 'hipHeight', 'barDistance'],
  deficit_deadlift: DEADLIFT,
  romanian_deadlift: ['pullStance', 'deadGrip', 'kneeBend', 'hingeDepth'],
  block_pull: DEADLIFT,
  trap_bar_deadlift: ['pullStance', 'trapHandles', 'hipHeight'],

  barbell_row: ['rowGrip', 'torsoAngle', 'pullGrip', 'pullTarget'],
  chest_supported_row_machine: ['rowGrip', 'pullGrip', 'seatHeight'],
  incline_db_bench_row: ['dumbbellRowGrip', 'benchAngle', 'pullTarget'],
  seated_cable_row: ['rowGrip', 'pullGrip', 'pullTarget'],
  one_arm_db_row: ['dumbbellRowGrip', 'pullTarget', 'tempo'],
  overhead_press: ['pressGrip', 'pressStance'],
  seated_db_shoulder_press: ['dumbbellAngle', 'seatBack'],
  machine_chest_press: ['seatHeight', 'elbowTuck'],
  dumbbell_bench_press: ['dumbbellAngle', 'elbowTuck', 'dumbbellArch'],
  dips: ['dipLean', 'dipDepth'],
  weighted_pull_up: ['pullGrip', 'rowGrip', 'tempo'],
  lat_pulldown: ['pullGrip', 'rowGrip', 'pulldownLean'],
  bulgarian_split_squat: ['stride', 'lungeTorso'],
  walking_lunge: ['stride', 'lungeTorso'],
  hack_squat: ['footPlacement', 'platformWidth', 'footTurn'],
  leg_press: ['footPlacement', 'platformWidth', 'footTurn'],
  pendulum_squat: ['footPlacement', 'platformWidth', 'footTurn'],
  hip_thrust: ['thrustFeet', 'platformWidth', 'footTurn'],
  leg_extension: ['footTurn', 'seatBack', 'tempo'],
  lying_leg_curl: ['ankleFlex', 'tempo'],

  dead_bug: ['lever', 'holdTime'],
  ab_wheel_rollout: ['lever', 'tempo'],
  pallof_press: ['coreStance', 'holdTime'],
  copenhagen_plank: ['lever', 'holdTime'],
  suitcase_carry: ['carryLoad', 'carryStep'],
  hollow_body_hold: ['lever'],
  hanging_leg_raise: ['lever', 'tempo'],
  bird_dog: ['holdTime', 'coreStance'],
  side_plank_star: ['holdTime'],
  dragon_flag_negative: ['lever', 'tempo'],
  turkish_get_up: ['getUpBridge', 'tempo'],
  cable_woodchopper: ['chopHeight', 'coreStance'],
  stir_the_pot: ['circleSize', 'coreStance'],
  l_sit_hold: ['lever'],
  decline_weighted_crunch: ['weightPosition', 'tempo'],

  neck_curl: ['neckRange'],
  neck_extension: ['neckRange'],
  tibialis_raise: ['heelDistance', 'holdTime'],
  seated_calf_raise: ['footBallPlacement', 'footTurn', 'tempo'],
  adductor_machine: ['seatedRange', 'seatBack', 'tempo'],
  face_pull: ['cableHeight', 'holdTime'],
  cable_external_rotation: ['elbowTowel', 'tempo'],
  rear_delt_fly: ['flyPath', 'dumbbellRowGrip'],
  lateral_raise: ['raisePlane', 'raiseLean', 'tempo'],
  dumbbell_curl: ['curlGrip', 'elbowPosition', 'tempo'],
  reverse_curl: ['barGripWidth', 'elbowPosition'],
  wrist_curl: ['forearmSupport', 'barGripWidth'],
  triceps_pushdown: ['attachment', 'elbowPosition', 'tempo'],
  farmers_carry: ['carryLoad', 'carryStep'],
  sled_push: ['sledHands', 'sledArms', 'carryStep'],
  kettlebell_swing: ['swingStance', 'swingHeight'],
  rowing_erg: ['damper', 'strokeRate'],
};

/** For the user's own exercises, which say little about their setup. */
const PATTERN_QUEUES: Record<MovementPattern, KnobName[]> = {
  squat: ['squatStance', 'toeFlare', 'tempo'],
  hinge: ['pullStance', 'kneeBend', 'tempo'],
  horizontal_push: ['pressGrip', 'elbowTuck', 'tempo'],
  vertical_push: ['pressGrip', 'tempo'],
  horizontal_pull: ['rowGrip', 'pullTarget', 'tempo'],
  vertical_pull: ['pullGrip', 'rowGrip', 'tempo'],
  lunge: ['stride', 'lungeTorso'],
  carry: ['carryLoad', 'carryStep'],
  isolation: ['range', 'tempo'],
  core_anti_extension: ['lever', 'holdTime'],
  core_rotation: ['coreStance', 'holdTime'],
  conditioning: ['carryLoad'],
  mobility: ['holdTime', 'range'],
  prehab: ['range', 'tempo'],
};

const ALL_KNOBS: readonly TweakKnob[] = Object.values(KNOBS);
const cache = new WeakMap<Exercise, readonly TweakKnob[]>();

/** Knobs to test on an exercise, in order. Never empty. */
export function knobsOf(exercise: Exercise): readonly TweakKnob[] {
  let knobs = cache.get(exercise);
  if (!knobs) {
    const queue = Object.hasOwn(LIBRARY_QUEUES, exercise.id) ? LIBRARY_QUEUES[exercise.id] : undefined;
    const own = exercise.tweakKnobs.filter(({ options }) => options.length > 0);
    knobs =
      !queue && own.length > 0
        ? own.map(({ key, labelAr, options, defaultOption, effectNoteAr }) => ({
            key,
            labelAr,
            options: options.map((value) => ({ value, labelAr: sharedLabel(key, value) ?? value })),
            baseline: defaultOption,
            effectAr: effectNoteAr,
          }))
        : (queue ?? PATTERN_QUEUES[exercise.movementPattern]).map((name) => KNOBS[name]);
    cache.set(exercise, knobs);
  }
  return knobs;
}

const labelIn = (knob: TweakKnob | undefined, value: string) =>
  knob?.options.find((option) => option.value === value)?.labelAr;

const sharedLabel = (key: string, value: string) =>
  ALL_KNOBS.flatMap((knob) => (knob.key === key ? (labelIn(knob, value) ?? []) : []))[0];

/** Readable form of a stored setting. Values the user typed are shown as they are. */
export function describeSetting(
  exercise: Exercise | undefined,
  key: string,
  value: string,
): { knobAr: string; valueAr: string } {
  const knob = exercise && knobsOf(exercise).find((candidate) => candidate.key === key);
  return {
    knobAr: (knob ?? ALL_KNOBS.find((candidate) => candidate.key === key))?.labelAr ?? key,
    valueAr: labelIn(knob, value) ?? sharedLabel(key, value) ?? value,
  };
}
