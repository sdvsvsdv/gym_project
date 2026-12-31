import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Notice } from '../../../components/Toast.tsx';
import { WEEKDAYS } from '../../../config/profileOptions.ts';
import type { ISODate } from '../../../db/types.ts';
import { formatDay, weekdayOf } from '../../../utils/dates.ts';
import { useAttendance } from '../attendanceStore.ts';
import { CheckInForm } from './CheckInForm.tsx';

/** View or fix the check-in of one day from the week strip. */
export function DaySheet({ date, onClose }: { date: ISODate; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const entry = useAttendance((state) => state.entries.find((candidate) => candidate.date === date));
  // The page's toast would sit behind this sheet.
  const [notice, setNotice] = useState<Notice>();

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="day-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="sheet fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl border-t border-line bg-surface text-ink sm:border-x"
    >
      <div className="px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <div className="flex items-center justify-between gap-3">
          <h2 id="day-title" tabIndex={-1} className="text-lg font-bold outline-none">
            {WEEKDAYS[weekdayOf(date)]} {formatDay(date)}
          </h2>
          <button
            type="button"
            aria-label="اقفل"
            onClick={() => dialog.current?.close()}
            className="-me-2 grid size-11 place-items-center rounded-full text-ink-muted active:bg-surface-raised"
          >
            <X aria-hidden className="size-6" />
          </button>
        </div>
        <p role={notice?.kind === 'error' ? 'alert' : 'status'} className="mb-3 min-h-6 text-sm text-ink-muted">
          {notice?.text ?? (entry ? 'أي تعديل بيتحفظ على طول.' : 'عملت إيه في اليوم ده؟')}
        </p>
        <CheckInForm date={date} entry={entry} onNotice={setNotice} />
      </div>
    </dialog>
  );
}
