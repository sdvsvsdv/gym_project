import { Sparkles, X } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { EXERCISES_PATH, exercisePath } from '../../app/navigation.ts';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { Group, TextField } from '../../components/fields.tsx';
import { Toast, type Notice } from '../../components/Toast.tsx';
import { CNS_LABELS, PATTERN_LABELS, PATTERNS } from '../../config/exerciseLabels.ts';
import { EQUIPMENT_LABELS, FULL_GYM } from '../../config/profileOptions.ts';
import { saveCustomExercise, useExercises } from '../../db/exerciseStore.ts';
import type { EquipmentTag, Exercise, MovementPattern } from '../../db/types.ts';
import { parseExerciseFromText, type ParsedExercise } from '../../engine/exerciseParser.ts';
import { MusclePicker } from './components/MusclePicker.tsx';
import { ExerciseDiagram } from './components/svgTemplates.tsx';
import { VideoFramesField } from './components/VideoFramesField.tsx';
import {
  createExerciseDraft,
  fromParsed,
  toExercise,
  validateExerciseDraft,
  type ExerciseDraft,
} from './exerciseDraft.ts';

const CAPTION_LIMIT = 2000;
const NAME_LIMIT = 60;
const CNS_LEVELS = [1, 2, 3, 4, 5] as const;

/** Adds a custom exercise, or edits one. Built-in exercises cannot be opened here. */
export function ExerciseFormPage() {
  const { id } = useParams();
  const { status, exercises } = useExercises();
  if (status === 'loading') return null;
  if (status === 'unavailable') return <Navigate to={EXERCISES_PATH} replace />;

  const existing = id === undefined ? undefined : exercises.find((exercise) => exercise.id === id);
  if (id !== undefined && !existing?.isCustom) return <Navigate to={EXERCISES_PATH} replace />;
  return <ExerciseForm key={id ?? 'new'} existing={existing} library={exercises} />;
}

/** Says plainly how much was understood, so a guess is never taken for a fact. */
function ParseResult({ parsed, library }: { parsed: ParsedExercise; library: readonly Exercise[] }) {
  const base = library.find(({ id }) => id === parsed.basedOnId);
  const isSame = parsed.confidence === 'exercise' && base?.nameEn === parsed.nameEn && base.nameAr === parsed.nameAr;
  const message = {
    exercise: isSame
      ? `الكلام ده عن «${base?.nameAr}»، وهي موجودة في المكتبة أصلاً. احفظها بس لو عايز نسخة بتعديلاتك.`
      : `أقرب حاجة ليها في المكتبة «${base?.nameAr}»، ومنها ملينا الخانات.`,
    movement: base
      ? `عرفنا نوع الحركة بس، وملينا الخانات من «${base.nameAr}» لأنها قريبة منها.`
      : 'عرفنا نوع الحركة وملينا الخانات على أساسه.',
    muscles: 'عرفنا العضلات من الكلام، بس مش الحركة نفسها. كمّل الباقي.',
    none: 'مالقيناش في الكلام اسم تمرينة أو عضلة نعرفها. كمّل الخانات بإيدك.',
  }[parsed.confidence];

  return (
    <div role="status" className="rounded-2xl bg-surface-raised p-4 leading-relaxed">
      <p>{message}</p>
      {parsed.matched.length > 0 && (
        <p className="mt-1 text-sm text-ink-muted">
          الكلام اللي اعتمدنا عليه: <bdi>{parsed.matched.join('، ')}</bdi>
        </p>
      )}
      {parsed.confidence !== 'none' && <p className="mt-1 font-medium">راجع كل خانة قبل ما تحفظ.</p>}
    </div>
  );
}

function ExerciseForm({ existing, library }: { existing?: Exercise; library: readonly Exercise[] }) {
  const navigate = useNavigate();
  const captionId = useId();
  const patternId = useId();
  const form = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState(() => createExerciseDraft(existing));
  // Names typed by hand survive a new analysis. Suggested ones are replaced by it.
  const [ownName, setOwnName] = useState(existing !== undefined);
  const [parsed, setParsed] = useState<ParsedExercise | null>(null);
  const [parseHint, setParseHint] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const closeNotice = useCallback(() => setNotice(null), []);

  const errors = showErrors ? validateExerciseDraft(draft) : {};
  const update = (changes: Partial<ExerciseDraft>) => setDraft((current) => ({ ...current, ...changes }));
  const close = () => navigate(-1);

  useEffect(() => {
    // Braces matter: newer browsers return a promise here, which React would call as a cleanup.
    window.scrollTo(0, 0);
  }, []);

  const handleParse = () => {
    const title = ownName ? draft.nameAr || draft.nameEn : '';
    if (!title.trim() && !draft.caption.trim()) {
      setParsed(null);
      setParseHint(true);
      return;
    }
    const result = parseExerciseFromText({ title, caption: draft.caption, sourceUrl: draft.sourceUrl });
    setParsed(result);
    setParseHint(false);
    if (result.confidence === 'none') return; // keep whatever was filled by hand
    update({
      ...fromParsed(result),
      nameAr: (ownName && draft.nameAr) || result.nameAr,
      nameEn: (ownName && draft.nameEn) || result.nameEn,
    });
  };

  const toggleEquipment = (tag: EquipmentTag) =>
    update({
      equipment: draft.equipment.includes(tag)
        ? draft.equipment.filter((other) => other !== tag)
        : [...draft.equipment, tag],
    });

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (Object.keys(validateExerciseDraft(draft)).length > 0) {
      setShowErrors(true);
      requestAnimationFrame(() => {
        const problem = form.current?.querySelector<HTMLElement>('[aria-invalid=true], [data-invalid]');
        problem?.scrollIntoView({ block: 'center' });
        problem?.focus({ preventScroll: true });
      });
      return;
    }
    setSaving(true);
    try {
      const exercise = toExercise(draft, existing);
      await saveCustomExercise(exercise);
      if (existing) close();
      else void navigate(exercisePath(exercise.id), { replace: true });
    } catch (error) {
      console.warn(error);
      setNotice({ kind: 'error', text: 'التمرينة ماتحفظتش. جرّب تاني.' });
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-canvas sm:border-x sm:border-line">
      <header className="sticky top-0 z-20 border-b border-line bg-canvas pt-[env(safe-area-inset-top)]">
        <div className="flex h-(--header-height) items-center justify-between ps-4 pe-2">
          <h1 className="text-xl font-bold">{existing ? 'عدّل التمرينة' : 'تمرينة جديدة'}</h1>
          <button
            type="button"
            aria-label="اقفل من غير حفظ"
            onClick={close}
            className="grid size-11 place-items-center rounded-full text-ink-muted active:bg-surface-raised"
          >
            <X aria-hidden className="size-6" />
          </button>
        </div>
      </header>

      <form ref={form} noValidate onSubmit={(event) => void handleSubmit(event)} className="flex flex-1 flex-col">
        <main className="flex-1 space-y-8 px-4 pt-4 pb-8">
          <Group title="شوفتها فين؟" note="لو عندك كابشن الفيديو، هنملا منه أغلب الخانات.">
            <TextField
              url
              label="لينك الفيديو"
              value={draft.sourceUrl}
              onChange={(sourceUrl) => update({ sourceUrl })}
              error={errors.sourceUrl}
              placeholder="https://"
              maxLength={500}
            />
            <p className="text-sm leading-relaxed text-ink-muted">
              بنحفظ اللينك عشان تفتحه بعدين، ومش بنقدر نقرا اللي جوه الفيديو منه.
            </p>
            <div>
              <label htmlFor={captionId} className="mb-1.5 block font-medium">
                الكابشن أو وصف التمرينة
              </label>
              <textarea
                id={captionId}
                dir="auto"
                rows={4}
                value={draft.caption}
                maxLength={CAPTION_LIMIT}
                onChange={(event) => update({ caption: event.target.value })}
                placeholder="الصق الكلام اللي تحت الفيديو، أو اكتب التمرينة بكلامك"
                className="block w-full rounded-xl border border-line bg-surface px-4 py-3 leading-relaxed outline-none placeholder:text-ink-muted focus:border-accent"
              />
            </div>
            <button
              type="button"
              onClick={handleParse}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-accent px-4 font-semibold text-accent active:bg-accent/10"
            >
              <Sparkles aria-hidden className="size-5" />
              تحليل الكابشن تلقائياً
            </button>
            {parseHint && (
              <p role="status" className="leading-relaxed">
                اللينك لوحده مش كفاية. الصق الكابشن أو اكتب اسم التمرينة الأول.
              </p>
            )}
            {parsed && <ParseResult parsed={parsed} library={library} />}
            <VideoFramesField onPick={(name) => !draft.localRefNote && update({ localRefNote: name })} />
          </Group>

          <Group title="اسمها إيه؟">
            <TextField
              label="بالعربي"
              value={draft.nameAr}
              onChange={(nameAr) => {
                setOwnName(true);
                update({ nameAr });
              }}
              error={errors.name}
              maxLength={NAME_LIMIT}
            />
            <TextField
              label="بالإنجليزي"
              value={draft.nameEn}
              onChange={(nameEn) => {
                setOwnName(true);
                update({ nameEn });
              }}
              maxLength={NAME_LIMIT}
            />
          </Group>

          <Group title="نوع الحركة">
            <div className="flex items-center gap-3">
              <select
                id={patternId}
                aria-label="نوع الحركة"
                value={draft.pattern}
                onChange={(event) => update({ pattern: event.target.value as MovementPattern })}
                className="min-h-12 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 font-medium"
              >
                {PATTERNS.map((pattern) => (
                  <option key={pattern} value={pattern}>
                    {PATTERN_LABELS[pattern]}
                  </option>
                ))}
              </select>
              <ExerciseDiagram
                exercise={toExercise(draft, existing)}
                thumbnail
                label="رسمة لأقرب حركة"
                className="h-20 w-22 shrink-0"
              />
            </div>
          </Group>

          <div data-invalid={errors.muscles ? true : undefined} tabIndex={-1} className="outline-none">
            <Group title="العضلات" note="دوس على العضلة تبقى أساسية، ودوس تاني تبقى مساعدة، وبعدها تثبيت.">
              {errors.muscles && (
                <p role="alert" className="text-sm leading-relaxed">
                  {errors.muscles}
                </p>
              )}
              <MusclePicker value={draft.muscles} onChange={(muscles) => update({ muscles })} />
            </Group>
          </div>

          <Group title="المعدات">
            <div className="flex flex-wrap gap-2">
              {FULL_GYM.map((tag) => (
                <ChoiceChip key={tag} selected={draft.equipment.includes(tag)} onClick={() => toggleEquipment(tag)}>
                  {EQUIPMENT_LABELS[tag]}
                </ChoiceChip>
              ))}
            </div>
          </Group>

          <Group title="تفاصيل الحمل">
            <div className="grid grid-cols-2 gap-2">
              <ChoiceChip
                selected={draft.isCompound}
                onClick={() => update({ isCompound: !draft.isCompound })}
                className="rounded-xl px-2"
              >
                مركّبة (Compound)
              </ChoiceChip>
              <ChoiceChip
                selected={draft.isSupported}
                onClick={() => update({ isSupported: !draft.isSupported })}
                className="rounded-xl px-2"
              >
                مسنودة
              </ChoiceChip>
            </div>
            <div role="group" aria-label="الإجهاد العصبي">
              <p className="mb-1.5 text-sm text-ink-muted">
                بتهد جسمك قد إيه؟ <span className="text-ink">{CNS_LABELS[draft.cnsCost]}</span>
              </p>
              <div className="grid grid-cols-5 gap-2">
                {CNS_LEVELS.map((level) => (
                  <ChoiceChip
                    key={level}
                    selected={draft.cnsCost === level}
                    onClick={() => update({ cnsCost: level })}
                    className="rounded-xl tabular-nums"
                  >
                    {level}
                  </ChoiceChip>
                ))}
              </div>
            </div>
          </Group>

          <Group title="إضافات اختيارية">
            <TextField
              url
              label="لينك صورة أو GIF"
              value={draft.mediaUrl}
              onChange={(mediaUrl) => update({ mediaUrl })}
              error={errors.mediaUrl}
              placeholder="https://"
              maxLength={500}
            />
            <TextField
              label="ملاحظة عن الفيديو اللي على موبايلك"
              value={draft.localRefNote}
              onChange={(localRefNote) => update({ localRefNote })}
              placeholder="اسم الملف أو الألبوم"
              maxLength={120}
            />
          </Group>
        </main>

        <footer className="sticky bottom-0 z-10 border-t border-line bg-canvas px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          <button
            type="submit"
            disabled={saving}
            className="min-h-12 w-full rounded-xl bg-accent px-4 font-semibold text-on-accent active:opacity-80 disabled:opacity-50"
          >
            {existing ? 'احفظ التعديلات' : 'احفظ في مكتبتي'}
          </button>
        </footer>
      </form>
      <Toast notice={notice} onClose={closeNotice} />
    </div>
  );
}
