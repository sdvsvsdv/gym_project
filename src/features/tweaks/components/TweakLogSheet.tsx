import { Info, Star } from 'lucide-react';
import { useId, useState } from 'react';
import { ChoiceChip } from '../../../components/ChoiceChip.tsx';
import { TextField } from '../../../components/fields.tsx';
import { Sheet } from '../../../components/Sheet.tsx';
import { PERF_TAG_LABELS } from '../../../config/exerciseLabels.ts';
import type { Exercise, TweakExperiment, TweakPerfTag } from '../../../db/types.ts';
import {
  buildSweetSpotSnapshot,
  interruptedKnob,
  newestFirst,
  testedPerformance,
  testedValue,
  valueFromText,
  type TweakQueue,
} from '../../../engine/tweakQueue.ts';
import { toISODate } from '../../../utils/dates.ts';
import { selectActive, useWorkouts } from '../../workout/workoutStore.ts';
import { saveExperiment, useTweaks } from '../tweakStore.ts';
import { PhotoCheck } from './PhotoCheck.tsx';

const SCORES = [1, 2, 3, 4, 5] as const;
const TAGS = Object.entries(PERF_TAG_LABELS) as [TweakPerfTag, string][];

/** What the sheet opens with: a knob to test, or a saved test to edit. */
export type TweakLogRequest = { knobKey: string; value?: string } | { editing: TweakExperiment };

interface TweakLogSheetProps {
  exercise: Exercise;
  queue: TweakQueue;
  request: TweakLogRequest;
  onSaved: (experiment: TweakExperiment) => void;
  onClose: () => void;
}

export function TweakLogSheet({ exercise, queue, request, onSaved, onClose }: TweakLogSheetProps) {
  const notesId = useId();
  const experiments = useTweaks((state) => state.experiments);
  const activeLog = useWorkouts(selectActive);
  const editing = 'editing' in request ? request.editing : undefined;
  const initialValue = 'editing' in request ? testedValue(request.editing) : request.value;

  const [knobKey, setKnobKey] = useState('editing' in request ? request.editing.changedVariable : request.knobKey);
  const state = queue.knobs.find(({ knob }) => knob.key === knobKey) ?? queue.knobs[0]!;
  const { knob, tried, remaining } = state;
  const isListed = (value: string | undefined) => knob.options.some((option) => option.value === value);

  const [value, setValue] = useState(isListed(initialValue) ? initialValue : undefined);
  const [custom, setCustom] = useState(initialValue !== undefined && !isListed(initialValue) ? initialValue : '');
  const [comfort, setComfort] = useState(editing?.comfortScore);
  const [tags, setTags] = useState<readonly TweakPerfTag[]>(editing?.perfTags ?? []);
  const [notes, setNotes] = useState(editing?.barFeelNotesAr ?? '');
  const [photoNote, setPhotoNote] = useState(editing?.photoNote ?? '');
  const [isSweetSpot, setSweetSpot] = useState(editing?.isSweetSpot ?? false);
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);

  const interrupted = editing ? undefined : interruptedKnob(queue, knob.key);
  const isTried = (option: string) => tried.some((entry) => entry.value === option);
  const options = [...remaining, ...knob.options.filter((option) => isTried(option.value))];

  const chooseKnob = (key: string) => {
    if (key === knobKey) return;
    setKnobKey(key);
    setValue(undefined);
    setCustom('');
  };

  const save = async (close: () => void) => {
    const chosen = value ?? valueFromText(knob, custom);
    if (chosen === '') return setProblem('اختار الشكل اللي جربته الأول.');
    if (comfort === undefined) return setProblem('قولنا كان مريح قد إيه، من 1 لـ 5.');

    const now = new Date();
    const logged = activeLog?.exercises.find(({ exerciseId }) => exerciseId === exercise.id);
    const previous = experiments
      .filter(({ exerciseId, workoutLogId }) => exerciseId === exercise.id && workoutLogId === activeLog?.id)
      .sort(newestFirst)[0];
    const { perfTags: _tags, photoNote: _photo, ...base }: TweakExperiment = editing ?? {
      id: crypto.randomUUID(),
      exerciseId: exercise.id,
      knobs: buildSweetSpotSnapshot(experiments, exercise.id),
      changedVariable: knob.key,
      date: toISODate(now),
      loggedAt: now.toISOString(),
      ...(activeLog && logged && { workoutLogId: activeLog.id, ...testedPerformance(logged.sets, previous?.loggedAt) }),
      comfortScore: comfort,
      barFeelNotesAr: '',
      isSweetSpot,
    };
    const experiment: TweakExperiment = {
      ...base,
      knobs: { ...base.knobs, [knob.key]: chosen },
      comfortScore: comfort,
      barFeelNotesAr: notes.trim(),
      isSweetSpot,
      ...(tags.length > 0 && { perfTags: [...tags] }),
      ...(photoNote.trim() && { photoNote: photoNote.trim() }),
    };
    setBusy(true);
    const saved = await saveExperiment(experiment);
    setBusy(false);
    if (!saved) return setProblem('التجربة ماتحفظتش. جرّب تاني.');
    onSaved(experiment);
    close();
  };

  return (
    <Sheet title={editing ? 'عدّل التجربة' : 'سجّل تجربة'} onClose={onClose}>
      {(close) => (
        <div data-tweak-log className="space-y-5">
          <div className="space-y-2">
            {editing ? (
              <p className="font-semibold">{knob.labelAr}</p>
            ) : (
              <>
                <p className="font-medium">بتغيّر إيه؟</p>
                <div role="group" aria-label="بتغيّر إيه؟" className="flex flex-wrap gap-2">
                  {queue.knobs.map(({ knob: option }) => (
                    <ChoiceChip
                      key={option.key}
                      selected={option.key === knob.key}
                      onClick={() => chooseKnob(option.key)}
                      className="rounded-xl px-3 text-sm"
                    >
                      {option.labelAr}
                    </ChoiceChip>
                  ))}
                </div>
              </>
            )}
            {interrupted && (
              <p data-one-variable className="flex gap-2 rounded-xl bg-surface-raised p-3 text-sm leading-relaxed">
                <Info aria-hidden className="mt-0.5 size-5 shrink-0 text-accent" />
                <span>
                  لسه مخلصناش «{interrupted.knob.labelAr}». الأدق نغيّر حاجة واحدة في المرة عشان تعرف إيه اللي فرّق فعلاً.
                </span>
              </p>
            )}
          </div>

          <div className="space-y-2">
            <p className="font-medium">جربت أنهي شكل؟</p>
            <div role="group" aria-label="جربت أنهي شكل؟" className="flex flex-wrap gap-2">
              {options.map((option) => (
                <ChoiceChip
                  key={option.value}
                  selected={value === option.value}
                  onClick={() => {
                    setValue(option.value);
                    setCustom('');
                  }}
                  className="rounded-xl px-3 text-sm"
                >
                  <bdi>{option.labelAr}</bdi>
                  {isTried(option.value) && <span className="text-ink-muted"> ✓</span>}
                </ChoiceChip>
              ))}
            </div>
            <TextField
              label="قيمة تانية / مخصصة"
              value={custom}
              onChange={(text) => {
                setCustom(text);
                if (text.trim() !== '') setValue(undefined);
              }}
              maxLength={40}
              placeholder="اختياري"
            />
          </div>

          <PhotoCheck note={photoNote} onNote={setPhotoNote} />

          <div className="space-y-2">
            <p className="flex justify-between gap-3">
              <span className="font-medium">كان مريح قد إيه؟</span>
              <span className="shrink-0 text-sm text-ink-muted">5 = مريح جداً</span>
            </p>
            <div role="group" aria-label="كان مريح قد إيه؟" className="grid grid-cols-5 gap-2">
              {SCORES.map((score) => (
                <ChoiceChip
                  key={score}
                  selected={comfort === score}
                  onClick={() => setComfort(score)}
                  className="rounded-xl tabular-nums"
                >
                  {score}
                </ChoiceChip>
              ))}
            </div>
            {comfort !== undefined && comfort <= 2 && (
              <p className="text-sm leading-relaxed text-ink-muted">
                لو ده وجع في مفصل مش مجرد إحساس غريب، ماتكررش الشكل ده. وجع حاد أو تنميل؟ وقّف واكشف عند دكتور.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <p className="font-medium">
              حسيت بإيه؟ <span className="text-sm font-normal text-ink-muted">(اختياري)</span>
            </p>
            <div role="group" aria-label="حسيت بإيه؟" className="flex flex-wrap gap-2">
              {TAGS.map(([tag, label]) => (
                <ChoiceChip
                  key={tag}
                  selected={tags.includes(tag)}
                  onClick={() => setTags(tags.includes(tag) ? tags.filter((other) => other !== tag) : [...tags, tag])}
                  className="rounded-full px-3 text-sm"
                >
                  {label}
                </ChoiceChip>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor={notesId} className="mb-1.5 block font-medium">
              ملاحظة <span className="text-sm font-normal text-ink-muted">(اختياري)</span>
            </label>
            <textarea
              id={notesId}
              rows={2}
              maxLength={300}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="block w-full rounded-xl border border-line bg-canvas px-4 py-3 leading-relaxed outline-none focus:border-accent"
            />
          </div>

          <label className="flex min-h-12 items-center gap-3 rounded-xl border border-line px-3">
            <input
              type="checkbox"
              checked={isSweetSpot}
              onChange={(event) => setSweetSpot(event.target.checked)}
              className="size-6 shrink-0 accent-accent"
            />
            <span className="flex-1 font-medium">ثبّتها كـ Sweet Spot</span>
            <Star aria-hidden className={`size-5 shrink-0 ${isSweetSpot ? 'fill-accent text-accent' : 'text-ink-muted'}`} />
          </label>

          {problem && (
            <p role="alert" className="font-medium">
              {problem}
            </p>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void save(close)}
            className="min-h-13 w-full rounded-xl bg-accent px-4 text-lg font-bold text-on-accent active:opacity-80 disabled:opacity-50"
          >
            احفظ التجربة
          </button>
        </div>
      )}
    </Sheet>
  );
}
