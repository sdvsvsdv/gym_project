import { useId, useRef } from 'react';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { ADDON_LABELS, DISCIPLINE_LABELS, MIX_PRESETS } from '../../config/profileOptions.ts';
import type { AddonFocus, Discipline } from '../../db/types.ts';
import { DISCIPLINES, MIX_STEP, setShare, type GoalMix } from '../../engine/goalMix.ts';
import { Group } from '../../components/fields.tsx';
import type { ProfileDraft } from './profileDraft.ts';

const ADDONS = Object.keys(ADDON_LABELS) as AddonFocus[];

function sameMix(a: GoalMix, b: GoalMix): boolean {
  return DISCIPLINES.every((key) => a[key] === b[key]);
}

type GoalFields = Pick<ProfileDraft, 'goalMix' | 'addons'>;

interface GoalStepProps {
  draft: GoalFields;
  update: (changes: Partial<GoalFields>) => void;
}

export function GoalStep({ draft, update }: GoalStepProps) {
  const id = useId();
  // Mix from before the current slider started moving. Balancing against it, rather than the
  // last frame, means dragging to 100 and back restores the other sliders exactly.
  const anchor = useRef<{ key: Discipline; mix: GoalMix } | null>(null);

  const moveSlider = (key: Discipline, value: number) => {
    if (anchor.current?.key !== key) anchor.current = { key, mix: draft.goalMix };
    update({ goalMix: setShare(anchor.current.mix, key, value) });
  };

  const applyPreset = (mix: GoalMix) => {
    anchor.current = null;
    update({ goalMix: mix });
  };

  const toggleAddon = (addon: AddonFocus) =>
    update({
      addons: draft.addons.includes(addon)
        ? draft.addons.filter((item) => item !== addon)
        : [...draft.addons, addon],
    });

  return (
    <>
      <Group title="اختيار سريع">
        <div className="flex flex-wrap gap-2">
          {MIX_PRESETS.map(({ label, mix }) => (
            <ChoiceChip key={label} selected={sameMix(mix, draft.goalMix)} onClick={() => applyPreset(mix)}>
              {label}
            </ChoiceChip>
          ))}
        </div>
      </Group>

      <Group title="أو اعمل الميكس بتاعك" note="حرّك أي واحد، والباقي بيتظبط لوحده على 100%.">
        <div className="rounded-2xl border border-line bg-surface px-4 py-2">
          {DISCIPLINES.map((key) => {
            const { name, hint } = DISCIPLINE_LABELS[key];
            const share = draft.goalMix[key];
            return (
              <div key={key} className="py-2">
                <div className="flex items-baseline gap-2">
                  <label htmlFor={`${id}-${key}`} className="font-semibold">
                    {name}
                  </label>
                  <span className="text-sm text-ink-muted">{hint}</span>
                  <output htmlFor={`${id}-${key}`} className="ms-auto font-bold tabular-nums">
                    <bdi dir="ltr">{share}%</bdi>
                  </output>
                </div>
                <input
                  id={`${id}-${key}`}
                  type="range"
                  min={0}
                  max={100}
                  step={MIX_STEP}
                  value={share}
                  onChange={(event) => moveSlider(key, event.target.valueAsNumber)}
                  className="h-11 w-full touch-pan-y accent-accent"
                />
              </div>
            );
          })}
        </div>
      </Group>

      <Group title="عايز تركيز زيادة على حاجة؟" note="اختار اللي يعجبك، أو سيبها فاضية.">
        <div className="flex flex-wrap gap-2">
          {ADDONS.map((addon) => (
            <ChoiceChip key={addon} selected={draft.addons.includes(addon)} onClick={() => toggleAddon(addon)}>
              {ADDON_LABELS[addon]}
            </ChoiceChip>
          ))}
        </div>
      </Group>
    </>
  );
}
