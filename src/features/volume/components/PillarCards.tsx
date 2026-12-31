import { BicepsFlexed, Bone, BrainCircuit, CircleQuestionMark, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { MUSCLE_LABELS, PAIN_AREA_LABELS } from '../../../config/exerciseLabels.ts';
import { WEEKLY_CNS_LABELS } from '../../../engine/coachRules.ts';
import type { VolumeReport } from '../../../engine/volumeEngine.ts';
import { TWO_DAY_CNS_LIMIT, WEEKLY_CNS_LIMITS } from '../../../engine/workoutMath.ts';
import { formatDay } from '../../../utils/dates.ts';
import { JOINT_LEVEL_LABELS } from '../labels.ts';
import { ExplainerSheet } from './ExplainerSheet.tsx';

function Pillar({ icon: Icon, name, children }: { icon: LucideIcon; name: string; children: ReactNode }) {
  return (
    <li className="flex gap-3 py-3">
      <Icon aria-hidden className="mt-0.5 size-6 shrink-0 text-accent" />
      <div className="min-w-0 flex-1">
        <h3 className="text-sm text-ink-muted">{name}</h3>
        {children}
      </div>
    </li>
  );
}

/** Seven days of nervous system load. Amber marks a day that was heavy on its own. */
function CnsStrip({ cns }: { cns: VolumeReport['cns'] }) {
  const heavyDay = TWO_DAY_CNS_LIMIT / 2;
  const top = Math.max(heavyDay, ...cns.days.map(({ score }) => score));
  return (
    <ul aria-label="الحمل العصبي يوم بيوم" className="mt-2 grid grid-cols-7 gap-1.5">
      {cns.days.map(({ date, score }) => (
        <li key={date} aria-label={`${formatDay(date)}: ${score}`} className="text-center">
          <span aria-hidden className="flex h-9 items-end justify-center border-b border-line">
            {score > 0 && (
              <span
                style={{ height: `${Math.max(8, (score / top) * 100)}%` }}
                className={`w-4 rounded-t-sm ${score >= heavyDay ? 'bg-caution' : 'bg-accent'}`}
              />
            )}
          </span>
          <span aria-hidden className="block text-xs text-ink-muted tabular-nums">
            {Math.round(score)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The three kinds of fatigue side by side, so none is mistaken for another. */
export function PillarCards({ report }: { report: VolumeReport }) {
  const [helpOpen, setHelpOpen] = useState(false);
  const { cns, previousCnsScore, joints, insightAr } = report;
  const muscles = report.muscles.filter(({ muscle }) => muscle !== 'cardio_system');
  const ready = muscles.filter(({ readiness }) => readiness === 'ready').length;
  const fatigued = muscles.filter(({ readiness }) => readiness === 'fatigued');
  const cnsHigh = cns.tier === 'high' || cns.tier === 'deload';
  // Otherwise the tier would not match the limits in the explainer.
  const fromTwoDays = cns.tier === 'high' && cns.score < WEEKLY_CNS_LIMITS.high;
  const topJoint = joints.find(({ score }) => score > 0);
  const painful = joints.flatMap(({ joint, painReport }) => (painReport ? [{ joint, painReport }] : []));

  return (
    <section aria-labelledby="pillars-title" className="rounded-2xl border border-line bg-surface px-4 pt-2 pb-1">
      <div className="flex items-center justify-between gap-2">
        <h2 id="pillars-title" className="text-lg font-semibold">
          3 أنواع تعب مختلفة
        </h2>
        <button
          type="button"
          aria-label="الفرق بينهم إيه؟"
          aria-haspopup="dialog"
          onClick={() => setHelpOpen(true)}
          className="-me-2 grid size-11 shrink-0 place-items-center rounded-full text-accent active:bg-surface-raised"
        >
          <CircleQuestionMark aria-hidden className="size-6" />
        </button>
      </div>
      <ul className="divide-y divide-line">
        <Pillar icon={BicepsFlexed} name="العضلات (دلوقتي)">
          <p className="font-bold tabular-nums" data-pillar="muscles">
            {ready} جاهزة · {muscles.length - ready} بتستشفي
          </p>
          {fatigued.length > 0 && (
            <p className="text-sm leading-relaxed text-ink-muted">
              لسه مجهدة: {fatigued.slice(0, 4).map(({ muscle }) => MUSCLE_LABELS[muscle]).join('، ')}
              {fatigued.length > 4 && ` و${fatigued.length - 4} كمان`}
            </p>
          )}
        </Pillar>
        <Pillar icon={BrainCircuit} name="الجهاز العصبي (CNS)">
          <p className="font-bold tabular-nums" data-pillar="cns">
            <span className={cnsHigh ? 'text-caution' : ''}>{WEEKLY_CNS_LABELS[cns.tier]}</span> · {cns.score} نقطة في 7
            أيام
          </p>
          <CnsStrip cns={cns} />
          <p className="mt-1 text-sm leading-relaxed text-ink-muted tabular-nums">
            {fromTwoDays && 'عالي عشان فيه يومين تقال ورا بعض قريب. '}
            أعلى يومين ورا بعض: {cns.peakTwoDays} · الـ 7 أيام اللي قبلهم: {previousCnsScore}
          </p>
        </Pillar>
        <Pillar icon={Bone} name="المفاصل">
          <p className="font-bold" data-pillar="joints">
            {topJoint ? (
              <>
                {PAIN_AREA_LABELS[topJoint.joint]}{' '}
                <span className={topJoint.level === 'high' ? 'text-caution' : ''}>
                  ({JOINT_LEVEL_LABELS[topJoint.level]})
                </span>
              </>
            ) : (
              'مفيش ضغط يتحسب'
            )}
          </p>
          {painful.length > 0 && (
            <p className="text-sm leading-relaxed text-ink-muted">
              سجّلت إحساس في: {painful.map(({ joint }) => PAIN_AREA_LABELS[joint]).join('، ')}
              {painful.some(({ painReport }) => painReport.isRedFlag) && (
                <span className="font-semibold text-danger"> · في وجع محتاج اهتمام</span>
              )}
            </p>
          )}
        </Pillar>
      </ul>
      {insightAr && <p className="border-t border-line py-3 leading-relaxed">{insightAr}</p>}
      {helpOpen && <ExplainerSheet onClose={() => setHelpOpen(false)} />}
    </section>
  );
}
