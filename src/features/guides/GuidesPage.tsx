import { HeartPulse, PersonStanding, Shield } from 'lucide-react';
import { PageIntro } from '../../components/PageIntro.tsx';
import { PreviewCard } from '../../components/PreviewCard.tsx';
import { LibraryLinkCard } from '../exercises/components/LibraryLinkCard.tsx';
import { StretchesLinkCard } from '../stretches/StretchesLinkCard.tsx';

/** Placeholder until task 2.3, apart from the two link cards. */
export function GuidesPage() {
  return (
    <>
      <PageIntro>شرح سريع للمعدات والعضلات المنسية، وتتصرف إزاي لو حاجة وجعتك.</PageIntro>
      <div className="space-y-3">
        <LibraryLinkCard>شرح كل تمرينة خطوة خطوة بالرسم، ومعاها الغلطات المشهورة.</LibraryLinkCard>
        <StretchesLinkCard />
        <PreviewCard icon={Shield} title="المعدات">
          <p>الحزام والـ&nbsp;Straps والـ&nbsp;Knee Sleeves: مقاسك إيه، وتلبسهم إمتى وإزاي.</p>
        </PreviewCard>
        <PreviewCard icon={PersonStanding} title="العضلات المنسية">
          <p>الرقبة والـ&nbsp;Tibialis والـ&nbsp;Rotator Cuff وغيرهم، حسب هدفك.</p>
        </PreviewCard>
        <PreviewCard icon={HeartPulse} title="حاسس بوجع؟">
          <p>هنفرّق بين الشد العادي والعلامات اللي لازم توقف عندها وتروح لدكتور.</p>
        </PreviewCard>
      </div>
    </>
  );
}
