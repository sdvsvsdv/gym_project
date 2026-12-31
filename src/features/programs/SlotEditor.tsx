import { ArrowDown, ArrowLeftRight, ArrowUp, ChevronDown, Trash2 } from 'lucide-react';
import { useId } from 'react';
import { TextField } from '../../components/fields.tsx';
import type { Exercise, ProgramExerciseSlot } from '../../db/types.ts';
import { rirToRpe } from '../../engine/workoutMath.ts';
import { NumberStepper } from '../workout/components/NumberStepper.tsx';
import type { SlotChanges } from './programStore.ts';
import { SlotTarget } from './SlotTarget.tsx';

const LIMITS = { sets: 10, rpe: 10, rest: 600 };
const REST_STEP = 15;
const NOTE_LIMIT = 200;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function MoveButtons({ name, onMove }: { name: string; onMove: { up?: () => void; down?: () => void } }) {
  const button = 'grid size-11 shrink-0 place-items-center rounded-xl active:bg-surface-raised disabled:opacity-30';
  return (
    <span className="flex shrink-0">
      <button type="button" aria-label={`طلّع ${name}`} disabled={!onMove.up} onClick={onMove.up} className={button}>
        <ArrowUp aria-hidden className="size-5" />
      </button>
      <button type="button" aria-label={`نزّل ${name}`} disabled={!onMove.down} onClick={onMove.down} className={button}>
        <ArrowDown aria-hidden className="size-5" />
      </button>
    </span>
  );
}

interface SlotEditorProps {
  slot: ProgramExerciseSlot;
  /** Missing when a custom exercise was deleted. */
  exercise: Exercise | undefined;
  expanded: boolean;
  /** The reps were left empty. */
  repsError: string | undefined;
  onToggle: () => void;
  onChange: (changes: SlotChanges) => void;
  onMove: { up?: () => void; down?: () => void };
  onSwap: () => void;
  onRemove: () => void;
}

/** One planned exercise: a line when folded, all its targets when open. */
export function SlotEditor(props: SlotEditorProps) {
  const { slot, exercise, expanded, repsError, onToggle, onChange, onMove, onSwap, onRemove } = props;
  const noteId = useId();
  const name = exercise?.nameAr ?? 'تمرينة ممسوحة';
  const { intensityType, targetValue = 0 } = slot;
  const rpe = intensityType === 'rpe' ? targetValue : intensityType === 'rir' ? rirToRpe(targetValue) : 0;
  const setRpe = (value: number) =>
    onChange({ intensityType: 'rpe', targetValue: value > 0 ? value : undefined });

  return (
    <li data-slot={slot.slotId} data-slot-exercise={slot.exerciseId} className="py-1.5">
      <div className="flex items-center">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={onToggle}
          className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-xl py-1 text-start active:bg-surface-raised"
        >
          <ChevronDown aria-hidden className={`size-4 shrink-0 text-ink-muted ${expanded ? 'rotate-180' : ''}`} />
          <span className="min-w-0">
            <span className="block leading-snug font-medium wrap-anywhere">{name}</span>
            <span className="block text-sm text-ink-muted">
              <SlotTarget slot={slot} />
            </span>
          </span>
        </button>
        <MoveButtons name={name} onMove={onMove} />
      </div>

      {expanded && (
        <div className="mt-1 mb-2 space-y-3 rounded-xl bg-canvas p-3">
          <div className="grid grid-cols-2 gap-3">
            <NumberStepper
              whole
              label="المجموعات"
              value={slot.targetSets}
              max={LIMITS.sets}
              onType={(targetSets) => onChange({ targetSets })}
              onStep={(direction) => onChange({ targetSets: clamp(slot.targetSets + direction, 1, LIMITS.sets) })}
            />
            <NumberStepper
              label="RPE"
              value={rpe}
              max={LIMITS.rpe}
              onType={setRpe}
              onStep={(direction) => setRpe(rpe === 0 ? 8 : clamp(rpe + direction * 0.5, 5, LIMITS.rpe))}
            />
          </div>
          <TextField
            label="التكرارات"
            value={slot.repRange}
            onChange={(repRange) => onChange({ repRange })}
            error={repsError}
            placeholder="8-12"
            maxLength={12}
          />
          <NumberStepper
            whole
            label="الراحة بالثواني"
            value={slot.restSec}
            max={LIMITS.rest}
            onType={(restSec) => onChange({ restSec })}
            onStep={(direction) => onChange({ restSec: clamp(slot.restSec + direction * REST_STEP, 0, LIMITS.rest) })}
          />
          <div>
            <label htmlFor={noteId} className="mb-1.5 block font-medium">
              ملاحظة ليك
            </label>
            <textarea
              id={noteId}
              dir="auto"
              rows={2}
              maxLength={NOTE_LIMIT}
              value={slot.notesAr ?? ''}
              onChange={(event) => onChange({ notesAr: event.target.value || undefined })}
              placeholder="مثلاً: انزل ببطء وثبّت ثانية تحت"
              className="block w-full rounded-xl border border-line bg-surface px-4 py-3 leading-relaxed outline-none placeholder:text-ink-muted focus:border-accent"
            />
          </div>
          <div className="flex gap-2">
            {exercise && (
              <button
                type="button"
                aria-label={`بدّل ${name}`}
                onClick={onSwap}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-line px-3 font-semibold active:bg-surface-raised"
              >
                <ArrowLeftRight aria-hidden className="size-5" />
                بدّل
              </button>
            )}
            <button
              type="button"
              aria-label={`شيل ${name}`}
              onClick={onRemove}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-line px-3 font-semibold text-ink-muted active:bg-surface-raised"
            >
              <Trash2 aria-hidden className="size-5" />
              شيلها
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
