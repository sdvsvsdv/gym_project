import { exercisePath, STRETCHES_PATH } from '../../app/navigation.ts';
import type { Discipline, MuscleGroup } from '../../db/types.ts';
import type { GuideLink } from './components.tsx';

export type AreaId =
  | 'neck' | 'tibialis' | 'soleus' | 'shoulder_back' | 'adductors' | 'grip' | 'core' | 'hip_flexors';

interface MinorArea {
  titleAr: string;
  /** Empty when the app does not count sets for it. */
  muscles: readonly MuscleGroup[];
  links?: readonly GuideLink[];
}

export const MINOR_AREAS: Record<AreaId, MinorArea> = {
  neck: { titleAr: 'الرقبة (Neck)', muscles: ['neck'] },
  tibialis: { titleAr: 'القصبة الأمامية (Tibialis)', muscles: ['tibialis'] },
  soleus: {
    titleAr: 'البطات العميقة (Soleus)',
    muscles: ['soleus', 'calves'],
    links: [{ label: 'موبيلتي: حوض وأنكل', to: STRETCHES_PATH }],
  },
  shoulder_back: { titleAr: 'الكتف الخلفي والكف الدوار (Rotator Cuff)', muscles: ['rear_delt', 'rotator_cuff'] },
  adductors: {
    titleAr: 'المقرّبة / الضامة (Adductors)',
    muscles: ['adductors'],
    links: [{ label: 'Copenhagen Plank', to: exercisePath('copenhagen_plank') }],
  },
  grip: {
    titleAr: 'القبضة والرسغ والساعد',
    muscles: ['grip', 'forearms'],
    links: [{ label: 'فك المسكة والساعد', to: STRETCHES_PATH }],
  },
  core: { titleAr: 'القطنية والثبات العميق (Core)', muscles: ['lower_back', 'deep_core', 'obliques'] },
  hip_flexors: {
    titleAr: 'الهيب فليكسورز (Hip Flexors)',
    muscles: [],
    links: [
      { label: 'Hanging Leg Raise', to: exercisePath('hanging_leg_raise') },
      { label: 'شد الـ Hip Flexor', to: STRETCHES_PATH },
    ],
  },
};

interface AreaAdvice {
  area: AreaId;
  whyAr: string;
  doseAr: string;
}

/** Most useful first for each discipline. Doses are starting points for small add-on work. */
export const AREAS_BY_DISCIPLINE: Record<Discipline, readonly AreaAdvice[]> = {
  powerlifting: [
    { area: 'core', whyAr: 'جذع مابيلفّش ومابينهارش يعني القوة بتوصل للبار في Squat و Deadlift بدل ما تضيع في النص.', doseAr: '2–3 مرات × 2–3 مجموعات' },
    { area: 'shoulder_back', whyAr: 'رف ثابت للبار في الـ Low-bar، ولوح كتف ماسك في الـ Bench قصاد كل الزق ده.', doseAr: '2–3 مرات × 2–4 مجموعات' },
    { area: 'adductors', whyAr: 'بتساعدك تطلع من قاع الـ Squat، وشغلها أعلى بكتير لو بتلعب Sumo.', doseAr: '1–2 مرة × 2–3 مجموعات' },
    { area: 'grip', whyAr: 'السترابس ممنوعة في البطولة، فمسكتك هي سقف الـ Deadlift بتاعك.', doseAr: '2 مرة × 2–3 مجموعات' },
    { area: 'hip_flexors', whyAr: 'بتشدك للعمق وتثبّت الحوض، وبتتيبّس من القعدة الطويلة.', doseAr: '1–2 مرة × 2 مجموعة، واستريتش بعد يوم الرجل' },
    { area: 'soleus', whyAr: 'ثبات القدم على الأرض، وأنكل قوي في آخر مداه في السكوات.', doseAr: '1–2 مرة × 2–3 مجموعات' },
    { area: 'neck', whyAr: 'رقبة قوية بتستحمل ضغط راسك في البنش وشدة أعلى الضهر تحت البار.', doseAr: '1–2 مرة × 2 مجموعة خفيفة' },
    { area: 'tibialis', whyAr: 'بيساعدك تتحكم في الركبة لقدّام وتثبت على نص القدم.', doseAr: '1–2 مرة × 2 مجموعة' },
  ],
  bodybuilding: [
    { area: 'shoulder_back', whyAr: 'الكتف الخلفي هو اللي بيدّي الكتف شكله من الجنب والضهر، وأغلب الناس صدرها سابقه.', doseAr: '2–3 مرات × 3–4 مجموعات' },
    { area: 'soleus', whyAr: 'نص حجم السمانة تقريباً تحت، وبيشتغل أكتر والركبة متنية.', doseAr: '2–3 مرات × 3 مجموعات' },
    { area: 'neck', whyAr: 'رقبة أعرض بتغيّر شكل الجسم كله حتى باللبس.', doseAr: '2 مرة × 2–3 مجموعات' },
    { area: 'grip', whyAr: 'ساعد باين، وسحبك مايقفش عشان إيدك سابت الأول.', doseAr: '2 مرة × 2–3 مجموعات' },
    { area: 'adductors', whyAr: 'بتملا الفخد من جوه وبتكبّر شكل الرجل من قدّام.', doseAr: '1–2 مرة × 3 مجموعات' },
    { area: 'core', whyAr: 'وسط ثابت بيخليك تتقّل في الأساسيات، والجوانب بتحدد الشكل.', doseAr: '2 مرة × 2–3 مجموعات' },
    { area: 'tibialis', whyAr: 'بيكمّل شكل الساق من قدّام ويوازن شغل السمانة.', doseAr: '1–2 مرة × 2–3 مجموعات' },
    { area: 'hip_flexors', whyAr: 'مرونتها بتفتحلك مدى أحسن في اللانجز والـ Split Squat.', doseAr: '1–2 مرة × 2 مجموعة، واستريتش' },
  ],
  crossfit: [
    { area: 'grip', whyAr: 'العقلة والبار والـ Kettlebell في نفس الـ WOD: المسكة غالباً أول حاجة بتقف.', doseAr: '2 مرة × 2–3 مجموعات' },
    { area: 'shoulder_back', whyAr: 'توازن للكتف مع الـ Kipping والرفع فوق الراس الكتير.', doseAr: '2–3 مرات × 2–3 مجموعات' },
    { area: 'soleus', whyAr: 'الجري والـ Double Unders بيشيلوا على السمانة العميقة آلاف المرات.', doseAr: '2 مرة × 2–3 مجموعات' },
    { area: 'tibialis', whyAr: 'بيمتص نزولك في النط والجري، وبيتنسي وسط شغل السمانة.', doseAr: '2 مرة × 2–3 مجموعات' },
    { area: 'core', whyAr: 'جذع ثابت وانت تعبان هو الفرق بين عدة نضيفة وعدة بضهرك.', doseAr: '2–3 مرات × 2–3 مجموعات' },
    { area: 'hip_flexors', whyAr: 'شغل كتير في الـ Toes-to-Bar والجري والـ Sit-ups. قوّيها وفكّها.', doseAr: '1–2 مرة × 2 مجموعة، واستريتش' },
    { area: 'adductors', whyAr: 'تثبيت الركبة في الاستلام من تحت وتغيير الاتجاه.', doseAr: '1–2 مرة × 2 مجموعة' },
    { area: 'neck', whyAr: 'ثبات للراس في الحركات السريعة.', doseAr: '1 مرة × 2 مجموعة خفيفة' },
  ],
  hybrid: [
    { area: 'soleus', whyAr: 'أكتر عضلة شغالة في الجري. قوتها بتشيل حمل كبير عن الساق والـ Achilles.', doseAr: '2–3 مرات × 3 مجموعات' },
    { area: 'tibialis', whyAr: 'بيرفع القدم ويهدّي الخبطة مع كل خطوة، خصوصاً لو بتزود الكيلوهات.', doseAr: '2 مرة × 2–3 مجموعات' },
    { area: 'adductors', whyAr: 'بتثبّت الحوض وانت على رجل واحدة، ودي كل خطوة في الجري.', doseAr: '1–2 مرة × 2–3 مجموعات' },
    { area: 'hip_flexors', whyAr: 'بترفع الركبة في كل خطوة، وبتقصر من القعدة والجري مع بعض.', doseAr: '1–2 مرة × 2 مجموعة، واستريتش' },
    { area: 'core', whyAr: 'جذع ثابت في آخر الجري وتحت البار، من غير ما تزوّد تعب كبير.', doseAr: '2 مرة × 2–3 مجموعات' },
    { area: 'shoulder_back', whyAr: 'قامة مفرودة في الجري وكتف متوازن مع شغل الزق.', doseAr: '2 مرة × 2–3 مجموعات' },
    { area: 'grip', whyAr: 'مسكة تستحمل السحب والشيل حتى وانت مرهق.', doseAr: '1–2 مرة × 2 مجموعة' },
    { area: 'neck', whyAr: 'بتشيل الراس مرتاح في المسافات الطويلة.', doseAr: '1 مرة × 2 مجموعة خفيفة' },
  ],
};
