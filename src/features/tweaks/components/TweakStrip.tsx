import { FlaskConical } from 'lucide-react';
import { useState } from 'react';
import { Sheet } from '../../../components/Sheet.tsx';
import type { Exercise, LoggedExercise } from '../../../db/types.ts';
import { useTweakQueue, useTweaks } from '../tweakStore.ts';
import { SweetSpotNote } from './SweetSpotNote.tsx';
import { lastTestedText, TweaksLab } from './TweaksLab.tsx';

/** Inside a session card: the setup to use, where testing stopped, and the lab one tap away. */
export function TweakStrip({ logged, exercise }: { logged: LoggedExercise; exercise: Exercise }) {
  const ready = useTweaks((state) => state.status === 'ready');
  const { active } = useTweakQueue(exercise);
  const [open, setOpen] = useState(false);
  if (!ready) return null;

  return (
    <div data-tweak-strip className="flex items-center gap-2 rounded-xl border border-line px-3 py-2">
      <div className="min-w-0 flex-1 text-sm leading-relaxed">
        {logged.activeTweaksSnapshot && (
          <div className="-mt-2 mb-1">
            <SweetSpotNote exercise={exercise} snapshot={logged.activeTweaksSnapshot} />
          </div>
        )}
        {active ? (
          <>
            {active.lastTested && (
              <p className="wrap-anywhere text-ink-muted">آخر مرة: {lastTestedText(active.lastTested)}</p>
            )}
            <p>
              {active.knob.labelAr} <span className="text-ink-muted">• {active.remainingSummary}</span>
            </p>
          </>
        ) : (
          <p className="text-ink-muted">خلّصت تجارب التمرينة دي.</p>
        )}
      </div>
      <button
        type="button"
        aria-label={`معمل ${exercise.nameAr}`}
        onClick={() => setOpen(true)}
        className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-accent/60 px-3 text-sm font-semibold text-accent active:bg-accent/10"
      >
        <FlaskConical aria-hidden className="size-5" />
        معمل
      </button>
      {open && (
        <Sheet title={`معمل ${exercise.nameAr}`} onClose={() => setOpen(false)}>
          <TweaksLab exercise={exercise} />
        </Sheet>
      )}
    </div>
  );
}
