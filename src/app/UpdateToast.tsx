import { useAppUpdate } from './useAppUpdate.ts';

/** Shown under the header only while a new version is waiting. */
export function UpdateToast() {
  const { updateReady, applyUpdate, dismissUpdate } = useAppUpdate();

  return (
    <div
      role="status"
      className="fixed inset-x-0 top-[calc(var(--header-height)+env(safe-area-inset-top)+0.5rem)] z-20 mx-auto max-w-md px-4 empty:hidden"
    >
      {updateReady && (
        <div className="rounded-2xl border border-line bg-surface-raised p-4 shadow-lg shadow-black/50">
          <p className="font-medium">في تحديث جديد جاهز — حدّث لما تخلص مجموعتك</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={applyUpdate}
              className="min-h-11 flex-1 rounded-xl bg-accent px-4 font-semibold text-on-accent active:opacity-80"
            >
              تحديث
            </button>
            <button
              type="button"
              onClick={dismissUpdate}
              className="min-h-11 flex-1 rounded-xl border border-line px-4 font-medium active:bg-surface"
            >
              لاحقاً
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
