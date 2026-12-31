import { ChevronDown, Timer } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { ChoiceChip } from '../../../components/ChoiceChip.tsx';
import type { WorkoutPrefs } from '../../../db/types.ts';
import { setRestSound, startRest, useRest } from '../restTimer.ts';
import { canKeepAwake, useWakeLockStatus } from '../useWakeLock.ts';
import { savePrefs, useWorkouts } from '../workoutStore.ts';

const REST_PRESETS = [60, 90, 120, 180, 240];

interface SwitchRowProps {
  label: string;
  note?: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

function SwitchRow({ label, note, checked, disabled, onChange }: SwitchRowProps) {
  const id = useId();
  return (
    <div className="flex min-h-12 items-center gap-3">
      <div className="min-w-0 flex-1">
        <p id={id} className="font-medium">
          {label}
        </p>
        {note && <p className="text-sm leading-relaxed text-ink-muted">{note}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="grid h-11 w-14 shrink-0 place-items-center disabled:opacity-40"
      >
        <span className={`flex h-7 w-12 rounded-full p-1 ${checked ? 'justify-end bg-accent' : 'bg-line'}`}>
          <span className={`size-5 rounded-full ${checked ? 'bg-on-accent' : 'bg-ink-muted'}`} />
        </span>
      </button>
    </div>
  );
}

/** Rest timer and screen settings, folded away until needed. `children` go last. */
export function SessionTools({ children }: { children?: ReactNode }) {
  const prefs = useWorkouts((state) => state.prefs);
  const resting = useRest((state) => state.endsAt !== undefined);
  const refused = useWakeLockStatus((state) => state.refused);
  const save = (changes: Partial<WorkoutPrefs>) => void savePrefs(changes);

  return (
    <details className="group rounded-2xl border border-line bg-surface px-3">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 [&::-webkit-details-marker]:hidden">
        <Timer aria-hidden className="size-5 shrink-0 text-ink-muted" />
        <span className="font-semibold">الراحة والشاشة</span>
        <span className="ms-auto text-sm text-ink-muted tabular-nums">{prefs.restSec}ث</span>
        <ChevronDown aria-hidden className="size-5 text-ink-muted group-open:rotate-180" />
      </summary>
      <div className="space-y-2 pb-3">
        <div role="group" aria-label="وقت الراحة" className="grid grid-cols-5 gap-1.5">
          {REST_PRESETS.map((seconds) => (
            <ChoiceChip
              key={seconds}
              selected={prefs.restSec === seconds}
              onClick={() => {
                save({ restSec: seconds });
                if (resting) startRest(seconds, prefs.sound);
              }}
              className="rounded-xl text-sm tabular-nums"
            >
              {seconds}ث
            </ChoiceChip>
          ))}
        </div>
        <button
          type="button"
          onClick={() => startRest(prefs.restSec, prefs.sound)}
          className="min-h-11 w-full rounded-xl border border-line font-semibold active:bg-surface-raised"
        >
          {resting ? 'ابدأ الراحة من الأول' : 'ابدأ راحة دلوقتي'}
        </button>
        <SwitchRow
          label="ابدأ الراحة لوحدها بعد كل مجموعة"
          checked={prefs.autoRest}
          onChange={(autoRest) => save({ autoRest })}
        />
        <SwitchRow
          label="صوت خفيف لما الراحة تخلص"
          note="مع هزة لو موبايلك بيدعمها."
          checked={prefs.sound}
          onChange={(sound) => {
            setRestSound(sound);
            save({ sound });
          }}
        />
        <SwitchRow
          label="إبقاء الشاشة منوّرة"
          note={
            !canKeepAwake
              ? 'متصفحك مش بيدعمها. طوّل وقت قفل الشاشة من إعدادات الموبايل.'
              : refused && prefs.keepAwake
                ? 'الموبايل رفض دلوقتي، غالباً عشان وضع توفير البطارية.'
                : 'التنبيه محتاج الشاشة منوّرة عشان يوصلك في وقته.'
          }
          checked={canKeepAwake && prefs.keepAwake}
          disabled={!canKeepAwake}
          onChange={(keepAwake) => save({ keepAwake })}
        />
        {children}
      </div>
    </details>
  );
}
