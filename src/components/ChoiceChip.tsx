import type { ReactNode } from 'react';

interface ChoiceChipProps {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  /** Overrides shape or size, such as `rounded-2xl text-start` for a card. */
  className?: string;
}

export function ChoiceChip({ selected, onClick, children, className = 'rounded-full px-4' }: ChoiceChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`min-h-11 min-w-11 border font-medium transition-colors active:bg-surface-raised ${
        selected ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-surface text-ink'
      } ${className}`}
    >
      {children}
    </button>
  );
}
