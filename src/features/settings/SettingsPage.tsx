import { DatabaseBackup, KeyRound, UserRound } from 'lucide-react';
import { PageIntro } from '../../components/PageIntro.tsx';
import { PreviewCard } from '../../components/PreviewCard.tsx';

/** Placeholder until tasks 0.3 and 0.4. */
export function SettingsPage() {
  return (
    <>
      <PageIntro>بياناتك هتفضل على موبايلك، وانت اللي بتتحكم فيها من هنا.</PageIntro>
      <div className="space-y-3">
        <PreviewCard icon={UserRound} title="بروفايلك">
          <p>اسمك وهدفك وأيام تمرينك والأجهزة اللي عندك.</p>
        </PreviewCard>
        <PreviewCard icon={DatabaseBackup} title="نسخة احتياطية">
          <p>صدّر كل بياناتك في ملف واحد، ورجّعها على أي جهاز.</p>
        </PreviewCard>
        <PreviewCard icon={KeyRound} title="إعدادات الكوتش">
          <p>توصيل المساعد الذكي، والإدخال بالصوت.</p>
        </PreviewCard>
      </div>
    </>
  );
}
