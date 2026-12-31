import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface PreviewCardProps {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}

/** Card for a feature that is not built yet. The badge keeps it from passing as real data. */
export function PreviewCard({ icon: Icon, title, children }: PreviewCardProps) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <div className="mb-2 flex items-center gap-2.5">
        <Icon aria-hidden className="size-5 shrink-0 text-ink-muted" />
        <h2 className="font-semibold">{title}</h2>
        <span className="ms-auto rounded-full bg-surface-raised px-2.5 py-0.5 text-xs text-ink-muted">
          قريب
        </span>
      </div>
      <div className="space-y-3 leading-relaxed text-ink-muted">{children}</div>
    </section>
  );
}
