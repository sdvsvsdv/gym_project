import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

interface SheetProps {
  title: string;
  onClose: () => void;
  /** Receives `close`, which plays the closing motion before `onClose`. */
  children: ReactNode | ((close: () => void) => ReactNode);
}

/** Bottom sheet that is open for as long as it is rendered. */
export function Sheet({ title, onClose, children }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const close = () => dialog.current?.close();

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={id}
      // React passes on the closing of a sheet opened from inside this one, which must stay open.
      onClose={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      // The content fills the dialog, so a click on the element itself is a backdrop tap.
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="sheet fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl border-t border-line bg-surface text-start text-ink sm:border-x"
    >
      <div className="px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 bg-surface px-4 py-2">
          <h2 id={id} tabIndex={-1} className="min-w-0 text-lg font-bold wrap-anywhere outline-none">
            {title}
          </h2>
          <button
            type="button"
            aria-label="اقفل"
            onClick={close}
            className="-me-2 grid size-11 shrink-0 place-items-center rounded-full text-ink-muted active:bg-surface-raised"
          >
            <X aria-hidden className="size-6" />
          </button>
        </div>
        {typeof children === 'function' ? children(close) : children}
      </div>
    </dialog>
  );
}

interface ConfirmSheetProps {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}

/** Last check before something is gone. */
export function ConfirmSheet({ title, children, confirmLabel, cancelLabel, onConfirm, onClose }: ConfirmSheetProps) {
  return (
    <Sheet title={title} onClose={onClose}>
      {(close) => (
        <>
          <p className="leading-relaxed text-ink-muted">{children}</p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => {
                close();
                onConfirm();
              }}
              className="min-h-12 flex-1 rounded-xl bg-ink px-3 font-semibold text-canvas active:opacity-80"
            >
              {confirmLabel}
            </button>
            <button
              type="button"
              onClick={close}
              className="min-h-12 flex-1 rounded-xl border border-line px-3 font-semibold active:bg-surface-raised"
            >
              {cancelLabel}
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}
