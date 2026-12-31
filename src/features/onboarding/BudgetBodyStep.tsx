import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { BIG3_LABELS } from '../../config/profileOptions.ts';
import type { Big3Family } from '../../db/types.ts';
import { Group, TextField } from '../../components/fields.tsx';
import type { DraftErrors, ProfileDraft } from './profileDraft.ts';
import type { StepProps } from './OnboardingWizard.tsx';

const CURRENCIES = [
  { value: 'EGP', label: 'جنيه' },
  { value: 'USD', label: 'دولار' },
] as const;

const LENGTHS = [
  { value: 'short', label: 'قصير' },
  { value: 'avg', label: 'عادي' },
  { value: 'long', label: 'طويل' },
] as const;

const LIFTS = Object.keys(BIG3_LABELS) as Big3Family[];
const OPTIONAL_FIELDS = ['weight', 'height', 'femurFeel', 'armFeel', ...LIFTS] as const;

function hasOptional(source: ProfileDraft | DraftErrors): boolean {
  return OPTIONAL_FIELDS.some((field) => Boolean((source as Partial<ProfileDraft>)[field]));
}

export function BudgetBodyStep({ draft, update, errors }: StepProps) {
  const [open, setOpen] = useState(() => hasOptional(draft));
  // A field with an error must never stay hidden. Stays open once the error is fixed.
  if (!open && hasOptional(errors)) setOpen(true);

  const feelChoices = (field: 'femurFeel' | 'armFeel') => (
    <div className="grid grid-cols-3 gap-2">
      {LENGTHS.map(({ value, label }) => (
        <ChoiceChip
          key={value}
          selected={draft[field] === value}
          // Tapping the selected answer clears it, since the question is optional.
          onClick={() => update({ [field]: draft[field] === value ? undefined : value })}
          className="rounded-xl"
        >
          {label}
        </ChoiceChip>
      ))}
    </div>
  );

  return (
    <>
      <Group title="ميزانية المكملات في الشهر" note="لو مش بتشتري مكملات، سيبها فاضية.">
        <div className="flex items-start gap-2">
          <div className="flex-1">
            <TextField
              label="المبلغ"
              value={draft.budget}
              onChange={(budget) => update({ budget })}
              error={errors.budget}
              unit={draft.currency === 'EGP' ? 'جنيه' : 'دولار'}
              placeholder="0"
            />
          </div>
          <div className="mt-7.5 flex gap-2">
            {CURRENCIES.map(({ value, label }) => (
              <ChoiceChip
                key={value}
                selected={draft.currency === value}
                onClick={() => update({ currency: value })}
                className="min-h-12 rounded-xl px-3"
              >
                {label}
              </ChoiceChip>
            ))}
          </div>
        </div>
      </Group>

      <div className="rounded-2xl border border-line">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-start"
        >
          <span>
            <span className="block font-semibold">جسمك وأرقامك</span>
            <span className="block text-sm text-ink-muted">اختياري، تقدر تعدّلها بعدين</span>
          </span>
          <ChevronDown aria-hidden className={`size-5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>

        {open && (
          <div className="space-y-6 border-t border-line p-4">
            <div className="grid grid-cols-2 items-start gap-3">
              <TextField
                label="وزنك"
                value={draft.weight}
                onChange={(weight) => update({ weight })}
                error={errors.weight}
                unit={draft.unit}
              />
              <TextField
                label="طولك"
                value={draft.height}
                onChange={(height) => update({ height })}
                error={errors.height}
                unit="سم"
              />
            </div>
            <Group title="فخذك طوله إيه؟" note="لو بتضطر تميل قدام أوي في الـ&nbsp;Squat، غالباً فخذك طويل.">
              {feelChoices('femurFeel')}
            </Group>
            <Group title="ودراعك؟" note="لو إيدك بتعدّي نص فخذك وانت واقف مفرود، غالباً دراعك طويل.">
              {feelChoices('armFeel')}
            </Group>
            <Group title="أعلى وزن لعدّة واحدة (1RM)" note="تقريبي كفاية، ولو مش عارف سيبها فاضية.">
              {LIFTS.map((lift) => (
                <TextField
                  key={lift}
                  label={BIG3_LABELS[lift]}
                  value={draft[lift]}
                  onChange={(value) => update({ [lift]: value })}
                  error={errors[lift]}
                  unit={draft.unit}
                />
              ))}
            </Group>
          </div>
        )}
      </div>
    </>
  );
}
