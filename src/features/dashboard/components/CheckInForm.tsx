import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { ChoiceChip } from '../../../components/ChoiceChip.tsx';
import {
  ATTENDANCE_STATUSES,
  MISSED_DAY_PLANS,
  MISS_REASONS,
  SCORES,
  type ScoreField,
} from '../../../config/attendanceOptions.ts';
import type { AttendanceEntry, ISODate } from '../../../db/types.ts';
import type { AttendanceChanges, AttendanceStatus } from '../../../engine/attendance.ts';
import type { Notice } from '../../../components/Toast.tsx';
import { useActiveProgram } from '../../programs/activeProgram.ts';
import { clearDay, logDay } from '../attendanceStore.ts';

const NOTE_LIMIT = 200;
const SCORE_VALUES = [1, 2, 3, 4, 5] as const;

const keysOf = <K extends string>(record: Record<K, unknown>) => Object.keys(record) as K[];

interface CheckInFormProps {
  date: ISODate;
  entry: AttendanceEntry | undefined;
  onNotice: (notice: Notice) => void;
}

/**
 * Everything about one day. Each tap saves on its own.
 * Give it a `key` per date, so unsaved input never moves to another day.
 */
export function CheckInForm({ date, entry, onNotice }: CheckInFormProps) {
  // A stored day needs a status, so scores tapped before it wait here.
  const [pendingScores, setPendingScores] = useState<Pick<AttendanceEntry, ScoreField>>({});
  const hasProgram = useActiveProgram() !== undefined;
  const [confirmClear, setConfirmClear] = useState(false);
  const scores = entry ?? pendingScores;
  const hasPending = !entry && keysOf(SCORES).some((field) => pendingScores[field] !== undefined);

  /** Resolves to whether it was saved. */
  const run = async (write: () => Promise<void>, savedText?: string): Promise<boolean> => {
    setConfirmClear(false);
    try {
      await write();
      if (savedText) onNotice({ kind: 'success', text: savedText });
      return true;
    } catch (error) {
      console.warn(error);
      onNotice({ kind: 'error', text: 'مقدرناش نحفظ. جرّب تاني.' });
      return false;
    }
  };
  const save = (changes: AttendanceChanges, savedText?: string) => run(() => logDay(date, changes), savedText);

  const chooseStatus = async (status: AttendanceStatus) => {
    if (await save({ ...(entry ? {} : pendingScores), status }, ATTENDANCE_STATUSES[status].saved)) {
      setPendingScores({});
    }
  };

  const chooseScore = (field: ScoreField, value: (typeof SCORE_VALUES)[number]) => {
    const next = scores[field] === value ? undefined : value;
    if (entry) void save({ [field]: next });
    else setPendingScores(({ [field]: _, ...rest }) => (next ? { ...rest, [field]: next } : rest));
  };

  return (
    <div className="space-y-5">
      <div role="group" aria-label="الحضور" className="grid grid-cols-2 gap-2">
        {keysOf(ATTENDANCE_STATUSES).map((status) => {
          const { label, icon: Icon } = ATTENDANCE_STATUSES[status];
          return (
            <ChoiceChip
              key={status}
              selected={entry?.status === status}
              onClick={() => void chooseStatus(status)}
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl px-2"
            >
              <Icon aria-hidden className="size-5 shrink-0" />
              {label}
            </ChoiceChip>
          );
        })}
      </div>

      {entry?.status === 'missed' && (
        <div className="space-y-4 rounded-xl bg-surface-raised p-3">
          <ChipRow
            title="إيه اللي حصل؟"
            options={MISS_REASONS}
            selected={entry.missReason}
            onSelect={(missReason) => void save({ missReason })}
          />
          <ChipRow
            title="نعوضها إزاي؟"
            options={MISSED_DAY_PLANS}
            selected={entry.rescheduleChoice}
            onSelect={(rescheduleChoice) => void save({ rescheduleChoice })}
          />
          <p className="text-sm leading-relaxed text-ink-muted">
            {hasProgram
              ? 'جدولك بيتظبط لوحده على اختيارك، والتمرينة الجاية هتلاقيها في صفحة التمرين.'
              : 'ده تذكير بس. فعّل برنامج من صفحة البرامج، وجدولك هيتظبط لوحده على اختيارك.'}
          </p>
        </div>
      )}

      <div className="space-y-3">
        {keysOf(SCORES).map((field) => {
          const { label, levels } = SCORES[field];
          const value = scores[field];
          return (
            <div key={field} role="group" aria-label={label}>
              <p className="mb-1.5 flex justify-between gap-3 text-sm">
                <span className="font-medium">{label}</span>
                <span className="text-ink-muted tabular-nums">
                  {value ? levels[value - 1] : `1 ${levels[0]} · 5 ${levels[4]}`}
                </span>
              </p>
              <div className="grid grid-cols-5 gap-2">
                {SCORE_VALUES.map((score) => (
                  <ChoiceChip
                    key={score}
                    selected={value === score}
                    onClick={() => chooseScore(field, score)}
                    className="rounded-xl tabular-nums"
                  >
                    {score}
                  </ChoiceChip>
                ))}
              </div>
            </div>
          );
        })}
        {hasPending && (
          <p role="status" className="text-sm leading-relaxed">
            اختار من فوق عملت إيه في اليوم ده، عشان الأرقام تتحفظ معاه.
          </p>
        )}
      </div>

      {entry && (
        <div className="space-y-1">
          <NoteField
            saved={entry.note ?? ''}
            onSave={(note) => save({ note: note || undefined }, 'الملاحظة اتحفظت.')}
          />
          <button
            type="button"
            onClick={() => {
              if (confirmClear) void run(() => clearDay(date), 'التسجيل اتمسح.');
              else setConfirmClear(true);
            }}
            className="min-h-11 text-sm font-medium text-ink-muted underline underline-offset-4"
          >
            {confirmClear ? 'متأكد؟ دوس تاني وهيتمسح' : 'امسح تسجيل اليوم ده'}
          </button>
        </div>
      )}
    </div>
  );
}

interface ChipRowProps<K extends string> {
  title: string;
  options: Record<K, string>;
  selected: K | undefined;
  /** `undefined` when the selected one is tapped again. */
  onSelect: (value: K | undefined) => void;
}

function ChipRow<K extends string>({ title, options, selected, onSelect }: ChipRowProps<K>) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id}>
      <h3 id={id} className="mb-2 font-medium">
        {title}
      </h3>
      <div className="flex flex-wrap gap-2">
        {keysOf(options).map((key) => (
          <ChoiceChip
            key={key}
            selected={selected === key}
            onClick={() => onSelect(selected === key ? undefined : key)}
            className="rounded-full px-4 text-sm"
          >
            {options[key]}
          </ChoiceChip>
        ))}
      </div>
    </div>
  );
}

function NoteField({ saved, onSave }: { saved: string; onSave: (note: string) => Promise<boolean> }) {
  const id = useId();
  /** `undefined` while nothing is being edited. */
  const [draft, setDraft] = useState<string>();
  const text = draft ?? saved;

  const submit = async () => {
    if (await onSave(text.trim())) setDraft(undefined);
  };

  return (
    <details className="group" open={saved !== '' || undefined}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
        {saved ? 'ملاحظتك' : 'ضيف ملاحظة'}
      </summary>
      <label htmlFor={id} className="sr-only">
        ملاحظة عن اليوم
      </label>
      <textarea
        id={id}
        dir="auto"
        rows={2}
        maxLength={NOTE_LIMIT}
        value={text}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="مثلاً: كتفي كان ناشف في الـ Bench"
        className="block w-full rounded-xl border border-line bg-canvas px-4 py-3 leading-relaxed outline-none placeholder:text-ink-muted focus:border-accent"
      />
      {text.trim() !== saved && (
        <div className="mt-2 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => void submit()}
            className="min-h-11 rounded-xl bg-accent px-5 font-semibold text-on-accent active:opacity-80"
          >
            احفظ الملاحظة
          </button>
          <bdi dir="ltr" className="text-sm text-ink-muted tabular-nums">
            {text.length}/{NOTE_LIMIT}
          </bdi>
        </div>
      )}
    </details>
  );
}
