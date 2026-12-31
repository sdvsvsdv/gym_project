import { ChartNoAxesCombined, Layers, Target } from 'lucide-react';
import { PageIntro } from '../../components/PageIntro.tsx';
import { PreviewCard } from '../../components/PreviewCard.tsx';

/** Placeholder until tasks 2.1 and 2.2. */
export function ProgramsPage() {
  return (
    <>
      <PageIntro>جدولك الأسبوعي هيتبني هنا على هدفك وعدد أيامك.</PageIntro>
      <div className="space-y-3">
        <PreviewCard icon={Layers} title="ميكس الأهداف">
          <p>اخلط Powerlifting مع Hypertrophy و CrossFit بالنسبة اللي تناسبك.</p>
        </PreviewCard>
        <PreviewCard icon={ChartNoAxesCombined} title="بلوك القوة">
          <p>أوزان محسوبة من الـ&nbsp;1RM، من أول التجميع لحد الـ&nbsp;Peaking والـ&nbsp;Deload.</p>
        </PreviewCard>
        <PreviewCard icon={Target} title="نقطة الوقوف">
          <p>قول لنا الرفعة بتقف منك فين، ونختارلك التمرين اللي يقويها.</p>
        </PreviewCard>
      </div>
    </>
  );
}
