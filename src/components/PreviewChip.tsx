/** Quick-reply chip that shows what is coming but cannot be tapped yet. */
export function PreviewChip({ label }: { label: string }) {
  return (
    <button
      type="button"
      disabled
      className="min-h-11 rounded-full border border-dashed border-line px-4 text-sm font-medium text-ink-muted"
    >
      {label}
    </button>
  );
}
