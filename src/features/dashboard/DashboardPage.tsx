import { Activity, CalendarCheck, Dumbbell, Flame, HeartPulse, Pill, Target } from 'lucide-react';
import { PageIntro } from '../../components/PageIntro.tsx';
import { PreviewCard } from '../../components/PreviewCard.tsx';
import { PreviewChip } from '../../components/PreviewChip.tsx';
import { describeMix } from '../../config/profileOptions.ts';
import { useProfile } from '../../db/profileStore.ts';

const CHECK_IN = ['اتمرنت', 'يوم راحة', 'فاتني', 'نشاط خفيف'];
const READINESS = ['النوم', 'الطاقة', 'وجع العضل'];
const SAMPLE_SETS = [
  { name: 'Back Squat', load: '100 kg × 5', effort: 'RPE 8' },
  { name: 'Romanian Deadlift', load: '80 kg × 8', effort: 'RPE 7' },
  { name: 'Leg Press', load: '160 kg × 12', effort: 'RPE 8' },
];

function Greeting() {
  const { status, profile } = useProfile();
  const name = <bdi className="wrap-anywhere">{profile?.nickname ?? 'بطل'}</bdi>;

  return (
    <>
      <PageIntro>
        {profile?.preferredTone === 'concise_pro' ? (
          <>أهلاً {name}. ده ملخص يومك.</>
        ) : (
          <>أهلاً يا {name}! هنا هتلاقي يومك كله قدامك أول ما تفتح التطبيق.</>
        )}
      </PageIntro>
      {profile && (
        <p className="mb-4 flex items-start gap-2 text-sm text-ink-muted tabular-nums">
          <Target aria-hidden className="size-5 shrink-0" />
          <bdi dir="ltr">{describeMix(profile.goalMix)}</bdi>
        </p>
      )}
      {status === 'unavailable' && (
        <p role="status" className="mb-4 rounded-2xl border border-line bg-surface-raised p-4 leading-relaxed">
          التطبيق شغال، بس المتصفح مانع الحفظ فمش هنفتكر بياناتك. لو فاتح تصفح خفي، افتحه من نافذة عادية.
        </p>
      )}
    </>
  );
}

/** Placeholder cards until task 1.2. */
export function DashboardPage() {
  return (
    <>
      <Greeting />
      <div className="space-y-3">
        <PreviewCard icon={CalendarCheck} title="تسجيل الحضور">
          <p>روحت الجيم النهارده ولا لأ؟</p>
          <div className="flex flex-wrap gap-2">
            {CHECK_IN.map((label) => (
              <PreviewChip key={label} label={label} />
            ))}
          </div>
        </PreviewCard>

        <PreviewCard icon={HeartPulse} title="حالتك النهارده">
          <dl className="grid grid-cols-3 gap-2 text-center">
            {READINESS.map((label) => (
              <div key={label} className="flex flex-col-reverse rounded-xl bg-surface-raised py-3">
                <dt className="text-sm">{label}</dt>
                <dd className="text-2xl font-bold text-ink tabular-nums">
                  <bdi dir="ltr">–/5</bdi>
                </dd>
              </div>
            ))}
          </dl>
        </PreviewCard>

        <PreviewCard icon={Dumbbell} title="تمرينة النهارده">
          <p>مثال لشكل التمرينة، مش أرقامك:</p>
          <ul className="divide-y divide-line">
            {SAMPLE_SETS.map(({ name, load, effort }) => (
              <li key={name} className="flex items-baseline justify-between gap-3 py-2.5">
                <bdi className="font-medium text-ink">{name}</bdi>
                <bdi dir="ltr" className="shrink-0 text-sm tabular-nums">
                  {load} · {effort}
                </bdi>
              </li>
            ))}
          </ul>
        </PreviewCard>

        <PreviewCard icon={Flame} title="الإحماء">
          <p>إحماء على مقاس تمرينتك، ومجموعات تدريجية محسوبة من وزن الشغل بتاعك.</p>
        </PreviewCard>

        <PreviewCard icon={Activity} title="حِمل الأسبوع">
          <p>كام مجموعة خدت كل عضلة، وجسمك محتاج راحة ولا لسه فيه طاقة.</p>
        </PreviewCard>

        <PreviewCard icon={Pill} title="مكملات النهارده">
          <p>جدول المكملات، وتسجيل سريع للفتات زي مشروبات الطاقة والصوصات.</p>
        </PreviewCard>
      </div>
    </>
  );
}
