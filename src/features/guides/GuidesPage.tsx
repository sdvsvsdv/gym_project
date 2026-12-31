import { FlaskConical, HeartPulse, PersonStanding, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EQUIPMENT_PATH, equipmentPath, MINOR_MUSCLES_PATH, PAIN_GUIDE_PATH, TWEAKS_PATH } from '../../app/navigation.ts';
import { PageIntro } from '../../components/PageIntro.tsx';
import { BIG3_LABELS } from '../../config/profileOptions.ts';
import { LibraryLinkCard } from '../exercises/components/LibraryLinkCard.tsx';
import { StretchesLinkCard } from '../stretches/StretchesLinkCard.tsx';
import { GuideLinkCard } from './components.tsx';
import { usePainHistory } from './painReportStore.ts';
import { BELT_LIFTS } from './visual/beltLifts.ts';

/** Open pain reports. Red only when one of them is a red flag. */
function PainBadge() {
  const open = usePainHistory()?.filter(({ resolved }) => !resolved) ?? [];
  if (open.length === 0) return null;
  const isRedFlag = open.some((report) => report.isRedFlag);
  return (
    <span
      data-pain-badge={open.length}
      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
        isRedFlag ? 'border-danger/60 bg-danger/10 text-danger' : 'border-caution/60 bg-caution/10 text-caution'
      }`}
    >
      بلاغات مفتوحة: {open.length}
    </span>
  );
}

/** Landing of the guides tab. */
export function GuidesPage() {
  return (
    <>
      <PageIntro>شرح سريع للمعدات والعضلات المنسية، وتتصرف إزاي لو حاجة وجعتك.</PageIntro>
      <div className="space-y-3">
        <div className="space-y-2">
          <GuideLinkCard to={EQUIPMENT_PATH} icon={Shield} title="دليل المعدات">
            الحزام والسترابس والأربطة والأحذية: مقاسك إيه، وتلبسهم إمتى وإزاي.
          </GuideLinkCard>
          <div className="rounded-2xl border border-accent/40 bg-accent/10 p-3">
            <h2 id="belt-shortcut" className="mb-2 px-1 font-semibold">
              مكان الحزام في
            </h2>
            <ul aria-labelledby="belt-shortcut" className="grid grid-cols-3 gap-2">
              {BELT_LIFTS.map((lift) => (
                <li key={lift}>
                  <Link
                    to={equipmentPath('belt', lift)}
                    data-belt-shortcut={lift}
                    className="grid min-h-11 place-items-center rounded-xl border border-accent/40 bg-canvas px-1 text-center text-sm font-semibold active:bg-accent/20"
                  >
                    {BIG3_LABELS[lift]}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <GuideLinkCard to={MINOR_MUSCLES_PATH} icon={PersonStanding} title="العضلات الفرعية والمنسية">
          الرقبة والساق والكتف الخلفي وغيرهم، حسب نوع تمرينك.
        </GuideLinkCard>
        <GuideLinkCard to={PAIN_GUIDE_PATH} icon={HeartPulse} title="أوجاع الجيم وعلامات الخطر" badge={<PainBadge />}>
          تفرّق بين الشد العادي والعلامات اللي لازم توقف عندها.
        </GuideLinkCard>
        <LibraryLinkCard>شرح كل تمرينة خطوة خطوة بالرسم، ومعاها الغلطات المشهورة.</LibraryLinkCard>
        <StretchesLinkCard />
        <Link
          to={TWEAKS_PATH}
          className="flex min-h-11 items-center justify-center gap-2 text-sm font-medium text-ink-muted active:text-ink"
        >
          <FlaskConical aria-hidden className="size-4" />
          معمل التريكات
        </Link>
      </div>
    </>
  );
}
