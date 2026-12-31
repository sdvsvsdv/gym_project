import { useId, type ReactNode } from 'react';

/** Titled block of choices. The title names the group for screen readers. */
export function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="space-y-3">
      <div>
        <h2 id={id} className="font-semibold">
          {title}
        </h2>
        {note && <p className="text-sm leading-relaxed text-ink-muted">{note}</p>}
      </div>
      {children}
    </div>
  );
}

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** Unit shown at the end of the field. Also switches to the number keypad. */
  unit?: string;
  placeholder?: string;
  maxLength?: number;
  /** Web address: left-to-right text and the URL keyboard. */
  url?: boolean;
}

export function TextField({ label, value, onChange, error, unit, placeholder, maxLength, url }: TextFieldProps) {
  const id = useId();
  const numeric = unit !== undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      <div
        className={`flex min-h-12 items-center rounded-xl border bg-surface focus-within:border-accent ${
          error ? 'border-ink' : 'border-line'
        }`}
      >
        <input
          id={id}
          type="text"
          inputMode={numeric ? 'decimal' : url ? 'url' : undefined}
          dir={url ? 'ltr' : undefined}
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          maxLength={maxLength ?? 12}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="min-h-12 w-full min-w-0 flex-1 bg-transparent px-4 outline-none placeholder:text-ink-muted tabular-nums"
        />
        {numeric && <span className="shrink-0 pe-4 text-sm text-ink-muted">{unit}</span>}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm leading-relaxed">
          {error}
        </p>
      )}
    </div>
  );
}
