import { X } from 'lucide-react';
import type { Ref } from 'react';
import { PreviewChip } from '../../components/PreviewChip.tsx';
import { describeMix } from '../../config/profileOptions.ts';
import { useProfile } from '../../db/profileStore.ts';

const PREVIEW_CHIPS = ['الجهاز زحمة، أبدّل بإيه؟', 'الوزن تقيل أوي', 'سخّنّي للتمرينة', 'المكمل ده مفيد؟'];

/** Placeholder sheet until the real assistant lands in task 2.6. */
export function CoachDrawer({ ref }: { ref: Ref<HTMLDialogElement> }) {
  const profile = useProfile((state) => state.profile);

  return (
    <dialog
      ref={ref}
      aria-labelledby="coach-title"
      // The content fills the dialog, so a click on the element itself is a backdrop tap.
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="sheet fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[85dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl border-t border-line bg-surface text-ink sm:border-x"
    >
      <div className="px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
        <div className="flex items-center justify-between">
          <h2 id="coach-title" className="text-lg font-bold">
            الكوتش
          </h2>
          <form method="dialog">
            <button
              aria-label="اقفل"
              className="-me-2 grid size-11 place-items-center rounded-full text-ink-muted active:bg-surface-raised"
            >
              <X aria-hidden className="size-6" />
            </button>
          </form>
        </div>
        <div className="mt-2 space-y-2 rounded-2xl rounded-ss-md bg-surface-raised p-4 leading-relaxed">
          <p>
            أهلاً يا <bdi className="wrap-anywhere">{profile?.nickname ?? 'بطل'}</bdi>، أنا الكوتش! لسه بسخّن.
            المساعد الذكي هيشتغل في المرحلة 2.6، وساعتها اسألني في أي حاجة وانت في نص التمرينة.
          </p>
          {profile && (
            <p className="text-ink-muted tabular-nums">
              حافظ ميكسك: <bdi dir="ltr">{describeMix(profile.goalMix)}</bdi>
            </p>
          )}
        </div>
        <p className="mt-4 mb-2 text-sm text-ink-muted">حاجات هتقدر تسألني فيها:</p>
        <div className="flex flex-wrap gap-2">
          {PREVIEW_CHIPS.map((label) => (
            <PreviewChip key={label} label={label} />
          ))}
        </div>
      </div>
    </dialog>
  );
}
