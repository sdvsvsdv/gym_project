import { ArrowLeftRight } from 'lucide-react';
import { SWAP_REASON_LABELS } from '../../../config/exerciseLabels.ts';
import type { Exercise, LoggedExercise } from '../../../db/types.ts';

/** "Instead of X, because Y", under the name of a swapped exercise. */
export function SwapNote({ logged, replaced }: { logged: LoggedExercise; replaced: Exercise | undefined }) {
  const { replacedFromExerciseId, swapReason } = logged;
  if (!replacedFromExerciseId) return null;
  return (
    <p data-swap-note className="mt-1 flex items-start gap-1.5 text-sm leading-relaxed text-ink-muted">
      <ArrowLeftRight aria-hidden className="mt-1 size-4 shrink-0" />
      <span className="min-w-0 wrap-anywhere">
        بديل لـ <bdi>{replaced?.nameEn ?? 'تمرينة ممسوحة'}</bdi>
        {swapReason && ` • ${SWAP_REASON_LABELS[swapReason]}`}
      </span>
    </p>
  );
}
