import { BatteryLow, CalendarClock } from 'lucide-react';
import type { VolumeReport } from '../../../engine/volumeEngine.ts';
import { formatDay } from '../../../utils/dates.ts';

const SHOWN = 2;

/** Cautions about load, always with a way out. Renders nothing when all is well. */
export function Alerts({ report }: { report: VolumeReport }) {
  const { deload, overlaps } = report;
  if (!deload && overlaps.length === 0) return null;
  return (
    <section aria-label="تنبيهات الحمل" className="space-y-2">
      {deload && (
        <div data-deload={deload.kind} className="flex gap-2.5 rounded-2xl border border-caution/40 bg-caution/10 p-3">
          <BatteryLow aria-hidden className="mt-0.5 size-5 shrink-0 text-caution" />
          <p className="leading-relaxed">{deload.textAr}</p>
        </div>
      )}
      {overlaps.slice(0, SHOWN).map(({ fromDate, toDate, textAr, fixAr }) => (
        <div
          key={`${fromDate} ${toDate}`}
          data-overlap={`${fromDate} ${toDate}`}
          className="flex gap-2.5 rounded-2xl border border-caution/40 bg-caution/10 p-3"
        >
          <CalendarClock aria-hidden className="mt-0.5 size-5 shrink-0 text-caution" />
          <div className="min-w-0 leading-relaxed">
            <h3 className="font-semibold">
              {fromDate === toDate
                ? `تمرينتين يوم ${formatDay(toDate)}`
                : `يومين ورا بعض: ${formatDay(fromDate)} و${formatDay(toDate)}`}
            </h3>
            <p>{textAr}</p>
            <p className="mt-1 text-ink-muted">{fixAr}</p>
          </div>
        </div>
      ))}
      {overlaps.length > SHOWN && (
        <p className="px-1 text-sm text-ink-muted tabular-nums">وفي {overlaps.length - SHOWN} زيهم في نفس الفترة.</p>
      )}
    </section>
  );
}
