import { Database, DatabaseBackup, Download, ShieldCheck, Upload } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Toast, type Notice } from '../../components/Toast.tsx';
import { BackupError, exportBackup, parseBackup, restoreBackup, type Backup } from '../../db/backup.ts';
import { TABLE_NAMES } from '../../db/database.ts';
import { ensureSeeded } from '../../db/seed.ts';
import { readStorageStatus, requestPersistentStorage, type StorageStatus } from '../../db/storage.ts';
import { TABLE_LABELS } from '../../db/tableLabels.ts';
import { formatDateTime } from '../../utils/dates.ts';
import { RestorePreview } from './RestorePreview.tsx';
import { useDbOverview } from './useDbOverview.ts';

const HEALTH = {
  loading: 'بنفتح قاعدة البيانات…',
  ready: 'قاعدة البيانات شغالة تمام',
  error: 'المتصفح مانع حفظ البيانات. لو فاتح تصفح خفي، افتح التطبيق من نافذة عادية.',
};

function formatMegabytes(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function DataBackupSection() {
  const overview = useDbOverview();
  const [storage, setStorage] = useState<StorageStatus>({});
  const [includeSecrets, setIncludeSecrets] = useState(false);
  const [incoming, setIncoming] = useState<Backup | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const closeNotice = useCallback(() => setNotice(null), []);

  const ready = overview.status === 'ready';
  const counts = ready ? overview.counts : undefined;

  useEffect(() => {
    void readStorageStatus().then(setStorage);
  }, [counts]);

  /** Runs one action at a time and turns any failure into a readable message. */
  async function run(action: () => Promise<Notice | null>, failure: string) {
    setBusy(true);
    setNotice(null);
    try {
      setNotice(await action());
    } catch (error) {
      if (!(error instanceof BackupError)) console.warn(error);
      setNotice({ kind: 'error', text: error instanceof BackupError ? error.message : failure });
    } finally {
      setBusy(false);
    }
  }

  const handleExport = () =>
    run(async () => {
      await exportBackup({ includeSecrets });
      setIncludeSecrets(false);
      return { kind: 'success', text: 'النسخة الاحتياطية جاهزة. احفظها في مكان أمان.' };
    }, 'التصدير ماكملش. جرّب تاني.');

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // lets the same file be picked again
    if (!file) return;
    void run(async () => {
      setIncoming(parseBackup(await file.text()));
      return null;
    }, 'مقدرناش نقرا الملف. جرّب تختاره تاني.');
  };

  const handleRestore = (backup: Backup) => {
    void run(async () => {
      await restoreBackup(backup);
      // Backups from before the exercise library come back without it. The restore itself is done,
      // so a failure here must not be reported as one: the next start fills the gap.
      await ensureSeeded().catch((error: unknown) => console.warn(error));
      return { kind: 'success', text: 'تمام يا بطل، بياناتك رجعت.' };
    }, 'الاسترجاع ماكملش، وبياناتك القديمة زي ما هي.').then(() => setIncoming(null));
  };

  const handlePersist = () =>
    run(async () => {
      const granted = await requestPersistentStorage();
      setStorage(await readStorageStatus());
      return granted
        ? { kind: 'success', text: 'اتثبّتت. المتصفح مش هيمسح بياناتك من نفسه.' }
        : { kind: 'error', text: 'المتصفح ماوافقش دلوقتي. ضيف التطبيق للشاشة الرئيسية وجرّب تاني.' };
    }, 'التثبيت ماكملش. جرّب تاني.');

  return (
    <div>
      <div className="space-y-3">
        <section className="rounded-2xl border border-line bg-surface p-4">
          <h2 className="flex items-center gap-2.5 font-semibold">
            <Database aria-hidden className="size-5 text-ink-muted" />
            بياناتك على الجهاز
          </h2>
          <p role="status" className="mt-3 flex items-baseline gap-2 leading-relaxed">
            <span
              aria-hidden
              className={`size-2 shrink-0 rounded-full ${ready ? 'bg-accent' : 'border border-ink-muted'}`}
            />
            {HEALTH[overview.status]}
          </p>

          {ready && (
            <>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">آخر نسخة احتياطية</dt>
                  <dd className="tabular-nums">
                    {overview.lastBackupAt
                      ? formatDateTime(overview.lastBackupAt)
                      : 'لسه معملتش نسخة احتياطية'}
                  </dd>
                </div>
                {storage.usageBytes !== undefined && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-muted">مساحة التطبيق وبياناته</dt>
                    <dd className="tabular-nums">
                      <bdi dir="ltr">{formatMegabytes(storage.usageBytes)}</bdi>
                    </dd>
                  </div>
                )}
              </dl>

              <h3 className="mt-4 mb-2 text-sm text-ink-muted">عدد السجلات</h3>
              <dl className="grid grid-cols-2 gap-x-6 text-sm">
                {TABLE_NAMES.map((name) => (
                  <div key={name} className="flex justify-between gap-2 border-t border-line py-2">
                    <dt>{TABLE_LABELS[name]}</dt>
                    <dd className="font-semibold tabular-nums">{overview.counts[name]}</dd>
                  </div>
                ))}
              </dl>

              {storage.persisted === true && (
                <p className="mt-3 flex items-center gap-2 text-sm text-ink-muted">
                  <ShieldCheck aria-hidden className="size-5 text-accent" />
                  حفظ البيانات متثبّت على الجهاز ده.
                </p>
              )}
              {storage.persisted === false && (
                <>
                  <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                    لو مساحة الموبايل قربت تخلص، المتصفح ممكن يمسح بياناتك. ثبّتها عشان مايحصلش.
                  </p>
                  <button
                    type="button"
                    onClick={handlePersist}
                    disabled={busy}
                    className="mt-2 flex min-h-11 items-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold active:bg-surface-raised disabled:opacity-50"
                  >
                    <ShieldCheck aria-hidden className="size-5" />
                    تثبيت حفظ البيانات
                  </button>
                </>
              )}
            </>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-surface p-4">
          <h2 className="flex items-center gap-2.5 font-semibold">
            <DatabaseBackup aria-hidden className="size-5 text-ink-muted" />
            النسخة الاحتياطية
          </h2>
          <p className="mt-2 leading-relaxed text-ink-muted">
            ملف واحد فيه كل بياناتك، ترجّعها منه على أي جهاز.
          </p>

          <button
            type="button"
            onClick={handleExport}
            disabled={!ready || busy}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 font-semibold text-on-accent active:opacity-80 disabled:opacity-50"
          >
            <Download aria-hidden className="size-5" />
            تصدير نسخة احتياطية
          </button>
          <label className="flex min-h-11 items-center gap-3 py-2 text-sm leading-relaxed text-ink-muted">
            <input
              type="checkbox"
              checked={includeSecrets}
              onChange={(event) => setIncludeSecrets(event.target.checked)}
              disabled={!ready || busy}
              className="size-5 shrink-0 accent-accent"
            />
            تضمين مفاتيح الاتصال والدعوة الشخصية (غير مستحسن للمشاركة)
          </label>

          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={!ready || busy}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-line px-4 font-semibold active:bg-surface-raised disabled:opacity-50"
          >
            <Upload aria-hidden className="size-5" />
            استيراد نسخة احتياطية
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            onChange={handleFile}
            className="hidden"
          />
        </section>
      </div>

      {incoming && counts && (
        <RestorePreview
          backup={incoming}
          currentCounts={counts}
          busy={busy}
          onConfirm={() => handleRestore(incoming)}
          onCancel={() => setIncoming(null)}
        />
      )}
      <Toast notice={notice} onClose={closeNotice} />
    </div>
  );
}
