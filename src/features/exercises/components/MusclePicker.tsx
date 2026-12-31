import { MUSCLE_LABELS, MUSCLE_SECTIONS } from '../../../config/exerciseLabels.ts';
import type { MuscleGroup, MuscleWeight } from '../../../db/types.ts';
import type { ExerciseDraft } from '../exerciseDraft.ts';

type Factor = MuscleWeight['factor'];

const NEXT: Record<Factor, Factor | undefined> = { 1: 0.5, 0.5: 0.25, 0.25: undefined };
const ROLES: Record<Factor, { label: string; className: string }> = {
  1: { label: 'أساسية', className: 'border-accent bg-accent text-on-accent' },
  0.5: { label: 'مساعدة', className: 'border-accent bg-accent/15 text-accent' },
  0.25: { label: 'تثبيت', className: 'border-ink-muted bg-surface-raised text-ink' },
};

interface MusclePickerProps {
  value: ExerciseDraft['muscles'];
  onChange: (value: ExerciseDraft['muscles']) => void;
}

/** Each tap moves a muscle one step: direct, synergist, stabilizer, off. */
export function MusclePicker({ value, onChange }: MusclePickerProps) {
  const cycle = (muscle: MuscleGroup) => {
    const { [muscle]: current, ...rest } = value;
    const next = current === undefined ? 1 : NEXT[current];
    onChange(next === undefined ? rest : { ...rest, [muscle]: next });
  };

  return (
    <div className="space-y-3">
      {MUSCLE_SECTIONS.map(({ label, muscles }) => (
        <div key={label} role="group" aria-label={label}>
          <p className="mb-1.5 text-sm text-ink-muted">{label}</p>
          <div className="flex flex-wrap gap-2">
            {muscles.map((muscle) => {
              const factor = value[muscle];
              const role = factor === undefined ? undefined : ROLES[factor];
              return (
                <button
                  key={muscle}
                  type="button"
                  aria-pressed={role !== undefined}
                  onClick={() => cycle(muscle)}
                  className={`min-h-11 rounded-full border px-4 text-sm font-medium ${
                    role?.className ?? 'border-line bg-surface'
                  }`}
                >
                  {MUSCLE_LABELS[muscle]}
                  {role && <span className="ms-1.5 font-normal opacity-80">{role.label}</span>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
