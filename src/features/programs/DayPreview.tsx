import { ArrowLeftRight, ChevronDown } from 'lucide-react';
import { WEEKDAYS } from '../../config/profileOptions.ts';
import type { Exercise, ProgramDay } from '../../db/types.ts';
import { exercisesLabel } from '../../engine/coachRules.ts';
import type { Substitution } from '../../engine/programEngine.ts';
import { SlotTarget } from './SlotTarget.tsx';

const REASON_LABELS: Record<Substitution['reason'], string> = {
  preferred: 'بديلك المفضّل',
  equipment: 'على قد معداتك',
};

interface DayPreviewProps {
  day: ProgramDay;
  exerciseMap: ReadonlyMap<string, Exercise>;
  substitutions: ReadonlyMap<string, Substitution>;
  startsOpen: boolean;
}

/** One planned day that opens to its exercises, with what was swapped and why. */
export function DayPreview({ day, exerciseMap, substitutions, startsOpen }: DayPreviewProps) {
  const swapped = day.slots.filter(({ slotId }) => substitutions.has(slotId)).length;
  return (
    <details open={startsOpen} data-preview-day className="group rounded-2xl border border-line bg-surface px-4">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-2 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold wrap-anywhere">
            <bdi dir="rtl">{day.labelAr}</bdi>
          </span>
          <span className="block text-sm text-ink-muted">
            {[
              day.weekday !== undefined && WEEKDAYS[day.weekday],
              exercisesLabel(day.slots.length),
              swapped > 0 && `${swapped} متبدّلة`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </span>
        <ChevronDown aria-hidden className="size-5 shrink-0 text-ink-muted group-open:rotate-180" />
      </summary>
      <ul className="divide-y divide-line border-t border-line">
        {day.slots.map((slot) => {
          const swap = substitutions.get(slot.slotId);
          return (
            <li key={slot.slotId} data-slot-exercise={slot.exerciseId} className="py-2.5">
              <span className="block leading-snug font-medium wrap-anywhere">
                {exerciseMap.get(slot.exerciseId)?.nameAr}
              </span>
              <span className="block text-sm text-ink-muted">
                <SlotTarget slot={slot} />
              </span>
              {swap && (
                <span
                  data-swapped={swap.reason}
                  className="mt-1 flex w-fit items-center gap-1.5 rounded-full border border-accent/50 bg-accent/10 px-2.5 py-0.5 text-xs font-medium text-accent"
                >
                  <ArrowLeftRight aria-hidden className="size-3 shrink-0" />
                  {REASON_LABELS[swap.reason]} بدل {exerciseMap.get(swap.fromId)?.nameAr}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
