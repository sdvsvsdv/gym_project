import { useEffect, useRef } from 'react';

interface DeleteSheetProps {
  name: string;
  busy: boolean;
  failed: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Last check before a custom exercise is gone for good. */
export function DeleteSheet({ name, busy, failed, onConfirm, onCancel }: DeleteSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="delete-title"
      onClose={onCancel}
      className="sheet fixed inset-x-0 top-auto bottom-0 mx-auto w-full max-w-md rounded-t-3xl border-t border-line bg-surface px-4 pt-5 pb-[calc(env(safe-area-inset-bottom)+1rem)] text-ink sm:border-x"
    >
      <h2 id="delete-title" tabIndex={-1} className="text-lg font-bold wrap-anywhere outline-none">
        تمسح «<bdi>{name}</bdi>»؟
      </h2>
      <p className="mt-2 leading-relaxed text-ink-muted">
        هتتمسح من مكتبتك هي واللينك والكابشن بتوعها، ومش هترجع غير من نسخة احتياطية.
      </p>
      {failed && (
        <p role="alert" className="mt-3 rounded-xl bg-surface-raised p-3 leading-relaxed">
          المسح ماكملش. جرّب تاني.
        </p>
      )}
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="min-h-12 flex-1 rounded-xl bg-ink px-3 font-semibold text-canvas active:opacity-80 disabled:opacity-50"
        >
          امسحها
        </button>
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          disabled={busy}
          className="min-h-12 flex-1 rounded-xl border border-line px-3 font-semibold active:bg-surface-raised disabled:opacity-50"
        >
          سيبها
        </button>
      </div>
    </dialog>
  );
}
