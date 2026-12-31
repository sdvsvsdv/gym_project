import { useEffect } from 'react';
import { create } from 'zustand';

export const canKeepAwake = 'wakeLock' in navigator;

/** The browser may refuse, for example in battery saver. The switch then says so. */
export const useWakeLockStatus = create<{ refused: boolean }>(() => ({ refused: false }));

/** Keeps the screen on while `wanted`. The browser drops the lock when hidden, so it is asked again. */
export function useWakeLock(wanted: boolean): void {
  useEffect(() => {
    if (!wanted || !canKeepAwake) return;
    let lock: WakeLockSentinel | undefined;
    let stopped = false;

    const acquire = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try {
        const granted = await navigator.wakeLock.request('screen');
        if (stopped) await granted.release();
        else lock = granted;
        useWakeLockStatus.setState({ refused: false });
      } catch {
        useWakeLockStatus.setState({ refused: true });
      }
    };
    const onVisible = () => void acquire();

    void acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release().catch(() => undefined);
    };
  }, [wanted]);
}
