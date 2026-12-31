import { ChevronRight, X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

interface EditorShellProps {
  title: string;
  /** `close` for a screen that is left without saving anything. */
  leave: 'back' | 'close';
  onLeave: () => void;
  footer: ReactNode;
  children: ReactNode;
}

/** Full-screen form without the bottom nav: header, content and buttons that stay in reach. */
export function EditorShell({ title, leave, onLeave, footer, children }: EditorShellProps) {
  useEffect(() => {
    // Braces matter: newer browsers return a promise here, which React would call as a cleanup.
    window.scrollTo(0, 0);
  }, []);
  const Icon = leave === 'back' ? ChevronRight : X;
  const button = (
    <button
      type="button"
      aria-label={leave === 'back' ? 'رجوع' : 'اقفل من غير حفظ'}
      onClick={onLeave}
      className="grid size-11 shrink-0 place-items-center rounded-full text-ink-muted active:bg-surface-raised"
    >
      <Icon aria-hidden className="size-6" />
    </button>
  );
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-canvas sm:border-x sm:border-line">
      <header className="sticky top-0 z-20 border-b border-line bg-canvas pt-[env(safe-area-inset-top)]">
        <div className={`flex h-(--header-height) items-center gap-1 ${leave === 'back' ? 'ps-1 pe-4' : 'ps-4 pe-2'}`}>
          {leave === 'back' && button}
          <h1 className="min-w-0 flex-1 truncate text-xl font-bold">
            <bdi>{title}</bdi>
          </h1>
          {leave === 'close' && button}
        </div>
      </header>
      <main className="flex-1 px-4 pt-4 pb-8">{children}</main>
      <footer className="sticky bottom-0 z-10 border-t border-line bg-canvas px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
        {footer}
      </footer>
    </div>
  );
}

export const primaryButton =
  'min-h-12 rounded-xl bg-accent px-3 font-bold text-on-accent active:opacity-80 disabled:opacity-50';
export const outlineButton =
  'min-h-12 rounded-xl border border-line px-3 font-semibold active:bg-surface-raised disabled:opacity-50';
