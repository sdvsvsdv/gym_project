import { useEffect, useState } from 'react';
import { clockText } from '../format.ts';
import { extendRest, stopRest, useRest } from '../restTimer.ts';
import { useWakeLock } from '../useWakeLock.ts';
import { selectActive, useWorkouts } from '../workoutStore.ts';

/** Whether the strip is on screen. The shell uses it to lift what sits above the bottom nav. */
export const useDockVisible = () => useRest(({ endsAt, done }) => endsAt !== undefined || done);

/**
 * What follows a session onto every screen: the rest timer above the bottom nav, and the screen
 * kept awake. Lives in the shell, so checking an exercise between sets does not stop the clock.
 */
export function WorkoutDock() {
  const visible = useDockVisible();
  useWakeLock(useWorkouts((state) => state.prefs.keepAwake && selectActive(state) !== undefined));
  return visible ? <RestBar /> : null;
}

function RestBar() {
  const { endsAt, totalMs, done } = useRest();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const refresh = () => setNow(Date.now());
    refresh();
    const timer = setInterval(refresh, 250);
    return () => clearInterval(timer);
  }, [endsAt]);

  // Rounded up, so the last second reads 00:01 and the alert comes with 00:00.
  const leftMs = endsAt === undefined ? 0 : Math.min(totalMs, Math.max(0, endsAt - now));
  const button =
    'min-h-11 min-w-11 shrink-0 rounded-xl border border-line px-2.5 text-sm font-semibold active:bg-line';

  return (
    <section
      aria-label="مؤقت الراحة"
      className="fixed inset-x-0 bottom-[calc(var(--nav-height)+env(safe-area-inset-bottom))] z-20 mx-auto h-(--dock-height) max-w-md border-t border-line bg-surface-raised sm:border-x"
    >
      <div aria-hidden className="h-1 bg-line">
        <div
          className="h-full bg-accent"
          style={{ width: `${done || totalMs === 0 ? 100 : (leftMs / totalMs) * 100}%` }}
        />
      </div>
      <div className="flex h-[calc(100%-0.25rem)] items-center gap-2 px-4">
        {done ? (
          <>
            <p role="status" className="min-w-0 flex-1 font-semibold text-accent">
              الراحة خلصت. يلا المجموعة الجاية!
            </p>
            <button type="button" onClick={stopRest} className={button}>
              تمام
            </button>
          </>
        ) : (
          <>
            <p className="min-w-0 flex-1">
              <span className="block text-xs text-ink-muted">راحة</span>
              <bdi dir="ltr" data-rest-clock className="block text-end text-2xl leading-none font-bold tabular-nums">
                {clockText(Math.ceil(leftMs / 1000) * 1000)}
              </bdi>
            </p>
            <button type="button" aria-label="قلل 15 ثانية" onClick={() => extendRest(-15)} className={button}>
              <bdi dir="ltr">-15</bdi>ث
            </button>
            <button type="button" aria-label="زوّد 30 ثانية" onClick={() => extendRest(30)} className={button}>
              <bdi dir="ltr">+30</bdi>ث
            </button>
            <button type="button" onClick={stopRest} className={button}>
              تخطي
            </button>
          </>
        )}
      </div>
    </section>
  );
}
