import { TriangleAlert } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { hasSecrets, type Backup, type TableCounts } from '../../db/backup.ts';
import { TABLE_NAMES } from '../../db/database.ts';
import { TABLE_LABELS } from '../../db/tableLabels.ts';
import { formatDateTime } from '../../utils/dates.ts';

interface RestorePreviewProps {
  backup: Backup;
  currentCounts: TableCounts;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Shows what a restore would replace. Nothing is written until the user confirms.
 * The title takes the initial focus, so a stray Enter cannot confirm.
 */
export function RestorePreview({ backup, currentCounts, busy, onConfirm, onCancel }: RestorePreviewProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="restore-title"
      onClose={onCancel}
      className="sheet fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl border-t border-line bg-surface text-ink sm:border-x"
    >
      <div className="px-4 pt-5">
        <h2 id="restore-title" tabIndex={-1} className="text-lg font-bold outline-none">
          راجع قبل ما تسترجع
        </h2>
        <p className="mt-1 text-sm text-ink-muted tabular-nums">
          نسخة يوم {formatDateTime(backup.exportedAt)}
        </p>
        <p className="mt-3 flex gap-3 rounded-2xl bg-surface-raised p-3 leading-relaxed">
          <TriangleAlert aria-hidden className="mt-1 size-5 shrink-0" />
          الاسترجاع هيمسح البيانات اللي على الجهاز ويحط بيانات النسخة مكانها.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          {hasSecrets(backup)
            ? 'النسخة فيها مفاتيح اتصال أو دعوة، وهتحل محل اللي على الجهاز.'
            : 'النسخة مفيهاش مفاتيح اتصال أو دعوة. لو عندك مفاتيح على الجهاز هتفضل زي ما هي.'}
        </p>

        <table className="mt-3 w-full text-sm tabular-nums">
          <thead className="text-ink-muted">
            <tr>
              <th className="py-2 text-start font-medium">الجدول</th>
              <th className="w-20 py-2 text-center font-medium">دلوقتي</th>
              <th className="w-20 py-2 text-center font-medium">في النسخة</th>
            </tr>
          </thead>
          <tbody>
            {TABLE_NAMES.map((name) => {
              const current = currentCounts[name];
              const next = backup.tables[name].length;
              return (
                <tr key={name} className={`border-t border-line ${current === next ? 'text-ink-muted' : ''}`}>
                  <th className="py-2 text-start font-normal">{TABLE_LABELS[name]}</th>
                  <td className="text-center">{current}</td>
                  <td className="text-center font-semibold">{next}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="sticky bottom-0 flex gap-2 border-t border-line bg-surface px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="min-h-12 flex-1 rounded-xl bg-accent px-3 font-semibold text-on-accent active:opacity-80 disabled:opacity-50"
        >
          تأكيد الاسترجاع
        </button>
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          disabled={busy}
          className="min-h-12 flex-1 rounded-xl border border-line px-3 font-semibold active:bg-surface-raised disabled:opacity-50"
        >
          إلغاء
        </button>
      </div>
    </dialog>
  );
}
