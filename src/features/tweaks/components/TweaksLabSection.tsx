import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import type { Exercise } from '../../../db/types.ts';
import { TweaksLab } from './TweaksLab.tsx';

/** Link state that opens an exercise at its lab instead of the top. */
export const OPEN_LAB = { openLab: true };

/** The lab on an exercise's own page. */
export function TweaksLabSection({ exercise }: { exercise: Exercise }) {
  const section = useRef<HTMLElement>(null);
  const navigation = useNavigationType();
  const { state } = useLocation() as { state: Partial<typeof OPEN_LAB> | null };
  // Going back restores the old scroll position, which must win.
  const openHere = navigation !== 'POP' && state?.openLab === true;

  useEffect(() => {
    if (openHere) section.current?.scrollIntoView({ block: 'start' });
  }, [openHere]);

  return (
    <section
      ref={section}
      aria-labelledby="tweaks-title"
      className="scroll-mt-[calc(var(--header-height)+env(safe-area-inset-top)+0.75rem)]"
    >
      <h3 id="tweaks-title" className="text-lg font-bold">
        معمل التريكات
      </h3>
      <p className="mb-2 text-sm leading-relaxed text-ink-muted">غيّر حاجة واحدة بس كل مرة، وشوف إيه اللي بيريّحك.</p>
      <TweaksLab exercise={exercise} />
    </section>
  );
}
