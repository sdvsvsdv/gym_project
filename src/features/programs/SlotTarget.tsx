import type { ProgramExerciseSlot, WaveStep } from '../../db/types.ts';
import { DEFAULT_BACKOFF_DROP, plannedSets, slotForWeek } from '../../engine/slotLoads.ts';

export const baseLabel = ({ percentBase }: Pick<ProgramExerciseSlot, 'percentBase'>) =>
  percentBase === 'training_max' ? 'TM' : '1RM';

function effortLabel({ intensityType, targetValue, capRpe, ...slot }: ProgramExerciseSlot): string | undefined {
  if (intensityType === 'bodyweight' || targetValue === undefined) return undefined;
  if (intensityType === 'percent_1rm') return `${targetValue}% ${baseLabel(slot)}${capRpe ? ` (RPE ≤ ${capRpe})` : ''}`;
  return `${intensityType === 'rir' ? 'RIR' : 'RPE'} ${targetValue}`;
}

/** `1×5 @65% · 1×5 @75%`, with equal sets joined into one. */
export function waveText(steps: readonly WaveStep[]): string {
  const groups: { step: WaveStep; sets: number }[] = [];
  for (const step of steps) {
    const last = groups.at(-1);
    if (last && last.step.percent === step.percent && last.step.reps === step.reps && !last.step.isAmrap === !step.isAmrap) last.sets += 1;
    else groups.push({ step, sets: 1 });
  }
  return groups.map(({ step, sets }) => `${sets}×${step.reps}${step.isAmrap ? '+' : ''} @${step.percent}%`).join(' · ');
}

interface SlotTargetProps {
  slot: ProgramExerciseSlot;
  /** Sets and reps only. */
  short?: boolean;
}

/** `3×6–8 • RPE 8 • راحة 180ث`. A slot with waves shows its first week. */
export function SlotTarget({ slot: source, short = false }: SlotTargetProps) {
  const slot = slotForWeek(source, 1);
  // A unit such as «متر» stays outside, where it reads after the number.
  const [, reps = '', unit = ''] = /^([\d\s-]*)(.*)$/.exec(slot.repRange.trim()) ?? [];
  const range = (text: string) => text.trim().replace('-', '–');
  const steps = slot.waves?.[0];
  const { backoffSets = 0, backoffRepRange, backoffDropPct = DEFAULT_BACKOFF_DROP } = slot;
  const effort = steps ? `% ${baseLabel(slot)}` : effortLabel(slot);
  const sets = steps ? plannedSets(slot) : slot.targetSets;
  return (
    <span className="tabular-nums">
      <bdi dir="ltr">
        {steps && !short ? waveText(steps) : `${sets}×${range(reps) || unit}`}
        {!steps && backoffSets > 0 && ` + ${backoffSets}×${range(backoffRepRange || reps)}`}
      </bdi>
      {!steps && reps.trim() && unit && ` ${unit}`}
      {!short && !steps && backoffSets > 0 && (
        <>
          {' '}
          <bdi dir="ltr">(−{backoffDropPct}%)</bdi>
        </>
      )}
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
