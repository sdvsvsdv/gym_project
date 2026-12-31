import { Cookie, Pill, SearchCheck, Wallet } from 'lucide-react';
import { PageIntro } from '../../components/PageIntro.tsx';
import { PreviewCard } from '../../components/PreviewCard.tsx';

/** Placeholder until tasks 2.4 and 2.7. */
export function NutritionPage() {
  return (
    <>
      <PageIntro>اعرف إيه اللي يستاهل فلوسك من المكملات، وإيه اللي تقدر تستغنى عنه.</PageIntro>
      <div className="space-y-3">
        <PreviewCard icon={Pill} title="جدول المكملات">
          <p>الجرعة والميعاد، وعلامة صح كل يوم.</p>
        </PreviewCard>
        <PreviewCard icon={Wallet} title="الميزانية">
          <p>ترتيب المكملات حسب فايدتها ليك وميزانيتك في الشهر.</p>
        </PreviewCard>
        <PreviewCard icon={Cookie} title="الفتات">
          <p>سجل الصوصات ومشروبات الطاقة بضغطتين، وشوف مجموع السكر والكافيين.</p>
        </PreviewCard>
        <PreviewCard icon={SearchCheck} title="الكلام ده بجد؟">
          <p>اسأل عن أي مكمل واعرف الدليل العلمي عليه قوي ولا ضعيف.</p>
        </PreviewCard>
      </div>
    </>
  );
}
