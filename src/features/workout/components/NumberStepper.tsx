import { Minus, Plus } from 'lucide-react';
import { useId, useState } from 'react';
import { parseNumber } from '../../../utils/numbers.ts';

interface NumberStepperProps {
  label: string;
  /** 0 shows as an empty field. */
  value: number;
  max: number;
  /** Whole numbers only. */
  whole?: boolean;
  /** Called on every valid keystroke, so nothing typed is lost if the app closes. */
  onType: (value: number) => void;
  onStep: (direction: 1 | -1) => void;
}

/** Number with `−` and `+` beside it. Accepts Arabic and English digits. */
export function NumberStepper({ label, value, max, whole, onType, onStep }: NumberStepperProps) {
  const id = useId();
  /** What is being typed. Kept apart from the stored value, which arrives a moment later. */
  const [draft, setDraft] = useState<string>();

  const type = (text: string) => {
    setDraft(text);
    const next = text.trim() === '' ? 0 : parseNumber(text);
    if (next !== undefined && next <= max && (!whole || Number.isInteger(next))) onType(next);
  };
  const step = (direction: 1 | -1) => {
    setDraft(undefined);
    onStep(direction);
  };
  const button = 'grid w-11 shrink-0 place-items-center active:bg-line disabled:opacity-40';

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-sm text-ink-muted">
        {label}
      </label>
      <div
        dir="ltr"
        className="flex h-12 overflow-hidden rounded-xl border border-line bg-canvas focus-within:border-accent"
      >
        <button type="button" aria-label={`قلل ${label}`} disabled={value <= 0} onClick={() => step(-1)} className={button}>
          <Minus aria-hidden className="size-5" />
        </button>
        <input
          id={id}
          type="text"
          inputMode={whole ? 'numeric' : 'decimal'}
          autoComplete="off"
          maxLength={7}
          placeholder="0"
          value={draft ?? (value > 0 ? String(value) : '')}
          onChange={(event) => type(event.target.value)}
          onFocus={(event) => event.target.select()}
          onBlur={() => setDraft(undefined)}
          className="w-full min-w-0 flex-1 bg-transparent text-center text-lg font-semibold tabular-nums outline-none placeholder:text-ink-muted"
        />
        <button type="button" aria-label={`زوّد ${label}`} disabled={value >= max} onClick={() => step(1)} className={button}>
          <Plus aria-hidden className="size-5" />
        </button>
      </div>
    </div>
  );
}
