import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { DAYS_PER_WEEK, EQUIPMENT_LABELS, EQUIPMENT_PRESETS, WEEKDAYS } from '../../config/profileOptions.ts';
import type { EquipmentTag } from '../../db/types.ts';
import { Group } from '../../components/fields.tsx';
import { changeDaysPerWeek, type DaysFields } from './profileDraft.ts';
import type { StepProps } from './OnboardingWizard.tsx';

const EQUIPMENT = Object.keys(EQUIPMENT_LABELS) as EquipmentTag[];

function sameTags(a: readonly EquipmentTag[], b: readonly EquipmentTag[]): boolean {
  return a.length === b.length && a.every((tag) => b.includes(tag));
}

interface DaysPickerProps {
  draft: DaysFields;
  update: (changes: Partial<DaysFields>) => void;
}

/** How many days a week, and which. */
export function DaysPicker({ draft, update }: DaysPickerProps) {
  const { daysPerWeek, preferredDays } = draft;

  const toggleDay = (day: number) =>
    update({
      preferredDays: preferredDays.includes(day)
        ? preferredDays.filter((item) => item !== day)
        : [...preferredDays, day].sort((a, b) => a - b),
    });

  return (
    <>
      <Group title="كام يوم في الأسبوع؟">
        <div className="grid grid-cols-5 gap-2">
          {DAYS_PER_WEEK.map((count) => (
            <ChoiceChip
              key={count}
              selected={daysPerWeek === count}
              onClick={() => update(changeDaysPerWeek(draft, count))}
              className="rounded-xl text-lg font-bold tabular-nums"
            >
              {count}
            </ChoiceChip>
          ))}
        </div>
      </Group>

      <Group title="أنهي أيام بتناسبك؟" note="مش لازم تلتزم بيها، دي بس عشان نرتب الجدول.">
        <div className="grid grid-cols-4 gap-2">
          {WEEKDAYS.map((label, day) => (
            <ChoiceChip
              key={label}
              selected={preferredDays.includes(day)}
              onClick={() => toggleDay(day)}
              className="rounded-xl px-1"
            >
              {label}
            </ChoiceChip>
          ))}
        </div>
        <p role="status" className="text-sm leading-relaxed text-ink-muted tabular-nums empty:hidden">
          {preferredDays.length !== daysPerWeek &&
            `عدد الأيام اللي مختارها ${preferredDays.length}، وانت قايل ${daysPerWeek} في الأسبوع. كمّل عادي، وظبّطها وقت ما تحب.`}
        </p>
      </Group>
    </>
  );
}

export function ScheduleStep({ draft, update }: StepProps) {
  const { availableEquipment } = draft;

  const toggleEquipment = (tag: EquipmentTag) =>
    update({
      availableEquipment: availableEquipment.includes(tag)
        ? availableEquipment.filter((item) => item !== tag)
        : [...availableEquipment, tag],
    });

  return (
    <>
      <DaysPicker draft={draft} update={update} />

      <Group title="إيه اللي متاح قدامك؟" note="لو جهاز مش موجود، هرشحلك بديل باللي عندك.">
        <div className="flex flex-wrap gap-2">
          {EQUIPMENT_PRESETS.map(({ label, tags }) => (
            <ChoiceChip
              key={label}
              selected={sameTags(tags, availableEquipment)}
              onClick={() => update({ availableEquipment: [...tags] })}
            >
              {label}
            </ChoiceChip>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 border-t border-line pt-3">
          {EQUIPMENT.map((tag) => (
            <ChoiceChip
              key={tag}
              selected={availableEquipment.includes(tag)}
              onClick={() => toggleEquipment(tag)}
              className="rounded-xl px-3 text-sm"
            >
              {EQUIPMENT_LABELS[tag]}
            </ChoiceChip>
          ))}
        </div>
        <p role="status" className="text-sm leading-relaxed text-ink-muted empty:hidden">
          {availableEquipment.length === 0 && 'مش مختار حاجة، فهنمشي على تمارين وزن الجسم.'}
        </p>
      </Group>
    </>
  );
}
