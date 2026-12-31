import { ChevronDown, ChevronLeft, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { isolateLatin } from '../../utils/text.ts';

interface GuideLinkCardProps {
  to: string;
  icon: LucideIcon;
  title: string;
  badge?: ReactNode;
  children: ReactNode;
}

/** Way into one of the guides. */
export function GuideLinkCard({ to, icon: Icon, title, badge, children }: GuideLinkCardProps) {
  return (
    <Link to={to} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 active:bg-surface-raised">
      <Icon aria-hidden className="size-7 shrink-0 text-accent" />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 text-lg font-bold">
          {title}
          {badge}
        </span>
        <span className="block leading-relaxed text-ink-muted">{children}</span>
      </span>
      <ChevronLeft aria-hidden className="size-5 shrink-0 text-ink-muted" />
    </Link>
  );
}

export interface GuideLink {
  label: string;
  to: string;
}

/** Links to other screens, big enough for a sweaty thumb. */
export function LinkChips({ links }: { links: readonly GuideLink[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {links.map(({ label, to }) => (
        <li key={label}>
          <Link
            to={to}
            className="inline-flex min-h-11 items-center gap-1 rounded-full border border-accent/50 px-4 text-sm font-medium text-accent active:bg-accent/10"
          >
            {isolateLatin(label)}
            <ChevronLeft aria-hidden className="size-4 shrink-0" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Bullets({ items, tone = 'bg-accent' }: { items: readonly string[]; tone?: string }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item} className="flex gap-2.5 leading-relaxed">
          <span aria-hidden className={`mt-2.5 size-1.5 shrink-0 rounded-full ${tone}`} />
          <span className="min-w-0">{isolateLatin(item)}</span>
        </li>
      ))}
    </ul>
  );
}

interface ExpandableProps {
  title: string;
  subtitle?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

/** Card that opens in place. */
export function Expandable({ title, subtitle, open, onToggle, children }: ExpandableProps) {
  return (
    <section className="rounded-2xl border border-line bg-surface">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex min-h-16 w-full items-center gap-3 rounded-2xl px-4 py-3 text-start active:bg-surface-raised"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-lg leading-snug font-bold">{isolateLatin(title)}</span>
            {subtitle && (
              <bdi dir="ltr" className="block text-end text-sm text-ink-muted">
                {subtitle}
              </bdi>
            )}
          </span>
          <ChevronDown aria-hidden className={`size-5 shrink-0 text-ink-muted ${open ? 'rotate-180' : ''}`} />
        </button>
      </h2>
      {open && <div className="space-y-5 px-4 pb-4">{children}</div>}
    </section>
  );
}
