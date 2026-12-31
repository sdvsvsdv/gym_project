import { MessageCircle, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Toast, type Notice } from '../../components/Toast.tsx';
import { saveProfile } from '../../db/profileStore.ts';
import type { UserProfile } from '../../db/types.ts';
import { BudgetBodyStep } from './BudgetBodyStep.tsx';
import { GoalStep } from './GoalStep.tsx';
import { IdentityStep } from './IdentityStep.tsx';
import {
  createDraft,
  toProfile,
  validateDraft,
  withDefaultNickname,
  type DraftErrors,
  type ProfileDraft,
} from './profileDraft.ts';
import { ScheduleStep } from './ScheduleStep.tsx';

export interface StepProps {
  draft: ProfileDraft;
  update: (changes: Partial<ProfileDraft>) => void;
  errors: DraftErrors;
}

interface Step {
  Fields: ComponentType<StepProps>;
  title: (name: string) => ReactNode;
  message: string;
  /** Errors that belong to this step. */
  fields: readonly (keyof DraftErrors)[];
}

const STEPS: readonly Step[] = [
  {
    Fields: IdentityStep,
    title: () => 'أهلاً بيك! أنا الكوتش.',
    message: 'دقيقة واحدة نتعرف، وبعدها نبدأ الشغل.',
    fields: ['nickname'],
  },
  {
    Fields: GoalStep,
    title: (name) => (
      <>
        تشرفنا يا <bdi>{name}</bdi>! بتتمرن عشان إيه؟
      </>
    ),
    message: 'اختار أقرب حاجة ليك، وظبّط النسب براحتك.',
    fields: [],
  },
  {
    Fields: ScheduleStep,
    title: () => 'تمام. نرتب أسبوعك إزاي؟',
    message: 'هظبطلك التمرين على أيامك والأجهزة اللي قدامك.',
    fields: [],
  },
  {
    Fields: BudgetBodyStep,
    title: (name) => (
      <>
        آخر حاجة يا <bdi>{name}</bdi>!
      </>
    ),
    message: 'الميزانية عشان أرشحلك اللي يستاهل بس. ولو مستعجل، احفظ على طول.',
    fields: ['budget', 'weight', 'height', 'squat', 'bench', 'deadlift'],
  },
];

/** The buttons stay in place between steps, so a quick double tap would answer the next one too. */
const DOUBLE_TAP_MS = 350;

interface OnboardingWizardProps {
  /** Present when editing. Left out on the first run. */
  profile?: UserProfile;
  onSaved?: () => void;
  onCancel?: () => void;
}

/** Four short questions that fill the `profile` row. Used on first run and to edit it later. */
export function OnboardingWizard({ profile, onSaved, onCancel }: OnboardingWizardProps) {
  const [draft, setDraft] = useState(() => createDraft(profile));
  const [index, setIndex] = useState(0);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const closeNotice = useCallback(() => setNotice(null), []);
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const stepShownAt = useRef(-Infinity);

  const step = STEPS[index]!;
  const isLast = index === STEPS.length - 1;
  const errors = validateDraft(draft);
  const update = (changes: Partial<ProfileDraft>) => setDraft((current) => ({ ...current, ...changes }));

  useEffect(() => {
    stepShownAt.current = performance.now();
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [index]);

  // Bring the first problem into view, also when it sits on another step.
  useEffect(() => {
    if (showErrors) form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus();
  }, [showErrors, index]);

  const isDoubleTap = () => performance.now() - stepShownAt.current < DOUBLE_TAP_MS;

  const goTo = (next: number) => {
    setShowErrors(false);
    setIndex(next);
  };

  async function save(finalDraft: ProfileDraft) {
    const problems = validateDraft(finalDraft);
    const invalidStep = STEPS.findIndex(({ fields }) => fields.some((field) => problems[field]));
    if (invalidStep !== -1) {
      setIndex(invalidStep);
      setShowErrors(true);
      return;
    }
    setSaving(true);
    try {
      await saveProfile(toProfile(finalDraft, profile));
      onSaved?.();
    } catch (error) {
      console.warn(error);
      setNotice({ kind: 'error', text: 'مقدرناش نحفظ بياناتك. جرّب تاني.' });
      setSaving(false);
    }
  }

  const handleSubmit = () => {
    if (isDoubleTap()) return;
    if (step.fields.some((field) => errors[field])) {
      setShowErrors(false); // re-arms the focus effect when the same error is hit twice
      requestAnimationFrame(() => setShowErrors(true));
    } else if (isLast) {
      void save(draft);
    } else {
      goTo(index + 1);
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-canvas sm:border-x sm:border-line">
      <header className="sticky top-0 z-20 bg-canvas pt-[env(safe-area-inset-top)]">
        <div className="flex h-(--header-height) items-center gap-3 px-4">
          <div
            role="progressbar"
            aria-label="تقدّمك"
            aria-valuemin={1}
            aria-valuemax={STEPS.length}
            aria-valuenow={index + 1}
            className="flex flex-1 gap-1.5"
          >
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                  i <= index ? 'bg-accent' : 'bg-surface-raised'
                }`}
              />
            ))}
          </div>
          <span className="text-sm text-ink-muted tabular-nums">
            {index + 1} من {STEPS.length}
          </span>
          {onCancel && (
            <button
              type="button"
              aria-label="اقفل من غير حفظ"
              onClick={onCancel}
              className="-me-2 grid size-11 place-items-center rounded-full text-ink-muted active:bg-surface-raised"
            >
              <X aria-hidden className="size-6" />
            </button>
          )}
        </div>
      </header>

      <form
        ref={form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit();
        }}
        className="flex flex-1 flex-col"
      >
        <main key={index} className="step-in flex-1 space-y-7 px-4 pt-3 pb-8">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-on-accent">
              <MessageCircle aria-hidden className="size-6" />
            </span>
            <div className="min-w-0 flex-1 rounded-2xl rounded-ss-md bg-surface-raised px-4 py-3 leading-relaxed">
              <h1 ref={heading} tabIndex={-1} className="font-bold wrap-anywhere outline-none">
                {step.title(draft.nickname.trim())}
              </h1>
              <p className="text-ink-muted">{step.message}</p>
            </div>
          </div>
          <step.Fields draft={draft} update={update} errors={showErrors ? errors : {}} />
        </main>

        <footer className="sticky bottom-0 z-10 border-t border-line bg-canvas px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          <div className="flex gap-2">
            {index > 0 && (
              <button
                type="button"
                onClick={() => !isDoubleTap() && goTo(index - 1)}
                disabled={saving}
                className="min-h-12 rounded-xl border border-line px-6 font-semibold active:bg-surface-raised disabled:opacity-50"
              >
                رجوع
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="min-h-12 flex-1 rounded-xl bg-accent px-4 font-semibold text-on-accent active:opacity-80 disabled:opacity-50"
            >
              {isLast ? (profile ? 'احفظ التعديلات' : 'يلا نبدأ') : 'اللي بعده'}
            </button>
          </div>
          {!profile && !isLast && (
            <button
              type="button"
              onClick={() => void save(withDefaultNickname(draft))}
              disabled={saving}
              className="mt-1 min-h-11 w-full rounded-xl text-sm font-medium text-ink-muted active:bg-surface-raised"
            >
              {index === 0 ? 'تخطّى دلوقتي (بإعدادات جاهزة)' : 'كفاية كده، وسيب الباقي جاهز'}
            </button>
          )}
        </footer>
      </form>
      <Toast notice={notice} onClose={closeNotice} />
    </div>
  );
}
