import { CircleAlert } from 'lucide-react';
import { PAIN_AREA_LABELS } from '../../../config/exerciseLabels.ts';
import type { JointLoad } from '../../../engine/volumeEngine.ts';
import { formatDay } from '../../../utils/dates.ts';
import { JOINT_LEVEL_LABELS, SYMPTOM_LABELS } from '../labels.ts';

const LEVEL_BARS = { low: 'bg-accent/65', moderate: 'bg-accent', high: 'bg-caution' };

function PainNote({ report }: { report: NonNullable<JointLoad['painReport']> }) {
  const what = `${SYMPTOM_LABELS[report.symptomType]} (${report.severity} من 5) يوم ${formatDay(report.date)}`;
  // The only red on this screen: TRAINING_RULES.md section 9.
  if (report.isRedFlag) {
    return (
      <p data-pain="red-flag" className="mt-2 flex gap-2 rounded-xl border border-danger/50 bg-danger/10 p-2.5 text-sm leading-relaxed">
        <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-danger" />
        <span>
          سجّلت {what}. وقّف أي تمرينة بتضايق المكان ده، واكشف عند دكتور أو أخصائي علاج طبيعي قبل ما ترجعلها.
        </span>
      </p>
    );
  }
  return (
    <p data-pain="mild" className="mt-1.5 text-sm leading-relaxed text-ink-muted">
      سجّلت {what}. راقبه وخفف لو رجع، ولو زاد أو طوّل اكشف.
    </p>
  );
}

/** Weekly stress on each joint, next to what the user reported about it. Never a diagnosis. */
export function JointCards({ joints }: { joints: readonly JointLoad[] }) {
  if (joints.length === 0) return null;
  return (
    <section aria-labelledby="joints-title" className="rounded-2xl border border-line bg-surface p-4">
      <h2 id="joints-title" className="text-lg font-semibold">
        الضغط على المفاصل
      </h2>
      <ul className="mt-2 space-y-3">
        {joints.map(({ joint, score, highFrom, level, painReport }) => (
          <li key={joint} data-joint={joint}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-medium">{PAIN_AREA_LABELS[joint]}</span>
              <span className="text-sm tabular-nums">
                <span className={level === 'high' ? 'text-caution' : 'text-ink-muted'}>
                  {JOINT_LEVEL_LABELS[level]}
                </span>{' '}
                <span className="font-semibold">{score}</span>
              </span>
            </div>
            <div aria-hidden className="mt-1 h-2 overflow-hidden rounded-sm bg-canvas">
              <div
                style={{ width: `${Math.min(100, (score / highFrom) * 100)}%` }}
                className={`h-full rounded-sm ${LEVEL_BARS[level]}`}
              />
            </div>
            {painReport && <PainNote report={painReport} />}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm leading-relaxed text-ink-muted">الشريط المليان يعني الحمل وصل لحد «عالي». ده تقدير، مش تشخيص.</p>
    </section>
  );
}
