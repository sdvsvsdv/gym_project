import { BatteryLow, Flame } from 'lucide-react';
import { Link } from 'react-router-dom';
import { STRETCHES_PATH } from '../../../app/navigation.ts';
import { RECOVERY_BADGES } from '../../../config/attendanceOptions.ts';
import { CoachActions } from '../../coach/CoachActions.tsx';
import { useBriefing } from '../../coach/useBriefing.ts';

export function BriefingCard({ showWarmup }: { showWarmup: boolean }) {
  const briefing = useBriefing();
  const badge = RECOVERY_BADGES[briefing.recoveryStatus];

  return (
    <section aria-label="ملخص اليوم من الكوتش" className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 pt-0.5 text-sm text-ink-muted wrap-anywhere">{briefing.greetingAr}</p>
        <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${badge.className}`}>
          <span className="sr-only">الريكافري: </span>
          {badge.label}
        </span>
      </div>
      <h2 className="mt-1 text-xl leading-snug font-bold wrap-anywhere">{briefing.headlineAr}</h2>
      <div className="mt-1.5 space-y-1 leading-relaxed">
        {briefing.bodyLinesAr.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      {briefing.deloadNoteAr && (
        <p className="mt-3 flex gap-2.5 rounded-xl border border-caution/40 bg-caution/10 p-3 leading-relaxed">
          <BatteryLow aria-hidden className="mt-0.5 size-5 shrink-0 text-caution" />
          <span>{briefing.deloadNoteAr}</span>
        </p>
      )}
      {showWarmup && (
        <p className="mt-2.5 flex gap-2 text-sm leading-relaxed text-ink-muted">
          <Flame aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            <span className="font-semibold text-ink">الإحماء: </span>
            {briefing.warmupFocusNoteAr}
            <Link
              to={STRETCHES_PATH}
              className="flex min-h-11 w-fit items-center font-semibold text-accent underline underline-offset-4"
            >
              شوف روتينات التسخين
            </Link>
          </span>
        </p>
      )}
      <div className={showWarmup ? 'mt-1' : 'mt-2.5'}>
        <CoachActions actions={briefing.actions.slice(0, 2)} />
      </div>
    </section>
  );
}
