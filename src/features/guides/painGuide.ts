import { equipmentPath, exercisePath, muscleExercisesPath, STRETCHES_PATH } from '../../app/navigation.ts';
import type { PainArea } from '../../db/types.ts';
import type { GuideLink } from './components.tsx';

/** Reasons to stop, whatever the area. The self-check applies the same rule through `isPainRedFlag`. */
export const STOP_SIGNS: readonly string[] = [
  'ألم حاد أو طعنة فجأة، أو أي ألم شدته 4 أو 5 من 5.',
  'تنميل أو كهربا نازلة في إيد أو رجل.',
  'طقّة أو فرقعة مع ورم أو كدمة.',
  'المفصل بيخون أو حاسه مش ثابت.',
  'ألم مستمر حتى وانت مرتاح، أو بيزيد يوم بعد يوم.',
];

/** Rare, and not for a clinic appointment next week. */
export const URGENT_AR =
  'روح طوارئ على طول لو في ضعف واضح في رجل أو إيد، أو تنميل بين الفخدين، أو مشكلة في التحكم في البول أو البراز، أو ألم في الصدر.';

export const MILD_SIGNS: readonly string[] = [
  'وجع عضلي منتشر (DOMS) بيبان بعد 24–48 ساعة وبيخف مع التسخين.',
  'شد خفيف بيروح لما تقلل الوزن أو المدى.',
  'تعب في العضلة نفسها مش في المفصل، وزي بعضه في الناحيتين.',
  'بيهدى لما تبدّل لبديل مسنود.',
];

interface PainCard {
  titleAr: string;
  whereAr: string;
  /** Things to check in the setup. Never a diagnosis. */
  checksAr: readonly string[];
  /** Easy strengthening for later, once it is calm. */
  laterAr: string;
  stopAr: string;
  links: readonly GuideLink[];
}

export const PAIN_CARDS: Record<PainArea, PainCard> = {
  lower_back: {
    titleAr: 'أسفل الضهر',
    whereAr: 'غالباً في الـ Squat والـ Deadlift',
    checksAr: [
      'خد نفسك وشد وسطك قبل ما تنزل، مش وانت نازل.',
      'في الـ Deadlift خلي البار لازق في رجلك، وابدأ والضهر ثابت.',
      'في الـ Squat قلل العمق سنة لو الحوض بيلف تحت.',
      'قلل الوزن وعدد المجموعات النهارده، أو بدّل لسحب صدرك فيه مسنود.',
    ],
    laterAr: 'Bird Dog و Dead Bug كذا مرة في الأسبوع بيبنوا ثبات من غير حمل على الضهر.',
    stopAr: 'الألم نازل للرجل، أو معاه تنميل أو ضعف، أو مش عارف تفرد ضهرك.',
    links: [
      { label: 'مكان الحزام في Deadlift', to: equipmentPath('belt', 'deadlift') },
      { label: 'Row صدرك مسنود', to: exercisePath('chest_supported_row_machine') },
      { label: 'Bird Dog', to: exercisePath('bird_dog') },
    ],
  },
  shoulder: {
    titleAr: 'الكتف',
    whereAr: 'غالباً قدّام الكتف في الـ Bench والزق لفوق',
    checksAr: [
      'ضم لوح الكتف لورا ولتحت، وثبّته طول المجموعة.',
      'الكوع حوالي 45–70° من الجسم، مش مفتوح على الآخر.',
      'ضيّق المسكة سنة، أو جرّب دامبلز بمسكة Neutral.',
      'قصّر المدى لحد اللي مريح، وزوّد شغل السحب قصاد الزق.',
    ],
    laterAr: 'Face Pull و External Rotation خفيف، من 2 لـ 3 مرات في الأسبوع.',
    stopAr: 'مش قادر ترفع دراعك، أو الكتف حاسه خرج من مكانه، أو وجع بيصحّيك من النوم.',
    links: [
      { label: 'بنش دامبلز', to: exercisePath('dumbbell_bench_press') },
      { label: 'تمارين Rotator Cuff', to: muscleExercisesPath('rotator_cuff') },
      { label: 'تسخين يوم الدفع', to: STRETCHES_PATH },
    ],
  },
  knee: {
    titleAr: 'الركبة',
    whereAr: 'غالباً قدّام الركبة في الـ Squat واللانجز',
    checksAr: [
      'سخّن من 5 لـ 10 دقايق وادخل على وزنك بالتدريج.',
      'الركبة ماشية في اتجاه الصوابع، والقدم كلها على الأرض.',
      'انزل أبطأ، وقلل العمق أو الوزن لحد ما يبقى مريح.',
      'لو زوّدت مجموعات الرجل فجأة الأسبوع ده، ارجع خطوة.',
    ],
    laterAr: 'Tibialis Raise وتقوية الـ Quads بمدى مريح وبزيادة بطيئة.',
    stopAr: 'الركبة ورمت، أو بتقفل ومش بتتفرد، أو بتخونك وانت ماشي.',
    links: [
      { label: 'الني سليفز', to: equipmentPath('knee_sleeves') },
      { label: 'أحذية السكوات', to: equipmentPath('shoes') },
      { label: 'تمارين Tibialis', to: muscleExercisesPath('tibialis') },
    ],
  },
  elbow: {
    titleAr: 'الكوع',
    whereAr: 'من جوه أو من برّه، في السحب والـ Curls والبريس',
    checksAr: [
      'ماتعصرش البار زيادة عن اللزوم في كل عدة.',
      'بدّل المسكة: Neutral أو حبل بدل البار المستقيم.',
      'في البريس خلي الرسغ فوق الكوع، وماتقفلش بعنف فوق.',
      'قلل مجموعات السحب والدراع أسبوع، وارجع بالتدريج.',
    ],
    laterAr: 'Wrist Curl و Reverse Curl خفاف وبنزول بطيء.',
    stopAr: 'تنميل واصل للصوابع، أو ورم، أو مش عارف تفرد دراعك أو تمسك كوباية.',
    links: [
      { label: 'تمارين السواعد', to: muscleExercisesPath('forearms') },
      { label: 'السترابس', to: equipmentPath('straps') },
      { label: 'فك المسكة والساعد', to: STRETCHES_PATH },
    ],
  },
  wrist: {
    titleAr: 'الرسغ',
    whereAr: 'غالباً في الـ Bench والـ Low-bar Squat والـ Front Squat',
    checksAr: [
      'حط البار فوق عضم الساعد، مش على آخر الكف.',
      'في السكوات وسّع المسكة سنة، وخلي ضهرك هو اللي شايل البار.',
      'الأربطة لازم تعدّي على المفصل نفسه، وللمجموعات التقيلة بس.',
      'سخّن الرسغ بدواير قبل ما تمسك البار.',
    ],
    laterAr: 'Wrist Curl خفيف وشغل مسكة مرتين في الأسبوع.',
    stopAr: 'وقعت على إيدك، أو في ورم، أو تنميل في الصوابع مابيروحش.',
    links: [
      { label: 'أربطة المعصم', to: equipmentPath('wrist_wraps') },
      { label: 'تمارين المسكة', to: muscleExercisesPath('grip') },
      { label: 'فك المسكة والساعد', to: STRETCHES_PATH },
    ],
  },
  hip: {
    titleAr: 'الحوض والضامة',
    whereAr: 'غالباً من جوه الفخد في الـ Squat الواسع والـ Sumo',
    checksAr: [
      'ضيّق الوقفة سنة، أو غيّر فتحة الصوابع.',
      'انزل لحد العمق المريح بس، من غير نطة في القاع.',
      'سخّن الحوض والضامة قبل البار بحركة خفيفة.',
      'لو زوّدت Sumo أو لانجز قريب، قلل المجموعات أسبوع.',
    ],
    laterAr: 'جهاز الضامة بوزن خفيف، وبعده Copenhagen Plank بالنسخة السهلة.',
    stopAr: 'طقّة مع كدمة في الفخد، أو وجع عميق بيخليك تعرج، أو انتفاخ في المنطقة.',
    links: [
      { label: 'تمارين الضامة', to: muscleExercisesPath('adductors') },
      { label: 'حوض وأنكل لسكوات أعمق', to: STRETCHES_PATH },
      { label: 'مكان الحزام في Squat', to: equipmentPath('belt', 'squat') },
    ],
  },
  traps_neck: {
    titleAr: 'الرقبة والـ Traps',
    whereAr: 'غالباً في الـ Deadlift والـ Rows والـ Shrugs',
    checksAr: [
      'خلي رقبتك في خط ضهرك، وماتبصّش للسقف وانت بترفع.',
      'نزّل كتافك بعيد عن ودانك في السحب.',
      'في الـ Squat البار على العضلة، مش على عضم الرقبة.',
      'ماتدفعش براسك في البنش.',
    ],
    laterAr: 'تمارين رقبة خفيفة جداً وبطيئة مرة أو مرتين في الأسبوع.',
    stopAr: 'كهربا أو تنميل نازل في الدراع، أو دوخة، أو صداع شديد جه فجأة مع الرفعة.',
    links: [
      { label: 'تمارين الرقبة', to: muscleExercisesPath('neck') },
      { label: 'استريتش بعد Upper', to: STRETCHES_PATH },
    ],
  },
  ankle: {
    titleAr: 'الكاحل',
    whereAr: 'غالباً في السكوات العميق والجري والنط',
    checksAr: [
      'وزّع وزنك على القدم كلها، والكعب مايترفعش.',
      'جرّب كعب أعلى أو طارة رفيعة تحت الكعب لو المدى هو المشكلة.',
      'قلل النط والجري كام يوم.',
    ],
    laterAr: 'Seated Calf Raise و Tibialis Raise بحمل بيزيد بالراحة.',
    stopAr: 'لويته ومش قادر تدوس عليه، أو ورم أو كدمة، أو طقّة ورا الكعب.',
    links: [
      { label: 'أحذية السكوات', to: equipmentPath('shoes') },
      { label: 'تمارين Soleus', to: muscleExercisesPath('soleus') },
      { label: 'حوض وأنكل لسكوات أعمق', to: STRETCHES_PATH },
    ],
  },
};

/** Reading order of the cards: the most common gym complaints first. */
export const PAIN_CARD_ORDER: readonly PainArea[] = [
  'lower_back', 'shoulder', 'knee', 'elbow', 'wrist', 'hip', 'traps_neck', 'ankle',
];
