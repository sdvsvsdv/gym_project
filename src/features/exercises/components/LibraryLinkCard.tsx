import { ChevronLeft, LibraryBig } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { EXERCISES_PATH } from '../../../app/navigation.ts';

/** Way into the exercise library from the workout and guides tabs. */
export function LibraryLinkCard({ children }: { children: ReactNode }) {
  return (
    <Link
      to={EXERCISES_PATH}
      className="flex items-center gap-3 rounded-2xl border border-accent/40 bg-accent/10 p-4 active:bg-accent/20"
    >
      <LibraryBig aria-hidden className="size-7 shrink-0 text-accent" />
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold">مكتبة التمارين</span>
        <span className="block leading-relaxed text-ink-muted">{children}</span>
      </span>
      <ChevronLeft aria-hidden className="size-5 shrink-0 text-ink-muted" />
    </Link>
  );
}
