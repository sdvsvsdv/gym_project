import { ChevronLeft, FlaskConical } from 'lucide-react';
import { Link } from 'react-router-dom';
import { TWEAKS_PATH } from '../../../app/navigation.ts';

/** Way into the tweaks lab from the workout tab. */
export function TweaksLinkCard() {
  return (
    <Link
      to={TWEAKS_PATH}
      className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 active:bg-surface-raised"
    >
      <FlaskConical aria-hidden className="size-7 shrink-0 text-accent" />
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold">معمل التريكات</span>
        <span className="block leading-relaxed text-ink-muted">جرّب وسع الرجل والمسكة واحدة واحدة، وثبّت اللي يريّحك.</span>
      </span>
      <ChevronLeft aria-hidden className="size-5 shrink-0 text-ink-muted" />
    </Link>
  );
}
