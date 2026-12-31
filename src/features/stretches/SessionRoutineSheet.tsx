import { useState, type ReactNode } from 'react';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import type { DayFocus, DayFocusResult, RoutineTiming } from '../../engine/warmupEngine.ts';
import { FOCUS_LABELS, pickRoutine } from '../../engine/warmupEngine.ts';
import { FOCUS_CHIPS } from './focusChips.ts';
import { RoutinePlayerSheet } from './RoutinePlayerSheet.tsx';
import { useStretches } from './stretchStore.ts';

interface SessionRoutineSheetProps {
  timing: RoutineTiming;
  day: DayFocusResult;
  /** Shown first, such as the news that the workout was saved. */
  header?: ReactNode;
  skipLabel?: string;
  onFinished?: () => void;
  onClose: () => void;
}

/** The routine that fits today's session, with the day one tap away from being corrected. */
export function SessionRoutineSheet({ timing, day, header, ...player }: SessionRoutineSheetProps) {
  const { routines } = useStretches();
  const [focus, setFocus] = useState<DayFocus>(day.focus);
  const routine = pickRoutine(routines, timing, focus) ?? pickRoutine(routines, timing, 'full_body');
  if (!routine) return null;

  return (
    <RoutinePlayerSheet
      {...player}
      routine={routine}
      intro={
        <>
          {header}
          <div role="group" aria-label="تمرينة النهارده">
            <p className="mb-2 leading-relaxed">
              <span className="font-semibold">{FOCUS_LABELS[focus]}.</span>{' '}
              <span className="text-ink-muted">
                {focus === day.focus ? day.explanationAr : 'اخترته بنفسك.'}
              </span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {FOCUS_CHIPS.map(([value, label]) => (
                <ChoiceChip
                  key={value}
                  selected={focus === value}
                  onClick={() => setFocus(value)}
                  className="rounded-full px-3 text-sm"
                >
                  {label}
                </ChoiceChip>
              ))}
            </div>
          </div>
        </>
      }
    />
  );
}
