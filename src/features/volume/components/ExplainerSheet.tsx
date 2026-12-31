import type { ReactNode } from 'react';
import { Sheet } from '../../../components/Sheet.tsx';
import { SESSION_CNS_LIMITS, WEEKLY_CNS_LIMITS } from '../../../engine/workoutMath.ts';

const En = ({ children }: { children: ReactNode }) => (
  <bdi dir="ltr" className="font-semibold whitespace-nowrap">
    {children}
  </bdi>
);

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <h3 className="font-semibold">{title}</h3>
    <p className="mt-0.5 leading-relaxed">{children}</p>
  </section>
);

/** Why three numbers instead of one, and where each comes from. */
export function ExplainerSheet({ onClose }: { onClose: () => void }) {
  const { moderate, high, deload } = WEEKLY_CNS_LIMITS;
  return (
    <Sheet title="بنحسب التعب إزاي؟" onClose={onClose}>
      <div className="space-y-4">
        <Part title="العضلات">
          تعب في العضلة نفسها، وبيروح في يوم لـ 3 أيام حسب المجموعات اللي أخدتها. الشد مش مقياس دقيق: ممكن تبقى مشدود
          وجاهز، أو مش حاسس بحاجة ولسه بتستشفي.
        </Part>
        <Part title="الجهاز العصبي (CNS)">
          التمارين التقيلة زي الـ Squat والـ Deadlift بتجهد جسمك كله. عشان كده ممكن عضلة دراعك تبقى فايقة والوزن برضه
          حاسه تقيل.
        </Part>
        <Part title="المفاصل">
          ضغط على الأوتار والمفاصل، وبيتجمّع بالراحة وبيرتاح أبطأ من العضلة. الرقم ده حِمل تمرين، مش تشخيص.
        </Part>
        <div className="rounded-xl bg-surface-raised p-3 leading-relaxed">
          <p className="font-semibold text-accent">المجموعات بتتحسب كده</p>
          <p className="mt-1">
            مباشر <En>1.0</En>، مساعد <En>0.5</En>، مثبّت <En>0.25</En>. يعني 4 مجموعات Bench فيهم 4 للصدر و2 للترايسبس
            و1 للـ Lats. التسخين مش بيتحسب.
          </p>
        </div>
        <div className="rounded-xl bg-surface-raised p-3 leading-relaxed">
          <p className="font-semibold text-accent">نقط الـ CNS</p>
          <p className="mt-1">
            كل مجموعة = تكلفة التمرينة (1 لـ 5) × الشدة (0.7 لـ 1.6 حسب الـ RPE). مجموعة Squat على RPE 9:{' '}
            <En>5 × 1.3 = 6.5</En>.
          </p>
          <p className="mt-1">
            الجلسة: متوسطة من {SESSION_CNS_LIMITS.moderate}، تقيلة من {SESSION_CNS_LIMITS.heavy}. الـ 7 أيام: متوسط من{' '}
            {moderate}، عالي من {high}، ومحتاج تخفيف من {deload}. وجلستين تقال في يومين ورا بعض بيتحسبوا عالي.
          </p>
        </div>
        <p className="text-sm leading-relaxed text-ink-muted">كل الحدود دي إرشادية وتقريبية. إحساسك ونومك أهم من الرقم.</p>
      </div>
    </Sheet>
  );
}
