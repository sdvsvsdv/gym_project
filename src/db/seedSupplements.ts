import { evaluateSupplementROI, monthlyCost } from '../engine/nutritionEngine.ts';
import { BUILT_IN_TIMING } from '../engine/supplementSchedule.ts';
import type { Discipline, SupplementItem } from './types.ts';

type Fit = [powerlifting: number, bodybuilding: number, crossfit: number, hybrid: number];

type Seed = Pick<
  SupplementItem,
  | 'id' | 'nameEn' | 'nameAr' | 'category' | 'doseText' | 'timingAr' | 'evidenceGrade' | 'reasonAr'
  | 'packServings' | 'weeklyServings' | 'caffeineMg' | 'isNeedBased' | 'foodFirstAr' | 'cautionAr' | 'notesAr'
> & {
  /** Rough EGP price of one pack. The screen labels it as an estimate until the user edits it. */
  price: number;
  fit: Fit;
};

// Doses are the common ranges on labels and in sports nutrition guidance. Written `من 3 لـ 5g`,
// because a dash flips the two numbers inside a right-to-left text field. Evidence is about training results.
const CATALOG: readonly Seed[] = [
  {
    id: 'creatine', nameEn: 'Creatine Monohydrate', nameAr: 'كرياتين مونوهيدرات',
    category: 'performance', evidenceGrade: 'strong', fit: [1, 1, 1, 1],
    doseText: 'من 3 لـ 5g كل يوم', timingAr: 'أي وقت يناسبك. المهم كل يوم، حتى يوم الراحة',
    price: 900, packServings: 60, weeklyServings: 7,
    reasonAr: 'أكتر مكمل عليه دليل للقوة والعدّات والحجم، وسعره معقول.',
    foodFirstAr: 'اللحمة والسمك فيهم كرياتين، بس صعب توصل للجرعة منهم لوحدهم.',
    cautionAr: 'اشرب مية كفاية. لو عندك مشكلة في الكلى، اسأل دكتورك الأول.',
    notesAr: 'ممكن الميزان يزيد كيلو أو اتنين مية جوه العضلة في الأول. ده طبيعي.',
  },
  {
    id: 'whey', nameEn: 'Whey Protein', nameAr: 'واي بروتين',
    category: 'recovery', evidenceGrade: 'strong', fit: [0.85, 0.92, 0.8, 0.85],
    doseText: 'سكوب واحد (25g بروتين)', timingAr: 'وقت ما يكون أكلك ناقص بروتين. بعد التمرين مريح مش إجباري',
    price: 4000, packServings: 66, weeklyServings: 7,
    reasonAr: 'طريقة سهلة تكمل بيها بروتين يومك، مش أحسن من الأكل نفسه.',
    foodFirstAr: '4 بيضات، أو علبة تونة، أو صدر فراخ صغير بيدوك نفس البروتين تقريباً.',
    cautionAr: 'لو اللاكتوز بيتعبك، جرّب Isolate. لو عندك حساسية لبن أو مشكلة في الكلى، اسأل دكتورك.',
  },
  {
    id: 'caffeine', nameEn: 'Caffeine', nameAr: 'كافيين (أقراص أو قهوة)',
    category: 'performance', evidenceGrade: 'strong', fit: [0.75, 0.65, 0.75, 0.8],
    doseText: 'من 100 لـ 200mg قبل التمرين', timingAr: 'قبل التمرين بـ 45 دقيقة، وقبل نومك بـ 8 ساعات على الأقل',
    price: 500, packServings: 100, weeklyServings: 4, caffeineMg: 200,
    reasonAr: 'بيقلل إحساسك بالمجهود ويزود التركيز في اليوم التقيل.',
    foodFirstAr: 'فنجانين قهوة سادة بيعملوا نفس الشغل بتمن أقل.',
    cautionAr: 'ابدأ بجرعة صغيرة. لو عندك ضغط أو ضربات قلب مش منتظمة أو قلق، أو في حمل، اسأل دكتورك الأول.',
    notesAr: 'القرص عادةً 200mg. ماتجمعوش مع بري وركاوت أو مشروب طاقة.',
  },
  {
    id: 'electrolytes', nameEn: 'Electrolytes', nameAr: 'أملاح وإلكتروليتس',
    category: 'hydration', evidenceGrade: 'moderate', fit: [0.3, 0.3, 0.8, 0.8],
    doseText: 'قرص أو كيس على 500ml مية', timingAr: 'في التمرين الطويل أو الحر، أو لما تعرق كتير',
    price: 200, packServings: 20, weeklyServings: 3,
    reasonAr: 'بيعوّض الصوديوم اللي بيروح في العرق. في تمرين قصير مش هتحس بفرق.',
    foodFirstAr: 'رشة ملح على الأكل مع موزة ومية كفاية.',
    cautionAr: 'فيها صوديوم. لو عندك ضغط أو مشكلة في القلب أو الكلى، اسأل دكتورك.',
  },
  {
    id: 'omega_3', nameEn: 'Omega-3 (Fish Oil)', nameAr: 'أوميجا 3',
    category: 'health', evidenceGrade: 'moderate', fit: [0.4, 0.4, 0.5, 0.5],
    doseText: 'من 1 لـ 2g زيت سمك (بص على EPA + DHA)', timingAr: 'مع وجبة فيها دهون',
    price: 500, packServings: 30, weeklyServings: 7,
    reasonAr: 'للصحة العامة لو أكلك قليل السمك، ومش بيبني عضل لوحده.',
    foodFirstAr: 'سردين أو ماكريل أو سلمون مرتين في الأسبوع.',
    cautionAr: 'لو بتاخد أدوية سيولة أو داخل عملية، اسأل دكتورك الأول.',
  },
  {
    id: 'vitamin_d3', nameEn: 'Vitamin D3', nameAr: 'فيتامين د3',
    category: 'health', evidenceGrade: 'moderate', isNeedBased: true, fit: [0.5, 0.5, 0.5, 0.5],
    doseText: 'من 1000 لـ 2000 IU في اليوم', timingAr: 'مع وجبة فيها دهون',
    price: 350, packServings: 90, weeklyServings: 7,
    reasonAr: 'بيفرق لو عندك نقص. تحليل دم بسيط بيقولك محتاجه ولا لأ.',
    foodFirstAr: 'شمس معقولة مع البيض والسمك الدهني.',
    cautionAr: 'الجرعات العالية بتتراكم في الجسم. ماتعديش اللي على العلبة من غير تحليل ودكتور.',
  },
  {
    id: 'magnesium', nameEn: 'Magnesium Glycinate', nameAr: 'ماغنسيوم جليسينات',
    category: 'recovery', evidenceGrade: 'moderate', isNeedBased: true, fit: [0.4, 0.4, 0.5, 0.5],
    doseText: 'من 200 لـ 350mg ماغنسيوم', timingAr: 'بالليل مع العشا',
    price: 600, packServings: 30, weeklyServings: 7,
    reasonAr: 'مفيد لو أكلك ناقص ماغنسيوم. لو مش ناقص، غالباً مش هتحس بفرق.',
    foodFirstAr: 'مكسرات وبقوليات وسبانخ وكاكاو.',
    cautionAr: 'ممكن يلين البطن. لو عندك مشكلة في الكلى أو بتاخد مضاد حيوي، اسأل دكتورك.',
  },
  {
    id: 'multivitamin', nameEn: 'Multivitamin', nameAr: 'مالتي فيتامين',
    category: 'health', evidenceGrade: 'moderate', isNeedBased: true, fit: [0.25, 0.25, 0.3, 0.3],
    doseText: 'قرص واحد', timingAr: 'مع الفطار أو الغدا',
    price: 300, packServings: 30, weeklyServings: 7,
    reasonAr: 'بيسد نقص بسيط لو بتنشّف جامد أو أكلك محدود، ومش بيزود أداءك.',
    foodFirstAr: 'خضار وفاكهة ألوانهم مختلفة كل يوم.',
    cautionAr: 'ماتجمعوش مع فيتامينات منفصلة من غير ما تحسب الجرعة الكلية.',
  },
  {
    id: 'zinc', nameEn: 'Zinc', nameAr: 'زنك',
    category: 'health', evidenceGrade: 'moderate', isNeedBased: true, fit: [0.25, 0.25, 0.25, 0.25],
    doseText: 'من 10 لـ 15mg في اليوم', timingAr: 'مع الأكل عشان مايقلبش معدتك',
    price: 200, packServings: 60, weeklyServings: 7,
    reasonAr: 'مفيد لو عندك نقص بس، ومش بيرفع التستوستيرون عند حد مستواه طبيعي.',
    foodFirstAr: 'لحمة حمرا وكبدة وبيض ولب قرع.',
    cautionAr: 'جرعات عالية لفترة طويلة بتقلل النحاس. وابعده عن المضاد الحيوي بكام ساعة.',
  },
  {
    id: 'pre_workout', nameEn: 'Pre-Workout Blend', nameAr: 'بري وركاوت',
    category: 'performance', evidenceGrade: 'moderate', fit: [0.5, 0.5, 0.55, 0.5],
    doseText: 'سكوب واحد (ابدأ بنص سكوب)', timingAr: 'قبل التمرين بـ 30 دقيقة، وقبل نومك بـ 8 ساعات على الأقل',
    price: 1500, packServings: 30, weeklyServings: 4, caffeineMg: 200,
    reasonAr: 'أغلب مفعوله من الكافيين اللي فيه، فانت بتدفع زيادة في الطعم والخلطة.',
    foodFirstAr: 'قهوة سادة وموزة قبل التمرين.',
    cautionAr: 'راجع الكافيين على العلبة لأنه بيختلف كتير. لو عندك ضغط أو مشكلة في القلب، اسأل دكتورك الأول.',
    notesAr: 'التنميل في الجلد من الـ Beta-Alanine ومش دليل إن المنتج قوي.',
  },
  {
    id: 'citrulline', nameEn: 'Citrulline Malate', nameAr: 'سيترولين ماليت',
    category: 'performance', evidenceGrade: 'moderate', fit: [0.25, 0.55, 0.65, 0.55],
    doseText: 'من 6 لـ 8g', timingAr: 'قبل التمرين بـ 45 دقيقة',
    price: 1300, packServings: 40, weeklyServings: 4,
    reasonAr: 'ممكن يزودك عدّة أو اتنين في المجموعات الطويلة. الفرق صغير.',
    foodFirstAr: 'البطيخ فيه سيترولين، بس بكمية أقل بكتير من الجرعة.',
    cautionAr: 'لو بتاخد دوا ضغط أو أدوية نيترات، اسأل دكتورك الأول.',
  },
  {
    id: 'beta_alanine', nameEn: 'Beta-Alanine', nameAr: 'بيتا ألانين',
    category: 'performance', evidenceGrade: 'moderate', fit: [0.15, 0.4, 0.9, 0.8],
    doseText: '3.2g كل يوم', timingAr: 'أي وقت. قسّمها على مرتين لو بتنمّل',
    price: 1200, packServings: 60, weeklyServings: 7,
    reasonAr: 'بيساعد في المجهود اللي بيطول من دقيقة لأربعة، مش في العدّات القليلة التقيلة.',
    foodFirstAr: 'نفَس أحسن بييجي من كونديشننج منتظم قبل أي مكمل.',
    cautionAr: 'التنميل في الوش والإيد شائع وبيروح لوحده.',
  },
  {
    id: 'bcaa_eaa', nameEn: 'BCAA / EAA', nameAr: 'أحماض أمينية',
    category: 'recovery', evidenceGrade: 'weak', fit: [0.15, 0.15, 0.2, 0.2],
    doseText: 'من 5 لـ 10g', timingAr: 'حوالين التمرين',
    price: 1100, packServings: 30, weeklyServings: 4,
    reasonAr: 'لو بتوصل لبروتين يومك من الأكل أو الواي، فهي موجودة فيهم أصلاً.',
    foodFirstAr: 'أي وجبة فيها فراخ أو بيض أو زبادي يوناني.',
  },
  {
    id: 'mass_gainer', nameEn: 'Mass Gainer', nameAr: 'ماس جينر',
    category: 'recovery', evidenceGrade: 'weak', fit: [0.3, 0.3, 0.1, 0.2],
    doseText: 'نص جرعة العلبة كبداية', timingAr: 'بين الوجبات لو مش قادر تاكل كفاية',
    price: 2200, packServings: 16, weeklyServings: 7,
    reasonAr: 'سعرات غالية وغالباً سكر كتير. الأكل بيعمل نفس الشغل بأقل.',
    foodFirstAr: 'اضرب لبن وشوفان وموزة وزبدة فول سوداني في الخلاط.',
    cautionAr: 'لو عندك سكر أو مقاومة أنسولين، اسأل دكتورك الأول.',
  },
  {
    id: 'collagen', nameEn: 'Collagen Peptides', nameAr: 'كولاجين',
    category: 'recovery', evidenceGrade: 'weak', fit: [0.25, 0.2, 0.25, 0.25],
    doseText: 'من 10 لـ 15g مع فيتامين سي', timingAr: 'قبل التمرين بـ 45 دقيقة',
    price: 1100, packServings: 30, weeklyServings: 7,
    reasonAr: 'فيه أبحاث أولية على الأوتار، بس لبناء العضل أضعف من أي بروتين كامل.',
    foodFirstAr: 'بروتين كفاية، وشوربة عضم مع فاكهة فيها فيتامين سي.',
    cautionAr: 'مصدره سمك أو بقر، فراجع العلبة لو عندك حساسية.',
  },
  {
    id: 'nac', nameEn: 'NAC (N-Acetyl Cysteine)', nameAr: 'أستيل سيستين (NAC)',
    category: 'experimental', evidenceGrade: 'weak', fit: [0.1, 0.1, 0.15, 0.15],
    doseText: 'زي ما دكتورك أو الصيدلي يحدد', timingAr: 'حسب سبب استخدامك ليه',
    price: 150, packServings: 20, weeklyServings: 7,
    reasonAr: 'أصله دوا بيدوّب البلغم ومش مكمل بناء عضل. فايدته في التمرين لسه مش مؤكدة.',
    foodFirstAr: 'نوم كفاية وخضار وفاكهة وبروتين لو هدفك الريكافري.',
    cautionAr: 'لو عندك ربو أو بتاخد نيتروجليسرين أو أدوية سيولة، ماتاخدوش من غير دكتور.',
    notesAr: 'قرر حسب هدفك الصحي مع دكتور، مش عشان إعلان.',
  },
];

const DISCIPLINE_ORDER: readonly Discipline[] = ['powerlifting', 'bodybuilding', 'crossfit', 'hybrid'];

/** Only for the stored snapshot. Screens score against the real profile. */
const NEUTRAL_PROFILE = {
  goalMix: { powerlifting: 25, bodybuilding: 25, crossfit: 25, hybrid: 25 },
  monthlySuppBudget: 0,
  currency: 'EGP',
} as const;

export const SEED_SUPPLEMENTS: readonly SupplementItem[] = CATALOG.map(({ price, fit, ...seed }) => {
  const timing = BUILT_IN_TIMING[seed.id]!;
  const item: SupplementItem = {
    ...seed,
    scheduleSlot: timing.slot,
    foodRule: timing.foodRule,
    timingTipAr: timing.tipAr,
    priceSource: 'estimate',
    packPrice: price,
    priceCurrency: 'EGP',
    isPriceEstimate: true,
    goalFit: Object.fromEntries(DISCIPLINE_ORDER.map((key, index) => [key, fit[index]])),
    isActiveInStack: false,
    monthlyCostEst: 0,
    roiScore: 0,
    roiVerdict: 'situational',
  };
  const { score, verdict } = evaluateSupplementROI(item, NEUTRAL_PROFILE);
  return { ...item, monthlyCostEst: monthlyCost(item, 'EGP') ?? 0, roiScore: score, roiVerdict: verdict };
});
