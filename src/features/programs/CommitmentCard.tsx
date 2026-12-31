import { PartyPopper } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { POWERLIFTING_PATH, systemPath } from '../../app/navigation.ts';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { Sheet } from '../../components/Sheet.tsx';
import { BIG3_LABELS } from '../../config/profileOptions.ts';
import { useProfile } from '../../db/profileStore.ts';
import type { TrainingProgram } from '../../db/types.ts';
import {
  evaluateCommitment,
  MAX_COMMITMENT,
  weeksLabel,
  type CommitmentReport,
} from '../../engine/powerliftingEngine.ts';
import type { WeightUnit } from '../../utils/numbers.ts';
import { useToday } from '../../utils/useToday.ts';
import { NumberStepper } from '../workout/components/NumberStepper.tsx';
import { UNIT_LABELS, weightText } from '../workout/format.ts';
import { useWorkouts } from '../workout/workoutStore.ts';
import { outlineButton, primaryButton } from './EditorShell.tsx';
import { setCommitment } from './programStore.ts';

export function useCommitment(program: TrainingProgram | undefined): CommitmentReport | undefined {
  const today = useToday();
  const profile = useProfile((state) => state.profile);
  const logs = useWorkouts((state) => state.logs);
  return useMemo(() => program && evaluateCommitment(program, profile, logs, today), [program, profile, logs, today]);
}

/** Arabic counting: تمرينة واحدة، تمرينتين، 3 تمرينات. */
export const sessionsLabel = (count: number) =>
  count === 0 ? 'لسه مفيش تمرينات' : count === 1 ? 'تمرينة واحدة' : count === 2 ? 'تمرينتين' : `${count} ${count <= 10 ? 'تمرينات' : 'تمرينة'}`;

/** Start against best so far, for each of the Big 3 with something to show. */
export function LiftDeltas({ report, unit }: { report: CommitmentReport; unit: WeightUnit }) {
  const known = report.lifts.filter(({ baselineKg, currentKg }) => baselineKg !== undefined || currentKg !== undefined);
  if (known.length === 0) return null;
  return (
    <div>
      <ul className="space-y-1 text-sm">
        {known.map(({ lift, baselineKg, currentKg, deltaKg }) => (
          <li key={lift} data-lift-delta={lift} className="flex flex-wrap items-baseline justify-between gap-x-3">
            <bdi className="font-medium">{BIG3_LABELS[lift]}</bdi>
            <span className="text-ink-muted tabular-nums">
              {baselineKg !== undefined && `البداية ${weightText(baselineKg, unit)}`}
              {currentKg !== undefined && ` · أحسن e1RM ${weightText(currentKg, unit)}`}{' '}
              {deltaKg !== undefined && deltaKg > 0 && (
                <bdi dir="ltr" className="font-semibold text-accent">
                  +{weightText(deltaKg, unit)}
                </bdi>
              )}
              {deltaKg !== undefined && deltaKg <= 0 && 'لسه بنبني'}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        الأرقام بالـ{UNIT_LABELS[unit]}. مجموعات الحجم والسرعة بتطلع e1RM أقل من قوتك الحقيقية.
      </p>
    </div>
  );
}

const CHOICES = [8, 12, 16, 20];

function LengthSheet({ program, report, onClose }: { program: TrainingProgram; report: CommitmentReport; onClose: () => void }) {
  const [weeks, setWeeks] = useState(program.commitmentWeeks ?? 12);
  return (
    <Sheet title="هتكمّل على البرنامج قد إيه؟" onClose={onClose}>
      {(close) => (
        <div className="space-y-4">
          <p className="leading-relaxed text-ink-muted">
            الأسابيع اللي فاتت محسوبة. معظم البرامج بتبان نتيجتها بعد 3–4 شهور التزام.
          </p>
          <div role="group" aria-label="مدة الالتزام" className="flex flex-wrap gap-2">
            {CHOICES.map((choice) => (
              <ChoiceChip key={choice} selected={weeks === choice} onClick={() => setWeeks(choice)} className="rounded-xl px-3">
                {weeksLabel(choice)}
              </ChoiceChip>
            ))}
          </div>
          <NumberStepper
            whole
            label="أو مدة مخصصة بالأسابيع"
            value={weeks}
            max={MAX_COMMITMENT}
            onType={setWeeks}
            onStep={(direction) => setWeeks(Math.min(MAX_COMMITMENT, Math.max(1, weeks + direction)))}
          />
          <button
            type="button"
            disabled={weeks < 1}
            onClick={() => {
              void setCommitment(program.id, weeks);
              close();
            }}
            className={`${primaryButton} w-full`}
          >
            اتفقنا
          </button>
          {report.status !== 'open' && (
            <button
              type="button"
              onClick={() => {
                void setCommitment(program.id, undefined);
                close();
              }}
              className="min-h-11 w-full text-sm font-medium text-ink-muted underline underline-offset-4"
            >
              شيل مدة الالتزام
            </button>
          )}
        </div>
      )}
    </Sheet>
  );
}

/** Weeks agreed on, weeks done and what changed since the start. Part of the active program's card. */
export function CommitmentCard({ program }: { program: TrainingProgram }) {
  const report = useCommitment(program)!;
  const unit = useProfile((state) => state.profile?.unit) ?? 'kg';
  const [adjusting, setAdjusting] = useState(false);
  const { status, agreedWeeks, currentWeek, remainingWeeks, progressPct, sessionsLoggedUnderProgram, adherenceHint } = report;

  return (
    <div data-commitment={status} className="mt-4 space-y-3 border-t border-line pt-3">
      {status === 'open' ? (
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 text-sm leading-relaxed">
            اتفق مع نفسك على مدة، ونتابع معاك أسبوع بأسبوع.
          </p>
          <button type="button" onClick={() => setAdjusting(true)} className={`${outlineButton} shrink-0`}>
            حدد مدة
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-semibold tabular-nums">
              الأسبوع {currentWeek} من {agreedWeeks}
            </h3>
            <span className="text-sm text-ink-muted tabular-nums">
              {status === 'complete' ? 'المدة خلصت' : `فاضل ${weeksLabel(remainingWeeks)}`}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="تقدمك في مدة الالتزام"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPct}
            className="h-2 overflow-hidden rounded-full bg-surface-raised"
          >
            <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(2, progressPct)}%` }} />
          </div>
          <p className="text-sm leading-relaxed">
            <span className="font-semibold">{sessionsLabel(sessionsLoggedUnderProgram)}.</span> {adherenceHint}
          </p>
          <LiftDeltas report={report} unit={unit} />
          {status === 'complete' && (
            <div className="space-y-2 rounded-xl bg-surface-raised p-3">
              <p className="flex items-center gap-2 font-bold">
                <PartyPopper aria-hidden className="size-5 shrink-0 text-accent" />
                عاش! كمّلت المدة اللي اتفقت عليها.
              </p>
              <p className="text-sm leading-relaxed">بص على أرقامك فوق، وبعدها اختار الخطوة الجاية براحتك.</p>
              <button
                type="button"
                onClick={() => void setCommitment(program.id, Math.min(MAX_COMMITMENT, (agreedWeeks ?? 0) + 8))}
                className={`${primaryButton} w-full`}
              >
                كمّل بلوك تاني (+8 أسابيع)
              </button>
              <div className="grid grid-cols-2 gap-2">
                <Link to={POWERLIFTING_PATH} className={`${outlineButton} flex items-center justify-center text-center`}>
                  جرّب نظام مختلف
                </Link>
                <Link to={systemPath('peaking')} className={`${outlineButton} flex items-center justify-center text-center`}>
                  ادخل بلوك Peaking
                </Link>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setAdjusting(true)}
            className="min-h-11 text-sm font-medium text-ink-muted underline underline-offset-4"
          >
            عدّل المدة
          </button>
        </>
      )}
      {adjusting && <LengthSheet program={program} report={report} onClose={() => setAdjusting(false)} />}
    </div>
  );
}
