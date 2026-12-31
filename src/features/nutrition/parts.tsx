import { TriangleAlert } from 'lucide-react';
import { useEffect, useId, useState, type ReactNode } from 'react';

/** Runs a write and reports it. `false` when it was not saved. */
export type Run = (write: () => Promise<unknown>, successText?: string) => Promise<boolean>;

/** The clock, checked every half minute and on every return to the app. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return now;
}

/** Amber note. Red stays for pain. */
export function Caution({ children, name }: { children: ReactNode; name?: string }) {
  return (
    <div
      role="status"
      data-caution={name}
      className="flex gap-2.5 rounded-xl border border-caution/40 bg-caution/10 p-3 text-sm leading-relaxed"
    >
      <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-caution" />
      <div className="min-w-0 flex-1 space-y-1">{children}</div>
    </div>
  );
}

export function Badge({ className = 'bg-surface-raised', children }: { className?: string; children: ReactNode }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${className}`}>{children}</span>;
}

/** Share of a limit. Amber once it is passed. */
export function Meter({ value, max, isOver = value > max }: { value: number; max: number; isOver?: boolean }) {
  const share = max > 0 ? Math.min(100, (value / max) * 100) : value > 0 ? 100 : 0;
  return (
    <div aria-hidden className="h-2 overflow-hidden rounded-full bg-surface-raised">
      <div className={`h-full rounded-full ${isOver ? 'bg-caution' : 'bg-accent'}`} style={{ width: `${share}%` }} />
    </div>
  );
}

interface TimeFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

export function TimeField({ label, value, onChange, error }: TimeFieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      <input
        id={id}
        type="time"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`min-h-12 w-full rounded-xl border bg-surface px-4 tabular-nums outline-none focus:border-accent ${
          error ? 'border-ink' : 'border-line'
        }`}
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm leading-relaxed">
          {error}
        </p>
      )}
    </div>
  );
}

export const PRIMARY_BUTTON =
  'flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 font-semibold text-on-accent active:opacity-80';
export const OUTLINE_BUTTON =
  'flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line px-3 text-sm font-semibold active:bg-surface-raised';
