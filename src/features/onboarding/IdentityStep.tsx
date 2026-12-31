import { Minus, Plus } from 'lucide-react';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { Group, TextField } from '../../components/fields.tsx';
import { changeUnit, NICKNAME_MAX } from './profileDraft.ts';
import type { StepProps } from './OnboardingWizard.tsx';

const TONES = [
  { value: 'egyptian_coach', title: 'صاحبك الكوتش بالمصري', sample: '«عاش يا بطل، زوّد 2.5 كيلو المرة الجاية.»' },
  { value: 'concise_pro', title: 'مختصر ومباشر', sample: '«المرة الجاية: +2.5 كجم.»' },
] as const;

const UNITS = [
  { value: 'kg', label: 'كيلو (kg)' },
  { value: 'lb', label: 'باوند (lb)' },
] as const;

function formatHour(hour: number): string {
  return `${hour % 12 || 12}:00 ${hour < 12 ? 'صباحاً' : 'مساءً'}`;
}

const STEPPER_BUTTON =
  'grid size-12 place-items-center rounded-xl border border-line bg-surface active:bg-surface-raised';

export function IdentityStep({ draft, update, errors }: StepProps) {
  const shiftBedtime = (hours: number) => update({ bedtimeHour: (draft.bedtimeHour + hours + 24) % 24 });

  return (
    <>
      <TextField
        label="أناديك بإيه؟"
        value={draft.nickname}
        onChange={(nickname) => update({ nickname })}
        error={errors.nickname}
        placeholder="اسمك أو اسم الشهرة"
        maxLength={NICKNAME_MAX}
      />

      <Group title="تحب أكلمك إزاي؟">
        <div className="space-y-2">
          {TONES.map(({ value, title, sample }) => (
            <ChoiceChip
              key={value}
              selected={draft.preferredTone === value}
              onClick={() => update({ preferredTone: value })}
              className="w-full rounded-2xl px-4 py-3 text-start"
            >
              <span className="block font-semibold">{title}</span>
              <span className="block text-sm text-ink-muted">{sample}</span>
            </ChoiceChip>
          ))}
        </div>
      </Group>

      <Group title="بتحسب الأوزان بإيه؟">
        <div className="grid grid-cols-2 gap-2">
          {UNITS.map(({ value, label }) => (
            <ChoiceChip
              key={value}
              selected={draft.unit === value}
              onClick={() => update(changeUnit(draft, value))}
              className="rounded-xl px-3"
            >
              {label}
            </ChoiceChip>
          ))}
        </div>
      </Group>

      <Group title="بتنام الساعة كام؟" note="علشان أنبهك بدري على الكافيين ومشروبات الطاقة.">
        <div className="flex items-center justify-between gap-3">
          <button type="button" aria-label="أبدر ساعة" onClick={() => shiftBedtime(-1)} className={STEPPER_BUTTON}>
            <Minus aria-hidden className="size-5" />
          </button>
          <output className="text-xl font-bold tabular-nums">{formatHour(draft.bedtimeHour)}</output>
          <button type="button" aria-label="أأخر ساعة" onClick={() => shiftBedtime(1)} className={STEPPER_BUTTON}>
            <Plus aria-hidden className="size-5" />
          </button>
        </div>
      </Group>
    </>
  );
}
