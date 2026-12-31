import { ArrowLeftRight, SlidersHorizontal, SquarePen, Timer } from 'lucide-react';
import { PageIntro } from '../../components/PageIntro.tsx';
import { PreviewCard } from '../../components/PreviewCard.tsx';
import { LibraryLinkCard } from '../exercises/components/LibraryLinkCard.tsx';

/** Placeholder until tasks 1.3 to 1.5. */
export function WorkoutPage() {
  return (
    <>
      <PageIntro>من هنا هتبدأ التمرينة وتسجل كل مجموعة، حتى لو الجيم مفيهوش شبكة.</PageIntro>
      <div className="space-y-3">
        <LibraryLinkCard>تكنيك وزوايا وبدايل لكل تمرينة، وضيف تمارينك من أي فيديو عجبك.</LibraryLinkCard>
        <PreviewCard icon={SquarePen} title="تسجيل المجموعات">
          <p>الوزن والعدات والـ&nbsp;RPE بأقل عدد ضغطات، والـ&nbsp;e1RM بيتحسب لوحده.</p>
        </PreviewCard>
        <PreviewCard icon={Timer} title="تايمر الراحة">
          <p>بيبدأ مع نهاية المجموعة، وينبهك لما وقتك يخلص.</p>
        </PreviewCard>
        <PreviewCard icon={ArrowLeftRight} title="بدّل التمرين">
          <p>الجهاز زحمة؟ هنرشحلك بديل بيشغل نفس العضلات.</p>
        </PreviewCard>
        <PreviewCard icon={SlidersHorizontal} title="تريكات التكنيك">
          <p>جرّب تعديل واحد كل مرة، وثبّت الوقفة والمسكة اللي ريّحتك.</p>
        </PreviewCard>
      </div>
    </>
  );
}
