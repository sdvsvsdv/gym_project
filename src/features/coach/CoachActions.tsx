import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CoachActionChip } from '../../db/types.ts';
import { logDay, useAttendance } from '../dashboard/attendanceStore.ts';

interface CoachActionsProps {
  actions: readonly CoachActionChip[];
  /** Runs right before leaving for another screen. */
  onNavigate?: () => void;
  /** Only screens with a set to change offer load suggestions. */
  onAdjustLoad?: (payload: CoachActionChip['payload']) => void;
  /** Only an exercise in the session can be swapped. */
  onSwap?: (payload: CoachActionChip['payload']) => void;
}

/** Tappable suggestions under a coach message. Types without a handler yet are left out. */
export function CoachActions({ actions, onNavigate, onAdjustLoad, onSwap }: CoachActionsProps) {
  const navigate = useNavigate();
  const canLog = useAttendance((state) => state.status === 'ready');
  const [failed, setFailed] = useState(false);

  const handlerFor = ({ type, payload }: CoachActionChip): (() => void) | undefined => {
    const { route, date } = payload;
    if (type === 'OPEN_GUIDE' && typeof route === 'string') {
      return () => {
        onNavigate?.();
        void navigate(route);
      };
    }
    if (type === 'ADJUST_LOAD' && onAdjustLoad) return () => onAdjustLoad(payload);
    if (type === 'SWAP_EXERCISE' && onSwap) return () => onSwap(payload);
    if (type === 'MARK_REST' && typeof date === 'string' && canLog) {
      return () => {
        setFailed(false);
        logDay(date, { status: 'rest' }).catch((error: unknown) => {
          console.warn(error);
          setFailed(true);
        });
      };
    }
    return undefined;
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => {
          const run = handlerFor(action);
          return (
            run && (
              <button
                key={action.labelAr}
                type="button"
                onClick={run}
                className="min-h-11 rounded-full border border-accent/50 bg-accent/10 px-4 text-sm font-semibold text-accent active:bg-accent/25"
              >
                {action.labelAr}
              </button>
            )
          );
        })}
      </div>
      {failed && (
        <p role="alert" className="mt-2 text-sm leading-relaxed">
          مقدرناش نسجل. جرّب تاني.
        </p>
      )}
    </>
  );
}
