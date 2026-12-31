import { MessageCircle } from 'lucide-react';
import { useRef } from 'react';
import { CoachDrawer } from './CoachDrawer.tsx';

/** Floating coach button on every screen, above the bottom nav on the left (RTL end) edge. */
export function CoachFab() {
  const drawer = useRef<HTMLDialogElement>(null);

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--nav-height)+var(--dock-height)+env(safe-area-inset-bottom)+1rem)] z-10 mx-auto flex max-w-md justify-end px-4">
        <button
          type="button"
          aria-label="افتح الكوتش"
          aria-haspopup="dialog"
          onClick={() => drawer.current?.showModal()}
          className="pointer-events-auto grid size-14 place-items-center rounded-full bg-accent text-on-accent shadow-lg shadow-black/60 active:scale-95"
        >
          <MessageCircle aria-hidden className="size-7" />
        </button>
      </div>
      <CoachDrawer ref={drawer} />
    </>
  );
}
