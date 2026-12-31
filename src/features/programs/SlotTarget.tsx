import type { ProgramExerciseSlot } from '../../db/types.ts';
import { plannedSets } from '../../engine/programSchedule.ts';

function effortLabel({ intensityType, targetValue }: ProgramExerciseSlot): string | undefined {
  if (intensityType === 'bodyweight') return undefined;
  if (targetValue === undefined) return undefined;
  if (intensityType === 'percent_1rm') return `${targetValue}% 1RM`;
  return `${intensityType === 'rir' ? 'RIR' : 'RPE'} ${targetValue}`;
}

interface SlotTargetProps {
  slot: ProgramExerciseSlot;
  /** Fewer than planned in a condensed session. */
  sets?: number;
  /** Sets and reps only. */
  short?: boolean;
}

/** `3×6–8 • RPE 8 • راحة 180ث` */
export function SlotTarget({ slot, sets = plannedSets(slot), short = false }: SlotTargetProps) {
  // A unit such as «متر» stays outside, where it reads after the number.
  const [, reps = '', unit = ''] = /^([\d\s-]*)(.*)$/.exec(slot.repRange.trim()) ?? [];
  const effort = effortLabel(slot);
  return (
    <span className="tabular-nums">
      <bdi dir="ltr">
        {sets}×{reps.trim().replace('-', '–') || unit}
      </bdi>
      {reps.trim() && unit && ` ${unit}`}
      {!short && effort && (
        <>
          {' • '}
          <bdi dir="ltr">{effort}</bdi>
        </>
      )}
      {!short && slot.restSec > 0 && ` • راحة ${slot.restSec}ث`}
    </span>
  );
}
