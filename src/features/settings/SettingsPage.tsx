import { KeyRound, UserRound } from 'lucide-react';
import { PageIntro } from '../../components/PageIntro.tsx';
import { PreviewCard } from '../../components/PreviewCard.tsx';
import { DataBackupSection } from './DataBackupSection.tsx';

export function SettingsPage() {
  return (
    <>
      <PageIntro>بياناتك محفوظة على جهازك بس، وانت اللي بتتحكم فيها من هنا.</PageIntro>
      <div className="space-y-3">
        <DataBackupSection />
        {/* Placeholders until tasks 0.4 and 2.5 */}
        <PreviewCard icon={UserRound} title="بروفايلك">
          <p>اسمك وهدفك وأيام تمرينك والأجهزة اللي عندك.</p>
        </PreviewCard>
        <PreviewCard icon={KeyRound} title="إعدادات الكوتش">
          <p>توصيل المساعد الذكي، والإدخال بالصوت.</p>
        </PreviewCard>
      </div>
    </>
  );
}
