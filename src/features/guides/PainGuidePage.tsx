import { Info, OctagonAlert, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useProfile } from '../../db/profileStore.ts';
import type { PainArea } from '../../db/types.ts';
import { getMidSetCoachReply, isPainRedFlag } from '../../engine/coachRules.ts';
import { isolateLatin } from '../../utils/text.ts';
import { PainQuestions } from '../workout/components/PainQuestions.tsx';
import { StopBanner } from '../workout/components/StopBanner.tsx';
import type { PainAnswers } from '../workout/workoutStore.ts';
import { Bullets, Expandable, LinkChips } from './components.tsx';
import { MILD_SIGNS, PAIN_CARD_ORDER, PAIN_CARDS, STOP_SIGNS, URGENT_AR } from './painGuide.ts';
import { PainHistory } from './PainHistory.tsx';

/** Same questions, rule and stop wording as the triage inside a workout. Nothing is saved. */
function SelfCheck() {
  const profile = useProfile((state) => state.profile);
  const [answers, setAnswers] = useState<Partial<PainAnswers>>({});
  const { symptomType, area, severity } = answers;
  const reply = getMidSetCoachReply({
    feeling: 'pain',
    tone: profile?.preferredTone,
    unit: profile?.unit ?? 'kg',
    exerciseId: '',
    canSwap: false,
    ...answers,
  });
  const isRedFlag = isPainRedFlag(symptomType, severity);
  const card = area && PAIN_CARDS[area];

  return (
    <section aria-labelledby="self-check-title" data-section="self-check" className="space-y-4 rounded-2xl border border-line bg-surface p-4">
      <div>
        <h2 id="self-check-title" className="text-lg font-bold">
          افحص الوجع اللي حاسس بيه
        </h2>
        <p className="text-sm leading-relaxed text-ink-muted">تلات أسئلة سريعة. الإجابات مابتتسجلش.</p>
      </div>
      {isRedFlag && <StopBanner reply={reply} />}
      <PainQuestions answers={answers} onChange={setAnswers} />
      {!isRedFlag && symptomType && severity && card && (
        <div role="status" data-mild className="space-y-3 rounded-2xl border border-caution/50 bg-caution/10 p-3">
          <p className="flex items-center gap-2 font-bold text-caution">
            <TriangleAlert aria-hidden className="size-5 shrink-0" />
            مفيش علامة خطر في إجاباتك، بس كمّل بحذر
          </p>
          {reply.linesAr.map((line) => (
            <p key={line} className="leading-relaxed">
              {line}
            </p>
          ))}
          <Bullets items={card.checksAr} tone="bg-caution" />
          <p className="leading-relaxed">لو مستمر وانت مرتاح أو بيزيد يوم بعد يوم، وقّف واكشف.</p>
          <LinkChips links={card.links} />
        </div>
      )}
    </section>
  );
}

/** First-aid orientation for gym pains. Red is only for the signs that mean stop. */
export function PainGuidePage() {
  const [open, setOpen] = useState<PainArea>();

  return (
    <div className="space-y-5">
      <p className="flex gap-3 rounded-2xl bg-surface-raised p-4 leading-relaxed">
        <Info aria-hidden className="mt-1 size-5 shrink-0 text-ink-muted" />
        <span>ده دليل توعية يساعدك تتصرف صح في الجيم، مش تشخيص طبي ومش بديل عن الدكتور.</span>
      </p>

      <section aria-labelledby="stop-title" data-section="stop" className="space-y-3 rounded-2xl border-2 border-danger bg-danger/10 p-4">
        <h2 id="stop-title" className="flex items-center gap-2 text-lg font-bold text-danger">
          <OctagonAlert aria-hidden className="size-6 shrink-0" />
          علامات خطر: وقّف فوراً
        </h2>
        <Bullets items={STOP_SIGNS} tone="bg-danger" />
        <p className="leading-relaxed font-semibold">
          وقّف التمرينة وراجع دكتور أو أخصائي علاج طبيعي. ماتجبرش نفسك، وماتاخدش مسكن عشان تكمّل.
        </p>
        <p className="leading-relaxed">{URGENT_AR}</p>
      </section>

      <section aria-labelledby="mild-title" data-section="mild" className="space-y-3 rounded-2xl border border-caution/50 bg-surface p-4">
        <h2 id="mild-title" className="text-lg font-bold text-caution">
          شد أو تعب عادي غالباً
        </h2>
        <Bullets items={MILD_SIGNS} tone="bg-caution" />
        <p className="leading-relaxed">سخّن كويس، خفف الوزن أو المدى، وراقبه. لو بقى حاد أو طوّل، عامله زي علامات الخطر.</p>
      </section>

      <SelfCheck />

      <section aria-labelledby="areas-title">
        <h2 id="areas-title" className="mb-2 text-lg font-bold">
          أوجاع الجيم المشهورة
        </h2>
        <ul className="space-y-2">
          {PAIN_CARD_ORDER.map((area) => {
            const card = PAIN_CARDS[area];
            return (
              <li key={area} data-pain-card={area}>
                <Expandable
                  title={card.titleAr}
                  open={open === area}
                  onToggle={() => setOpen(open === area ? undefined : area)}
                >
                  <p className="text-ink-muted">{isolateLatin(card.whereAr)}</p>
                  <div>
                    <h3 className="mb-2 font-semibold">راجع دول الأول</h3>
                    <Bullets items={card.checksAr} />
                  </div>
                  <div>
                    <h3 className="mb-1 font-semibold">بعد ما يهدى</h3>
                    <p className="leading-relaxed">{isolateLatin(card.laterAr)}</p>
                  </div>
                  <div className="rounded-xl border border-danger/50 bg-danger/10 p-3">
                    <h3 className="font-semibold text-danger">إمتى تقف وتكشف</h3>
                    <p className="mt-1 leading-relaxed">{card.stopAr}</p>
                  </div>
                  <LinkChips links={card.links} />
                </Expandable>
              </li>
            );
          })}
        </ul>
      </section>

      <PainHistory />
    </div>
  );
}
