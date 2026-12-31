import { Flame, X } from 'lucide-react';
import { estimateMinutes, minutesLabel } from '../../engine/routineSteps.ts';
import { pickRoutine, type DayFocusResult } from '../../engine/warmupEngine.ts';
import { useStretches } from './stretchStore.ts';

interface WarmupStripProps {
  day: DayFocusResult;
  onStart: () => void;
  onDismiss: () => void;
}

/** One slim line at the top of a session that has not really started. */
export function WarmupStrip({ day, onStart, onDismiss }: WarmupStripProps) {
  const routine = pickRoutine(useStretches().routines, 'pre_dynamic', day.focus);
  if (!routine) return null;
  return (
    <div
      data-warmup-strip
      className="flex items-center gap-2 rounded-2xl border border-line bg-surface py-1.5 ps-3 pe-1"
    >
      <Flame aria-hidden className="size-5 shrink-0 text-accent" />
      <p className="min-w-0 flex-1 leading-snug">
        <span className="block text-xs text-ink-muted">تسخين ديناميكي مقترح</span>
        <span className="block text-sm font-semibold">
          {day.labelAr} ({minutesLabel(estimateMinutes(routine.drills))})
        </span>
      </p>
      <button
        type="button"
        onClick={onStart}
        className="min-h-11 shrink-0 rounded-xl border border-accent/60 px-3 text-sm font-semibold text-accent active:bg-accent/10"
      >
        ابدأ التسخين
      </button>
      <button
        type="button"
        aria-label="اخفي التسخين المقترح"
        onClick={onDismiss}
        className="grid size-11 shrink-0 place-items-center rounded-full text-ink-muted active:bg-surface-raised"
      >
        <X aria-hidden className="size-5" />
      </button>
    </div>
  );
}
