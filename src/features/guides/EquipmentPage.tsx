import { Check } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigationType, useSearchParams } from 'react-router-dom';
import { PageIntro } from '../../components/PageIntro.tsx';
import type { EquipmentGuide } from '../../db/types.ts';
import { isolateLatin } from '../../utils/text.ts';
import { BeltPlacement } from './BeltPlacement.tsx';
import { Bullets, Expandable } from './components.tsx';
import { useEquipmentGuides } from './useEquipmentGuides.ts';
import { BELT_LIFTS } from './visual/beltLifts.ts';

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 font-semibold">{title}</h3>
      {children}
    </div>
  );
}

/** Steps to tick off while putting the gear on. Forgotten when the card closes. */
function StepChecklist({ steps }: { steps: readonly string[] }) {
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  const toggle = (index: number) => {
    const next = new Set(done);
    if (!next.delete(index)) next.add(index);
    setDone(next);
  };
  return (
    <ol className="space-y-1.5">
      {steps.map((step, index) => (
        <li key={step}>
          <button
            type="button"
            role="checkbox"
            aria-checked={done.has(index)}
            onClick={() => toggle(index)}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl bg-surface-raised px-3 py-2 text-start leading-relaxed"
          >
            <span
              aria-hidden
              className={`grid size-6 shrink-0 place-items-center rounded-full border text-sm font-semibold ${
                done.has(index) ? 'border-accent bg-accent text-on-accent' : 'border-ink-muted text-ink-muted'
              }`}
            >
              {done.has(index) ? <Check className="size-4" /> : index + 1}
            </span>
            <span className={`min-w-0 ${done.has(index) ? 'text-ink-muted' : ''}`}>{isolateLatin(step)}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function GuideBody({ guide, belt }: { guide: EquipmentGuide; belt: ReactNode }) {
  return (
    <>
      <p className="leading-relaxed">{isolateLatin(guide.whenToUseAr)}</p>
      {guide.svgTemplateId === 'belt_placement' && belt}
      {guide.whenNotToUseAr && (
        <Part title="إمتى بلاش">
          <Bullets items={guide.whenNotToUseAr} tone="bg-caution" />
        </Part>
      )}
      {guide.variantsAr && (
        <Part title="الأنواع">
          <dl className="space-y-2">
            {guide.variantsAr.map(({ nameAr, noteAr }) => (
              <div key={nameAr} className="rounded-xl bg-surface-raised px-3 py-2 leading-relaxed">
                <dt className="font-semibold">{isolateLatin(nameAr)}</dt>
                <dd className="text-ink-muted">{isolateLatin(noteAr)}</dd>
              </div>
            ))}
          </dl>
        </Part>
      )}
      <Part title="المقاس والاختيار">
        <Bullets items={guide.sizingTipsAr} />
      </Part>
      <Part title="خطوة بخطوة">
        <StepChecklist steps={guide.howToWearStepsAr} />
      </Part>
      <Part title="غلطات مشهورة">
        <Bullets items={guide.commonMistakesAr} tone="bg-caution" />
      </Part>
    </>
  );
}

/** Gear guides. The open one and the belt's lift live in the URL, so links can lead straight to them. */
export function EquipmentPage() {
  const guides = useEquipmentGuides();
  const [params, setParams] = useSearchParams();
  const openId = params.get('guide');
  const lift = BELT_LIFTS.find((option) => option === params.get('lift')) ?? 'squat';

  // A link to one guide lands on it. Going back restores the old scroll position instead.
  const arrivedByLink = useNavigationType() !== 'POP';
  const target = useRef(arrivedByLink ? openId : null);
  const ready = guides !== undefined;
  useEffect(() => {
    if (!ready || !target.current) return;
    document.getElementById(`guide-${target.current}`)?.scrollIntoView();
    target.current = null;
  }, [ready]);

  const show = (next: Record<string, string>) => setParams(next, { replace: true });

  if (!guides) return null;
  if (guides.length === 0) {
    return (
      <p role="status" className="leading-relaxed">
        الأدلة لسه ماتحملتش. افتح النت مرة واحدة، وبعدها هتشتغل من غيره.
      </p>
    );
  }
  return (
    <>
      <PageIntro>كل حاجة بتفيد إمتى، ومقاسك إيه، وتلبسها إزاي.</PageIntro>
      <ul className="space-y-3">
        {guides.map((guide) => (
          <li
            key={guide.id}
            id={`guide-${guide.id}`}
            data-guide={guide.id}
            className="scroll-mt-[calc(var(--header-height)+env(safe-area-inset-top)+0.75rem)]"
          >
            <Expandable
              title={guide.nameAr}
              subtitle={guide.nameEn}
              open={openId === guide.id}
              onToggle={() => show(openId === guide.id ? {} : { guide: guide.id })}
            >
              <GuideBody
                guide={guide}
                belt={<BeltPlacement lift={lift} onLift={(next) => show({ guide: guide.id, lift: next })} />}
              />
            </Expandable>
          </li>
        ))}
      </ul>
    </>
  );
}
