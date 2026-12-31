import type { Big3Family } from '../../../db/types.ts';

export const BELT_LIFTS: readonly Big3Family[] = ['squat', 'bench', 'deadlift'];

interface BeltAdvice {
  exerciseId: string;
  placementAr: string;
  tightnessAr: string;
  bracingAr: string;
  watchOutAr: string;
}

/** TRAINING_RULES.md, "Lifting Belt per Lift". */
export const BELT_ADVICE: Record<Big3Family, BeltAdvice> = {
  squat: {
    exerciseId: 'barbell_back_squat',
    placementAr: 'حوالين السرّة ومستوي، في النص بين آخر ضلع وعظمة الحوض.',
    tightnessAr: 'محكم: صباع واحد يدخل بالعافية، ويفضل مكان لنفس كامل.',
    bracingAr: 'نفس كبير وانت واقف، زق في الحزام 360°، وخلي ضلوعك فوق حوضك طول النزول والطلوع.',
    watchOutAr: 'لو بيقرص الحوض تحت، ارفعه سنة. لو بيخبط في الضلوع، نزّله سنة.',
  },
  bench: {
    exerciseId: 'bench_press',
    placementAr: 'أعلى شوية من الـ Squat: فوق السرّة ناحية آخر الضلوع، عشان مايضغطش على الحوض مع القوس.',
    tightnessAr: 'متوسط: أوسع من الـ Squat بخرم تقريباً، ومايمنعش القوس.',
    bracingAr: 'ثبّت لوح الكتف والقوس الأول، وبعدين خد نفسك وزق في الحزام ورجلك زاقة في الأرض.',
    watchOutAr: 'هنا الحزام اختياري وفايدته أقل من التمرينتين التانيين. لو بيكسر القوس، العب من غيره.',
  },
  deadlift: {
    exerciseId: 'conventional_deadlift',
    placementAr: 'أعلى من الـ Squat سنة، أو مايل لفوق من قدّام، عشان مايقرصش بطنك وحوضك وانت نازل للبار.',
    tightnessAr: 'أوسع خرم لخرمين من الـ Squat: كفك يدخل بالعافية وانت واقف مرتاح.',
    bracingAr: 'خد نفسك وانت واقف أو قبل ما تشد البار على طول، زق 360°، وجدد الشدة في كل عدة.',
    watchOutAr:
      'في الـ Conventional الجذع مايل أكتر فغالباً محتاج تعلّيه. في الـ Sumo الجذع أعدل، فممكن يمشي قريب من مكان الـ Squat.',
  },
};
