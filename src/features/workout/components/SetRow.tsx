import { Check } from 'lucide-react';
import type { LoggedSet } from '../../../db/types.ts';
import { isCompleted } from '../../../engine/workoutMath.ts';
import type { WeightUnit } from '../../../utils/numbers.ts';
import { e1RMText, effortText, setText } from '../format.ts';

interface SetRowProps {
  set: LoggedSet;
  label: string;
  unit: WeightUnit;
  onOpen: () => void;
  onToggle: () => void;
  /** After a red flag, sets can be read but not changed. */
  locked: boolean;
}

/** One line per set. Tap it to edit, tap the check to complete it or take that back. */
export function SetRow({ set, label, unit, onOpen, onToggle, locked }: SetRowProps) {
  const completed = isCompleted(set);
  const e1RM = e1RMText(set, unit);
  const details = [
    effortText(set),
    e1RM && `e1RM ${e1RM}`,
    set.percent1RM === undefined ? undefined : `${set.percent1RM}%`,
  ].filter(Boolean);

  // A planned set without a weight yet is not a bodyweight set.
  const numbers = !completed && set.weight === 0 ? `×${set.reps}` : setText(set, unit);
  return (
    <div data-set-row className="flex items-center gap-2">
      <button
        type="button"
        disabled={locked}
        onClick={onOpen}
        aria-label={`${set.isWarmup ? 'تسخين' : `مجموعة ${label}`}: ${numbers}. عدّلها`}
        className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-xl bg-surface-raised px-3 text-start enabled:active:bg-line"
      >
        <span aria-hidden className="w-5 shrink-0 text-center text-sm font-semibold text-ink-muted tabular-nums">
          {label}
        </span>
        <bdi dir="ltr" className={`shrink-0 text-lg font-semibold tabular-nums ${completed ? '' : 'text-ink-muted'}`}>
          {numbers}
        </bdi>
        <bdi dir="ltr" className="ms-auto text-end text-xs leading-tight text-ink-muted tabular-nums">
          {details.join(' · ')}
        </bdi>
      </button>
      <button
        type="button"
        disabled={locked}
        aria-label={`خلّصت ${set.isWarmup ? 'التسخين' : `مجموعة ${label}`}`}
        aria-pressed={completed}
        onClick={onToggle}
        className={`grid size-12 shrink-0 place-items-center rounded-xl border ${
          completed ? 'border-accent bg-accent text-on-accent' : 'border-line text-ink-muted active:bg-surface-raised'
        }`}
      >
        <Check aria-hidden className="size-6" />
      </button>
    </div>
  );
}
