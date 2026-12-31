import { CalendarClock } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Sheet } from '../../components/Sheet.tsx';
import { useProfile } from '../../db/profileStore.ts';
import { weeksLabel } from '../../engine/powerliftingEngine.ts';
import { useActiveProgram } from './activeProgram.ts';
import { LiftDeltas, sessionsLabel, useCommitment } from './CommitmentCard.tsx';
import { outlineButton, primaryButton } from './EditorShell.tsx';

/** A calm second look before another program takes over in the middle of an agreed block. */
export function useSwitchGuard(): { ask: (proceed: () => void) => void; sheet: ReactNode } {
  const active = useActiveProgram();
  const report = useCommitment(active);
  const unit = useProfile((state) => state.profile?.unit) ?? 'kg';
  const [pending, setPending] = useState<{ proceed: () => void }>();

  const ask = (proceed: () => void) => {
    if (report?.status === 'active') setPending({ proceed });
    else proceed();
  };

  const sheet = pending && active && report && (
    <Sheet title="تكمّل ولا تغيّر؟" onClose={() => setPending(undefined)}>
      {(close) => (
        <div data-switch-guard className="space-y-4">
          <div className="flex gap-2.5 rounded-2xl border border-caution/40 bg-caution/10 p-3 leading-relaxed">
            <CalendarClock aria-hidden className="mt-0.5 size-5 shrink-0 text-caution" />
            <p className="min-w-0">
              لسه فاضل {weeksLabel(report.remainingWeeks)} من اتفاقك مع نفسك على «<bdi dir="rtl">{active.name}</bdi>». معظم
              البرامج بتبان نتيجتها بعد 3–4 شهور التزام.
            </p>
          </div>
          <p className="text-sm leading-relaxed tabular-nums">
            انت في الأسبوع {report.currentWeek} من {report.agreedWeeks} · {sessionsLabel(report.sessionsLoggedUnderProgram)}
          </p>
          <LiftDeltas report={report} unit={unit} />
          <button type="button" onClick={close} className={`${primaryButton} w-full`}>
            كمّل على جدولي
          </button>
          <button
            type="button"
            onClick={() => {
              close();
              pending.proceed();
            }}
            className={`${outlineButton} w-full`}
          >
            غيّر البرنامج رغم كده
          </button>
          <p className="text-sm leading-relaxed text-ink-muted">
            عندك إصابة أو ظروفك اتغيرت؟ غيّر من غير تردد. برنامجك وتمريناتك هيفضلوا محفوظين.
          </p>
        </div>
      )}
    </Sheet>
  );
  return { ask, sheet };
}
