import { useState } from 'react';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { Group, TextField } from '../../components/fields.tsx';
import { Sheet } from '../../components/Sheet.tsx';
import type { HiddenIntakeLog, ISODate } from '../../db/types.ts';
import { clockOf, GROUP_OF_CATEGORY, INTAKE_GROUPS, toTimestamp, type IntakeGroup } from '../../engine/nutritionEngine.ts';
import { addDays } from '../../utils/dates.ts';
import { parseNumber } from '../../utils/numbers.ts';
import { dayLabel, GROUP_LABELS } from './labels.ts';
import { saveIntake } from './nutritionStore.ts';
import { PRIMARY_BUTTON, TimeField, type Run } from './parts.tsx';

interface IntakeSheetProps {
  /** Missing: a new entry. */
  log?: HiddenIntakeLog;
  today: ISODate;
  run: Run;
  onClose: () => void;
}

type NumberField = 'kcal' | 'sugar' | 'caffeine' | 'servings';

function categoryOf(group: IntakeGroup, hasCaffeine: boolean): HiddenIntakeLog['category'] {
  if (group === 'drinks') return hasCaffeine ? 'coffee_addon' : 'sugar_drink';
  return ({ sauces: 'sauce', cheese: 'cheese', sweets: 'sweets', snacks: 'snack' } as const)[group];
}

/** Something that has no preset, or a fix to an entry. */
export function IntakeSheet({ log, today, run, onClose }: IntakeSheetProps) {
  const [start] = useState(() => clockOf(log?.timestamp ?? new Date()));
  const [draft, setDraft] = useState({
    label: log?.labelAr ?? '',
    group: log ? GROUP_OF_CATEGORY[log.category] : ('snacks' as IntakeGroup),
    kcal: log ? String(log.estKcal) : '',
    sugar: log ? String(log.estSugarG) : '',
    caffeine: log ? String(log.estCaffeineMg) : '',
    servings: String(log?.servings ?? 1),
    date: log?.date ?? today,
    time: start.time,
  });
  const [errors, setErrors] = useState<Partial<Record<NumberField | 'label' | 'time', string>>>({});
  const update = (changes: Partial<typeof draft>) => setDraft({ ...draft, ...changes });
  const dates = [today, addDays(today, -1)];
  if (!dates.includes(draft.date)) dates.push(draft.date);

  const save = async (close: () => void) => {
    const problems: typeof errors = {};
    const read = (field: NumberField, min: number, max: number) => {
      const value = draft[field].trim() === '' ? 0 : parseNumber(draft[field]);
      if (value === undefined || value < min || value > max) problems[field] = `اكتب رقم من ${min} لـ ${max}.`;
      return value ?? 0;
    };
    const estKcal = read('kcal', 0, 5000);
    const estSugarG = read('sugar', 0, 500);
    const estCaffeineMg = read('caffeine', 0, 1000);
    const servings = read('servings', 0.25, 20);
    if (draft.label.trim() === '') problems.label = 'اكتب اسم الحاجة.';
    if (!draft.time) problems.time = 'اختار الوقت.';
    else if (Date.parse(toTimestamp(draft.date, draft.time)) > Date.now()) problems.time = 'الوقت ده لسه ماجاش.';
    if (!problems.kcal && !problems.sugar && !problems.caffeine && estKcal + estSugarG + estCaffeineMg === 0) {
      problems.kcal = 'اكتب سعرات أو سكر أو كافيين.';
    }
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;
    const saved = await run(
      () =>
        saveIntake(
          {
            date: draft.date,
            timestamp: toTimestamp(draft.date, draft.time),
            category:
              log && GROUP_OF_CATEGORY[log.category] === draft.group
                ? log.category
                : categoryOf(draft.group, estCaffeineMg > 0),
            labelAr: draft.label.trim(),
            estKcal,
            estSugarG,
            estCaffeineMg,
            servings,
          },
          log?.id,
        ),
      log ? 'اتعدّل.' : 'اتسجل.',
    );
    if (saved) close();
  };

  const numberField = (field: NumberField, label: string, unit: string) => (
    <TextField
      label={label}
      value={draft[field]}
      onChange={(value) => update({ [field]: value })}
      error={errors[field]}
      unit={unit}
      placeholder="0"
    />
  );

  return (
    <Sheet title={log ? 'عدّل التسجيل' : 'سجّل حاجة تانية'} onClose={onClose}>
      {(close) => (
        <div className="space-y-4">
          <TextField
            label="اسمها"
            value={draft.label}
            onChange={(label) => update({ label })}
            error={errors.label}
            maxLength={60}
          />
          <Group title="النوع">
            <div className="flex flex-wrap gap-2">
              {INTAKE_GROUPS.map((group) => (
                <ChoiceChip
                  key={group}
                  selected={draft.group === group}
                  onClick={() => update({ group })}
                  className="rounded-xl px-3 text-sm"
                >
                  {GROUP_LABELS[group]}
                </ChoiceChip>
              ))}
            </div>
          </Group>
          <div className="grid grid-cols-2 items-start gap-3">
            {numberField('kcal', 'السعرات', 'kcal')}
            {numberField('sugar', 'السكر', 'g')}
            {numberField('caffeine', 'الكافيين', 'mg')}
            {numberField('servings', 'الكمية', '×')}
          </div>
          <Group title="اليوم">
            <div className="grid grid-cols-3 gap-2">
              {dates.map((date) => (
                <ChoiceChip
                  key={date}
                  selected={draft.date === date}
                  onClick={() => update({ date })}
                  className="rounded-xl px-1 text-sm"
                >
                  {dayLabel(date, today)}
                </ChoiceChip>
              ))}
            </div>
          </Group>
          <TimeField label="الساعة" value={draft.time} onChange={(time) => update({ time })} error={errors.time} />
          <p className="text-sm leading-relaxed text-ink-muted">الأرقام لحصة واحدة، والكمية بتضربها.</p>
          <button type="button" onClick={() => void save(close)} className={PRIMARY_BUTTON}>
            احفظ
          </button>
        </div>
      )}
    </Sheet>
  );
}
