import { KeyRound } from 'lucide-react';
import { PageIntro } from '../../components/PageIntro.tsx';
import { PreviewCard } from '../../components/PreviewCard.tsx';
import { DataBackupSection } from './DataBackupSection.tsx';
import { ProfileCard } from './ProfileCard.tsx';

export function SettingsPage() {
  return (
    <>
      <PageIntro>بياناتك محفوظة على جهازك بس، وانت اللي بتتحكم فيها من هنا.</PageIntro>
      <div className="space-y-3">
        <ProfileCard />
        <DataBackupSection />
        {/* Placeholder until task 2.5 */}
        <PreviewCard icon={KeyRound} title="إعدادات الكوتش">
          <p>توصيل المساعد الذكي، والإدخال بالصوت.</p>
        </PreviewCard>
      </div>
    </>
  );
}
