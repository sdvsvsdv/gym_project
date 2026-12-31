import { ChevronLeft, StretchHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { STRETCHES_PATH } from '../../app/navigation.ts';

/** Way into the warm-ups and stretches from the workout and guides tabs. */
export function StretchesLinkCard() {
  return (
    <Link
      to={STRETCHES_PATH}
      className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 active:bg-surface-raised"
    >
      <StretchHorizontal aria-hidden className="size-7 shrink-0 text-accent" />
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold">التسخين والاستريتش</span>
        <span className="block leading-relaxed text-ink-muted">روتين قصير بمؤقت: قبل التمرين، بعده، أو في أي وقت.</span>
      </span>
      <ChevronLeft aria-hidden className="size-5 shrink-0 text-ink-muted" />
    </Link>
  );
}
