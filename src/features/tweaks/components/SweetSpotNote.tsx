import { Star } from 'lucide-react';
import type { Exercise } from '../../../db/types.ts';
import { describeSnapshot } from '../../../engine/tweakQueue.ts';

interface SweetSpotNoteProps {
  exercise: Exercise | undefined;
  snapshot: Readonly<Record<string, string>> | undefined;
}

/** The setup an exercise is done with, as small pills. Renders nothing without one. */
export function SweetSpotNote({ exercise, snapshot }: SweetSpotNoteProps) {
  const settings = describeSnapshot(exercise, snapshot);
  if (settings.length === 0) return null;
  return (
    <div data-sweet-spots className="mt-2 flex items-start gap-2 text-sm">
      <Star aria-hidden className="mt-1.5 size-4 shrink-0 fill-accent text-accent" />
      <span className="sr-only">إعداداتك:</span>
      <ul className="flex min-w-0 flex-wrap gap-1.5">
        {settings.map(({ key, knobAr, valueAr }) => (
          <li key={key} className="max-w-full rounded-xl bg-accent/10 px-2.5 py-1 leading-snug wrap-anywhere">
            <span className="text-ink-muted">{knobAr}:</span> <bdi className="font-semibold">{valueAr}</bdi>
          </li>
        ))}
      </ul>
    </div>
  );
}
