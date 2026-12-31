import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { useEffect } from 'react';

export interface Notice {
  kind: 'success' | 'error';
  text: string;
}

/** Sits above the bottom nav and coach button. Errors stay until closed, successes fade out. */
export function Toast({ notice, onClose }: { notice: Notice | null; onClose: () => void }) {
  useEffect(() => {
    if (notice?.kind !== 'success') return;
    const timer = setTimeout(onClose, 5000);
    return () => clearTimeout(timer);
  }, [notice, onClose]);

  const Icon = notice?.kind === 'error' ? CircleAlert : CircleCheck;

  return (
    <div
      role={notice?.kind === 'error' ? 'alert' : 'status'}
      className="fixed inset-x-0 bottom-[calc(var(--nav-height)+var(--dock-height)+env(safe-area-inset-bottom)+5.5rem)] z-20 mx-auto max-w-md px-4 empty:hidden"
    >
      {notice && (
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface-raised py-2 ps-4 pe-2 shadow-lg shadow-black/50">
          <Icon
            aria-hidden
            className={`size-6 shrink-0 ${notice.kind === 'success' ? 'text-accent' : 'text-ink'}`}
          />
          <p className="flex-1 py-1 leading-relaxed font-medium">{notice.text}</p>
          <button
            type="button"
            aria-label="اقفل الرسالة"
            onClick={onClose}
            className="grid size-11 shrink-0 place-items-center rounded-full text-ink-muted active:bg-surface"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
      )}
    </div>
  );
}
