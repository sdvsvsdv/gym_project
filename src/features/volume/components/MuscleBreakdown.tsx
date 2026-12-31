import { useState } from 'react';
import { ChoiceChip } from '../../../components/ChoiceChip.tsx';
import { MUSCLE_LABELS } from '../../../config/exerciseLabels.ts';
import type { MuscleVolume } from '../../../engine/volumeEngine.ts';
import { formatSets, PART_COLORS, STATUS_COLORS, STATUS_LABELS } from '../labels.ts';
import { MuscleSheet } from './MuscleSheet.tsx';

const LEGEND = [
  { color: PART_COLORS.direct, label: 'مباشر 1.0' },
  { color: PART_COLORS.synergist, label: 'مساعد 0.5' },
  { color: PART_COLORS.stabilizer, label: 'مثبّت 0.25' },
];

interface MuscleRowProps {
  volume: MuscleVolume;
  /** Sets at the full width. Shared by a group, so its bars can be compared. */
  scale: number;
  onOpen: () => void;
}

function MuscleRow({ volume, scale, onOpen }: MuscleRowProps) {
  const { muscle, directSets, synergistSets, stabilizerSets, totalEffectiveSets, target, status } = volume;
  const width = (sets: number) => `${(sets / scale) * 100}%`;
  const parts = [
    { sets: directSets, color: PART_COLORS.direct },
    { sets: synergistSets, color: PART_COLORS.synergist },
    { sets: stabilizerSets, color: PART_COLORS.stabilizer },
  ].filter(({ sets }) => sets > 0);

  return (
    <button
      type="button"
      data-muscle={muscle}
      aria-haspopup="dialog"
      onClick={onOpen}
      className="block min-h-14 w-full rounded-xl px-2 py-2 text-start active:bg-surface-raised"
    >
      <span className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 font-semibold">{MUSCLE_LABELS[muscle]}</span>
        <span className="shrink-0 text-sm tabular-nums">
          <span className={`text-xs ${STATUS_COLORS[status]}`}>{STATUS_LABELS[status]}</span>{' '}
          <span className="font-semibold">{formatSets(totalEffectiveSets)} مجموعة</span>
        </span>
      </span>
      <span aria-hidden className="relative mt-1.5 block h-3 overflow-hidden rounded-sm bg-canvas">
        <span
          style={{ insetInlineStart: width(target.min), width: width(target.max - target.min) }}
          className="absolute inset-y-0 border-x border-ink-muted/60 bg-line"
        />
        <span className="absolute inset-x-0 inset-y-0.5 flex gap-0.5">
          {parts.map(({ sets, color }) => (
            // An opaque base, so the target range behind does not change the shade.
            <span key={color} style={{ width: width(sets) }} className="overflow-hidden rounded-xs bg-canvas">
              <span className={`block size-full ${color}`} />
            </span>
          ))}
        </span>
      </span>
    </button>
  );
}

const GROUPS = [
  { isMajor: true, label: 'العضلات الكبيرة' },
  { isMajor: false, label: 'الفرعية والمساعدة' },
];

interface MuscleBreakdownProps {
  muscles: readonly MuscleVolume[];
  days: number;
  /** Planned sets instead of finished ones. */
  isPlan?: boolean;
}

/** Effective sets of every muscle against its range. One group at a time keeps the screen short. */
export function MuscleBreakdown({ muscles, days, isPlan = false }: MuscleBreakdownProps) {
  const [showMajor, setShowMajor] = useState(true);
  const [openMuscle, setOpenMuscle] = useState<MuscleVolume['muscle']>();
  const shown = muscles.filter(({ isMajor }) => isMajor === showMajor);
  const scale = Math.max(...shown.map(({ totalEffectiveSets, target }) => Math.max(totalEffectiveSets, target.max))) * 1.05;
  const opened = muscles.find(({ muscle }) => muscle === openMuscle);

  return (
    <section aria-labelledby="muscles-title" className="rounded-2xl border border-line bg-surface p-2">
      <h2 id="muscles-title" className="px-2 pt-2 text-lg font-semibold">
        مجموعات كل عضلة
      </h2>
      <div role="group" aria-label="مجموعة العضلات" className="mt-2 grid grid-cols-2 gap-2 px-2">
        {GROUPS.map(({ isMajor, label }) => (
          <ChoiceChip
            key={label}
            selected={showMajor === isMajor}
            onClick={() => setShowMajor(isMajor)}
            className="rounded-xl px-2 text-sm"
          >
            {label}
          </ChoiceChip>
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 px-2 text-xs text-ink-muted">
        {LEGEND.map(({ color, label }) => (
          <li key={label} className="flex items-center gap-1.5">
            <span aria-hidden className={`size-2.5 rounded-xs ${color}`} />
            {label}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="h-2.5 w-4 border-x border-ink-muted/60 bg-line" />
          {days > 7 ? 'المدى الإرشادي لأسبوعين' : 'المدى الإرشادي'}
        </li>
      </ul>
      <ul className="mt-1">
        {shown.map((volume) => (
          <li key={volume.muscle}>
            <MuscleRow volume={volume} scale={scale} onOpen={() => setOpenMuscle(volume.muscle)} />
          </li>
        ))}
      </ul>
      {opened && <MuscleSheet volume={opened} isPlan={isPlan} onClose={() => setOpenMuscle(undefined)} />}
    </section>
  );
}
