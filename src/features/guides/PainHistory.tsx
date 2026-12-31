import { CircleAlert } from 'lucide-react';
import { useState } from 'react';
import { ConfirmSheet } from '../../components/Sheet.tsx';
import { PAIN_AREA_LABELS } from '../../config/exerciseLabels.ts';
import { useExercises } from '../../db/exerciseStore.ts';
import type { PainReport } from '../../db/types.ts';
import { formatDay } from '../../utils/dates.ts';
import { isolateLatin } from '../../utils/text.ts';
import { SYMPTOM_LABELS } from '../volume/labels.ts';
import { deletePainReport, setPainResolved, usePainHistory } from './painReportStore.ts';

const BUTTON = 'min-h-11 flex-1 rounded-xl border border-line px-3 text-sm font-semibold active:bg-surface-raised';

type Pending = { report: PainReport; action: 'resolve' | 'delete' };

/** Everything the user reported while training. Written there, closed or removed here. */
export function PainHistory() {
  const reports = usePainHistory();
  const exercises = useExercises((state) => state.exercises);
  const [pending, setPending] = useState<Pending>();
  const [failed, setFailed] = useState(false);

  const run = (write: Promise<unknown>) => {
    setFailed(false);
    write.catch((error: unknown) => {
      console.warn(error);
      setFailed(true);
    });
  };

  if (!reports) return null;
  return (
    <section aria-labelledby="pain-history-title" data-section="history">
      <h2 id="pain-history-title" className="mb-2 text-lg font-bold">
        سجل بلاغات الوجع بتاعتك
      </h2>
      {failed && (
        <p role="alert" className="mb-2 leading-relaxed">
          آخر حاجة عملتها ماتحفظتش. جرّب تاني.
        </p>
      )}
      {reports.length === 0 ? (
        <p className="leading-relaxed text-ink-muted">
          مفيش بلاغات. لو حاجة وجعتك وانت بتتمرن، دوس «حاسس بوجع» في التمرينة وهتلاقيها هنا.
        </p>
      ) : (
        <ul className="space-y-2">
          {reports.map((report) => {
            const { id, area, symptomType, severity, date, isRedFlag, relatedExerciseId, actionTakenAr, resolved } = report;
            const alarming = isRedFlag && !resolved;
            const exercise = exercises.find((option) => option.id === relatedExerciseId);
            return (
              <li
                key={id}
                data-report={id}
                data-resolved={resolved === true}
                className={`rounded-2xl border bg-surface p-4 ${alarming ? 'border-danger/60' : 'border-line'}`}
              >
                <p className="flex items-center gap-2 font-semibold">
                  {alarming && <CircleAlert aria-hidden className="size-5 shrink-0 text-danger" />}
                  <span className="min-w-0 flex-1">
                    {PAIN_AREA_LABELS[area]}: {SYMPTOM_LABELS[symptomType]}
                  </span>
                  <span className={`text-sm font-medium ${alarming ? 'text-danger' : 'text-ink-muted'}`}>
                    {resolved ? 'راح' : isRedFlag ? 'علامة خطر' : 'لسه مفتوح'}
                  </span>
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink-muted tabular-nums">
                  {formatDay(date)} · الشدة {severity} من 5{exercise && ` · ${isolateLatin(exercise.nameAr)}`}
                  {actionTakenAr && ` · ${actionTakenAr}`}
                </p>
                {alarming && (
                  <p className="mt-1.5 text-sm leading-relaxed">
                    ماترجعش للتمرينة اللي بتوجعك قبل ما يروح تماماً، ولو مستمر اكشف عند دكتور أو أخصائي علاج طبيعي.
                  </p>
                )}
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    className={BUTTON}
                    onClick={() =>
                      resolved
                        ? run(setPainResolved(id, false))
                        : isRedFlag
                          ? setPending({ report, action: 'resolve' })
                          : run(setPainResolved(id, true))
                    }
                  >
                    {resolved ? 'رجع تاني' : 'الوجع راح'}
                  </button>
                  <button type="button" className={BUTTON} onClick={() => setPending({ report, action: 'delete' })}>
                    امسح البلاغ
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {pending?.action === 'resolve' && (
        <ConfirmSheet
          title="الوجع راح تماماً؟"
          confirmLabel="أيوه، راح"
          cancelLabel="لسه"
          onConfirm={() => run(setPainResolved(pending.report.id, true))}
          onClose={() => setPending(undefined)}
        >
          دي كانت علامة خطر. لو لسه حاسس بيها أو ماكشفتش عليها، سيب البلاغ مفتوح. لو في تمرينة شغالة واقفة بسببه، هتتفتح
          تاني.
        </ConfirmSheet>
      )}
      {pending?.action === 'delete' && (
        <ConfirmSheet
          title="تمسح البلاغ ده؟"
          confirmLabel="امسحه"
          cancelLabel="سيبه"
          onConfirm={() => run(deletePainReport(pending.report))}
          onClose={() => setPending(undefined)}
        >
          هيتمسح من سجلك نهائي. لو الوجع راح بس، دوس «الوجع راح» عشان يفضل في تاريخك.
          {pending.report.isRedFlag && ' ولو كان موقّف تمرينة شغالة، هتتفتح تاني.'}
        </ConfirmSheet>
      )}
    </section>
  );
}
