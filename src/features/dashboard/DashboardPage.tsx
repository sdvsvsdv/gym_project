import { Activity, CalendarCheck, Dumbbell, Flame, HeartPulse, Pill } from 'lucide-react';
import { PageIntro } from '../../components/PageIntro.tsx';
import { PreviewCard } from '../../components/PreviewCard.tsx';
import { PreviewChip } from '../../components/PreviewChip.tsx';

const CHECK_IN = ['اتمرنت', 'يوم راحة', 'فاتني', 'نشاط خفيف'];
const READINESS = ['النوم', 'الطاقة', 'وجع العضل'];
const SAMPLE_SETS = [
  { name: 'Back Squat', load: '100 kg × 5', effort: 'RPE 8' },
  { name: 'Romanian Deadlift', load: '80 kg × 8', effort: 'RPE 7' },
  { name: 'Leg Press', load: '160 kg × 12', effort: 'RPE 8' },
];

/** Placeholder until task 1.2. */
export function DashboardPage() {
  return (
    <>
      <PageIntro>أهلاً يا بطل! هنا هتلاقي يومك كله قدامك أول ما تفتح التطبيق.</PageIntro>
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
