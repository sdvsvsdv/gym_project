import { BUILT_IN_ROUTINE_IDS } from './builtInRoutineIds.ts';
import type { StretchRoutine } from './types.ts';

type Drill = StretchRoutine['drills'][number];

const drill = (nameAr: string, durationOrReps: string, targetAr: string, cueAr: string): Drill => ({
  nameAr,
  durationOrReps,
  targetAr,
  cueAr: cueAr.replaceAll('الـ ', 'الـ\u00a0'),
});

const routine = (
  id: string,
  titleAr: string,
  timing: StretchRoutine['timing'],
  splitTags: StretchRoutine['splitTags'],
  drills: Drill[],
): StretchRoutine => ({ id, titleAr, timing, splitTags, drills });

// Doses are read by `parseDose` in engine/routineSteps.ts: "N ثانية" runs a timer, "لكل جنب" splits it
// into right and left, "× N" repeats it, and anything else is counted in reps.

const bloodFlow = (cueAr: string) => drill('كارديو خفيف', 'دقيقتين', 'القلب وحرارة الجسم', cueAr);

const catCow = drill('Cat-Cow', '8 عدات', 'العمود الفقري',
  'على إيديك وركبك. قوّس ضهرك لفوق وانت بتطلع نفسك، وانزل بيه بالراحة وانت بتاخده.');
const openBook = drill('Open Book', '6 عدات لكل جنب', 'لفة الضهر العلوي',
  'نام على جنبك وركبك متنية. افتح دراعك للناحية التانية وعينك وراه، والركب ثابتة.');
const bandPullApart = drill('Band Pull-Apart', '15 عدة', 'الكتف الخلفي واللوح',
  'افتح الأستك لحد صدرك وضم اللوحين. مفيش أستك؟ اعملها من غيره واعصر ثانية.');
const scapPushUp = drill('Scapular Push-up', '10 عدات', 'Serratus ولوح الكتف',
  'وضع الضغط والكوع مفرود. قرّب اللوحين وابعدهم، من غير ما الكوع يتني.');
const armCircles = drill('دواير الدراع', '10 عدات لكل جنب', 'مفصل الكتف',
  'ابدأ بدايرة صغيرة وكبّرها واحدة واحدة. خليها ناعمة من غير خبط.');
const wristCircles = drill('دواير الرسغ', '10 عدات لكل جنب', 'الرسغ',
  'اقفل إيدك ولف الرسغ بالراحة في الاتجاهين. هيفرق معاك تحت البار.');
const gluteBridge = drill('Glute Bridge', '12 عدة', 'الـ Glutes',
  'نام على ضهرك وارفع حوضك بكعبك. اعصر فوق ثانية من غير ما تقوّس ضهرك.');
const legSwings = drill('مرجحة الرجل قدام وورا', '10 عدات لكل جنب', 'الحوض والخلفية',
  'امسك في حاجة ثابتة. مرجح بتحكم وجذعك واقف، والمدى يزيد لوحده.');
const worldsGreatest = drill("World's Greatest Stretch", '5 عدات لكل جنب', 'الحوض والضهر العلوي',
  'خطوة طويلة لقدام، إيدك على الأرض جنب رجلك، ولف دراعك التاني للسقف. ماتقفش في الوضع.');

const DYNAMIC: StretchRoutine[] = [
  routine('dynamic_leg', 'تسخين يوم الرجل', 'pre_dynamic', ['lower', 'big3'], [
    bloodFlow('عجلة أو مشي بميل. لازم تقدر تتكلم وانت شغال.'),
    legSwings,
    drill('الركبة فوق المشط للـ Ankle', '10 عدات لكل جنب', 'الأنكل',
      'رجلك قريبة من الحيطة. ودّي ركبتك ناحيتها وكعبك لازق في الأرض.'),
    worldsGreatest,
    gluteBridge,
    drill('سكوات بوزن الجسم', '10 عدات', 'النمط الحركي كله',
      'انزل على 3 ثواني واطلع عادي. الركبة في اتجاه المشط والكعب ثابت.'),
  ]),
  routine('dynamic_push', 'تسخين يوم الدفع', 'pre_dynamic', ['push', 'big3'], [
    bloodFlow('Rower أو Elliptical بدراعك، أو مشي سريع مع حركة الدراع.'),
    armCircles,
    openBook,
    wristCircles,
    scapPushUp,
    drill('External Rotation بالأستك', '12 عدة لكل جنب', 'الـ Rotator Cuff',
      'الكوع لازق في جنبك ومتني 90°. لف لبرّه بالراحة، ومقاومة خفيفة جداً.'),
  ]),
  routine('dynamic_pull', 'تسخين يوم السحب', 'pre_dynamic', ['pull'], [
    bloodFlow('Rower على الهادي أحسن اختيار هنا، ومشي سريع ينفع.'),
    catCow,
    openBook,
    drill('Scapular Pull-up', '8 عدات', 'اللاتس ولوح الكتف',
      'اتعلق ودراعك مفرود، وانزّل كتافك بعيد عن ودانك. تقيلة؟ خلي رجلك على الأرض.'),
    bandPullApart,
    drill('فتح وقفل الصوابع', '20 عدة', 'الساعد والمسكة',
      'افتح صوابعك على الآخر واقفلها بسرعة، ودراعك مفرود قدامك.'),
  ]),
  routine('dynamic_upper', 'تسخين يوم الـ\u00a0Upper', 'pre_dynamic', ['upper'], [
    bloodFlow('Rower أو Elliptical بدراعك، على الهادي.'),
    armCircles,
    openBook,
    drill('Inchworm', '6 عدات', 'الكتف والوسط والخلفية',
      'انزل بإيدك وامشي بيها لوضع البلانك، وارجع تاني. خطوات صغيرة ووسطك مشدود.'),
    bandPullApart,
    scapPushUp,
  ]),
  routine('dynamic_full_body', 'تسخين الجسم كله', 'pre_dynamic', ['full_body', 'big3'], [
    bloodFlow('أي جهاز كارديو، أو نط حبل على الهادي.'),
    catCow,
    legSwings,
    worldsGreatest,
    bandPullApart,
    drill('Dead Bug', '6 عدات لكل جنب', 'الـ Core',
      'ضهرك لازق في الأرض. نزّل دراع والرجل العكسية وانت بتطلع نفسك.'),
  ]),
];

const quadStretch = drill('شد الـ Hip Flexor على ركبة', '30 ثانية لكل جنب × 2', 'أول الفخد والـ Quads',
  'ركبة على الأرض ورجل قدام. اعصر الـ Glute وزق حوضك لقدام سنة، من غير تقويس.');
const hamstring = drill('شد الخلفية والرجل مرفوعة', '30 ثانية لكل جنب × 2', 'الخلفية',
  'كعبك على بنش واطي وركبتك مرخية سنة. ميل من الحوض وضهرك مفرود.');
const figureFour = drill('شد الـ Glute رقم 4', '30 ثانية لكل جنب × 2', 'الـ Glutes',
  'نام على ضهرك، كعبك على الركبة التانية، واسحب الفخد ناحيتك. نفسك هادي.');
const doorway = drill('شد الصدر على الباب', '30 ثانية لكل جنب × 2', 'الصدر والكتف الأمامي',
  'ساعدك على الحيطة والكوع تحت مستوى الكتف. لف جسمك بعيد لحد شد مريح.');
const triceps = drill('شد الترايسبس فوق الراس', '30 ثانية لكل جنب × 2', 'الترايسبس',
  'كوعك لفوق وإيدك ورا ضهرك، وسنّده بالإيد التانية. ماتزقش رقبتك لقدام.');
const latStretch = drill('شد اللاتس على عمود', '30 ثانية لكل جنب × 2', 'اللاتس',
  'امسك عمود وارجع بحوضك لورا. خد نفس في جنبك المشدود، ومع كل زفير ارخي سنة.');
const childPose = drill("Child's Pose", '45 ثانية × 2', 'الضهر واللاتس',
  'اقعد على كعبك ومد إيديك قدام. شهيق 4 ثواني وزفير 6، وسيب ضهرك يرخي.');
const crossBody = drill('شد الكتف الخلفي', '30 ثانية لكل جنب × 2', 'الكتف الخلفي',
  'هات دراعك قدام صدرك وقرّبه بالإيد التانية. الكتف نازل بعيد عن ودنك.');

/** One longer hold instead of two, to keep a routine with four areas short. */
const oneHold = (stretch: Drill): Drill => ({ ...stretch, durationOrReps: '45 ثانية لكل جنب' });

const STATIC: StretchRoutine[] = [
  routine('static_leg', 'استريتش بعد يوم الرجل', 'post_static', ['lower', 'big3'], [
    quadStretch,
    hamstring,
    oneHold(figureFour),
    drill('شد السمانة على الحيطة', '30 ثانية لكل جنب', 'السمانة',
      'رجلك ورا مفرودة وكعبها على الأرض. ميل ناحية الحيطة ونفسك طالع بالراحة.'),
  ]),
  routine('static_push', 'استريتش بعد يوم الدفع', 'post_static', ['push', 'big3'], [
    doorway,
    triceps,
    childPose,
  ]),
  routine('static_pull', 'استريتش بعد يوم السحب', 'post_static', ['pull'], [
    latStretch,
    crossBody,
    drill('شد البايسبس والساعد على الحيطة', '30 ثانية لكل جنب', 'البايسبس والساعد',
      'كفك على الحيطة ودراعك مفرود ورا سنة. لف صدرك بعيد بالراحة.'),
    childPose,
  ]),
  routine('static_upper', 'استريتش بعد يوم الـ\u00a0Upper', 'post_static', ['upper'], [
    doorway,
    latStretch,
    oneHold(crossBody),
    drill('شد الرقبة على الجنب', '30 ثانية لكل جنب', 'الـ Traps والرقبة',
      'ميّل ودنك ناحية كتفك من غير ما تشد بإيدك. الكتف التاني نازل.'),
  ]),
  routine('static_full_body', 'استريتش الجسم كله', 'post_static', ['full_body', 'big3'], [
    quadStretch,
    hamstring,
    oneHold(doorway),
    childPose,
  ]),
];

const SNACKS: StretchRoutine[] = [
  routine('snack_desk_back', 'فك الضهر بعد قعدة المكتب', 'post_static', [], [
    catCow,
    drill('الركبتين على الصدر', '45 ثانية', 'أسفل الضهر',
      'نام على ضهرك واحضن ركبك. اتمرجح يمين وشمال بسيط ونفسك هادي.'),
    openBook,
    drill('رجلك على الكرسي ونفس عميق', '60 ثانية', 'إراحة الضهر',
      'نام على ضهرك وسمانتك على كرسي. شهيق من بطنك 4 ثواني وزفير 6.'),
  ]),
  routine('snack_squat_depth', 'حوض وأنكل لسكوات أعمق', 'pre_dynamic', [], [
    drill('الركبة فوق المشط للـ Ankle', '10 عدات لكل جنب', 'الأنكل',
      'ودّي ركبتك لقدام فوق المشط وكعبك لازق في الأرض، وارجع.'),
    drill('لف الحوض 90/90', '6 عدات لكل جنب', 'لفة الحوض',
      'اقعد وركبك متنية وإيدك وراك. نزّل الركبتين ناحية وبعدين التانية.'),
    drill('مرجحة الحوض في وضع الضفدع', '10 عدات', 'الضامة',
      'على ركبك وهي مفتوحة. ارجع بحوضك لورا واطلع قدام، وضهرك مفرود.'),
    drill('قعدة السكوات العميقة', '30 ثانية × 2', 'الحوض والأنكل',
      'امسك في عمود وانزل لأعمق مدى مريح. زق ركبك لبرّه بكوعك.'),
  ]),
  routine('snack_grip_forearm', 'فك المسكة والساعد', 'post_static', [], [
    drill('شد باطن الساعد', '30 ثانية لكل جنب', 'باطن الساعد',
      'دراعك مفرود وكفك لقدام. اسحب صوابعك ناحيتك بالراحة.'),
    drill('شد ضهر الساعد', '30 ثانية لكل جنب', 'ضهر الساعد',
      'دراعك مفرود وضهر إيدك لقدام. قرّب الكف ناحيتك من غير ما توجع الرسغ.'),
    drill('فتح الصوابع ضد أستك', '15 عدة لكل جنب', 'عضلات فتح الإيد',
      'أستك رفيع حوالين صوابعك. افتحها وارجع ببطء، بتوازن شغل المسكة.'),
    wristCircles,
  ]),
];

/**
 * Built-in routines. Dynamic work comes before lifting and static holds after it. The ones without
 * a split are mobility snacks. Import this file with `import()` from anything loaded at startup.
 */
export const SEED_STRETCH_ROUTINES: readonly StretchRoutine[] = [...DYNAMIC, ...STATIC, ...SNACKS];

if (import.meta.env?.DEV && SEED_STRETCH_ROUTINES.map(({ id }) => id).join() !== BUILT_IN_ROUTINE_IDS.join()) {
  throw new Error('builtInRoutineIds.ts does not match the built-in routines');
}
