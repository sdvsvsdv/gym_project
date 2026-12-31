import { BookOpen, Search, Star, TriangleAlert, X } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { exercisePath } from '../../../app/navigation.ts';
import { ChoiceChip } from '../../../components/ChoiceChip.tsx';
import { Sheet } from '../../../components/Sheet.tsx';
import { PAIN_AREA_LABELS, SWAP_REASON_LABELS } from '../../../config/exerciseLabels.ts';
import { FULL_GYM } from '../../../config/profileOptions.ts';
import type { EquipmentTag, Exercise, LoggedExercise, PainArea, WorkoutLog } from '../../../db/types.ts';
import { setsLabel } from '../../../engine/coachRules.ts';
import { filterExercises } from '../../../engine/exerciseSearch.ts';
import {
  rankSwapCandidates,
  swapRootId,
  type SwapCandidate,
  type SwapReason,
  type SwapRequest,
} from '../../../engine/swapEngine.ts';
import { isCompleted } from '../../../engine/workoutMath.ts';
import { forgetPreferredSwap, useWorkouts, type SwapChoice } from '../workoutStore.ts';

const PAGE_SIZE = 8;
const REASONS = Object.entries(SWAP_REASON_LABELS) as [SwapReason, string][];
const AREAS = Object.entries(PAIN_AREA_LABELS) as [PainArea, string][];

const outlineButton = 'min-h-12 w-full rounded-xl border border-line px-3 font-semibold active:bg-surface-raised';
const mainButton = 'min-h-12 w-full rounded-xl bg-accent px-3 font-semibold text-on-accent active:opacity-80';

function Badge({ strong, children }: { strong?: boolean; children: ReactNode }) {
  return (
    <span
      className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${
        strong ? 'border-accent/50 bg-accent/10 text-accent' : 'border-line text-ink-muted'
      }`}
    >
      {children}
    </span>
  );
}

interface CandidateCardProps {
  candidate: SwapCandidate;
  isPreferred: boolean;
  onPick: (remember: boolean) => void;
}

function CandidateCard({ candidate, isPreferred, onPick }: CandidateCardProps) {
  const { exercise, matchPercent, isCurated, isInSession, reasonsAr, cautionAr } = candidate;
  return (
    <li data-candidate={exercise.id} className="rounded-2xl border border-line bg-canvas p-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="leading-snug font-semibold wrap-anywhere">{exercise.nameAr}</h3>
          <bdi dir="ltr" className="block text-end text-sm wrap-anywhere text-ink-muted">
            {exercise.nameEn}
          </bdi>
        </div>
        <span className="shrink-0 pt-0.5 text-sm text-ink-muted tabular-nums">تطابق {matchPercent}%</span>
        <Link
          to={exercisePath(exercise.id)}
          aria-label={`شرح ${exercise.nameAr}`}
          className="-me-1 grid size-11 shrink-0 place-items-center rounded-xl border border-line active:bg-surface-raised"
        >
          <BookOpen aria-hidden className="size-5" />
        </Link>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5 empty:hidden">
        {isPreferred && (
          <Badge strong>
            <Star aria-hidden className="size-3" />
            مفضّلك
          </Badge>
        )}
        {exercise.isSupported && <Badge strong>مدعوم</Badge>}
        {isCurated && <Badge>مقترح</Badge>}
        {isInSession && <Badge>موجود في تمرينتك</Badge>}
      </div>
      <p className="mt-2 text-sm leading-relaxed">{reasonsAr.join(' · ')}</p>
      {cautionAr && (
        <p data-caution className="mt-1 flex items-center gap-1.5 text-sm font-medium text-caution">
          <TriangleAlert aria-hidden className="size-4 shrink-0" />
          {cautionAr}
        </p>
      )}
      {!isInSession && (
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <button type="button" onClick={() => onPick(false)} className={mainButton}>
            بدّل النهارده بس
          </button>
          <button type="button" onClick={() => onPick(true)} className={outlineButton}>
            بدّل واحفظ في جدولي
          </button>
        </div>
      )}
    </li>
  );
}

interface LoggedSetsChoiceProps {
  oldName: string;
  newName: string;
  count: number;
  onKeep: () => void;
  onDiscard: () => void;
  onBack: () => void;
}

/** Weights lifted on one machine are never moved to another: they stay, or the user deletes them. */
function LoggedSetsChoice({ oldName, newName, count, onKeep, onDiscard, onBack }: LoggedSetsChoiceProps) {
  const [confirming, setConfirming] = useState(false);
  if (confirming) {
    return (
      <div className="space-y-2">
        <p className="pb-2 leading-relaxed">
          هتمسح {setsLabel(count)} من «<bdi>{oldName}</bdi>» ومش هترجع. متأكد؟
        </p>
        <button type="button" onClick={onDiscard} className={`${outlineButton} bg-ink text-canvas`}>
          أيوه، امسح واستبدل
        </button>
        <button type="button" onClick={() => setConfirming(false)} className={outlineButton}>
          لأ، ارجع
        </button>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <p className="pb-2 leading-relaxed">
        مسجّل {setsLabel(count)} على «<bdi>{oldName}</bdi>». أوزانها مش هتتنقل لـ «<bdi>{newName}</bdi>».
      </p>
      <button type="button" onClick={onKeep} className={mainButton}>
        خلّي مجموعاتك السابقة واضيف البديل تحتها
      </button>
      <button type="button" onClick={() => setConfirming(true)} className={outlineButton}>
        استبدل الكارت وامسح المجموعات
      </button>
      <button type="button" onClick={onBack} className="min-h-11 w-full text-sm font-medium text-ink-muted">
        رجوع للبدايل
      </button>
    </div>
  );
}

interface SwapSheetProps {
  log: WorkoutLog;
  logged: LoggedExercise;
  source: Exercise;
  exerciseMap: ReadonlyMap<string, Exercise>;
  availableEquipment: readonly EquipmentTag[] | undefined;
  /** What it opens with. The user can change all of it. */
  request: SwapRequest;
  onSwap: (choice: SwapChoice) => void;
  onClose: () => void;
}

/** Ranked replacements for one exercise of the session. */
export function SwapSheet(props: SwapSheetProps) {
  const { log, logged, source, exerciseMap, availableEquipment = FULL_GYM, request, onSwap, onClose } = props;
  const preferredSwaps = useWorkouts((state) => state.prefs.preferredSwaps);
  const [reason, setReason] = useState(request.reason);
  const [supportedOnly, setSupportedOnly] = useState(request.supportedOnly ?? false);
  const [respectEquipment, setRespectEquipment] = useState(true);
  const [area, setArea] = useState(request.discomfortArea);
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE_SIZE);
  /** Chosen, but the old exercise has completed sets to decide about. */
  const [pending, setPending] = useState<{ to: Exercise; remember: boolean }>();

  const rootId = swapRootId(logged);
  const preferredId = preferredSwaps?.[rootId];
  const preferred = preferredId === undefined ? undefined : exerciseMap.get(preferredId);
  const completedCount = logged.sets.filter(isCompleted).length;

  const results = useMemo(() => {
    const allExercises = [...exerciseMap.values()];
    const ranked = rankSwapCandidates({
      sourceExercise: source,
      allExercises,
      availableEquipment,
      options: {
        reason,
        supportedOnly,
        respectEquipment,
        ...(area && { discomfortArea: area }),
        alreadyInSessionIds: log.exercises.map(({ exerciseId }) => exerciseId),
      },
    });
    if (query.trim() !== '') {
      const found = new Set(filterExercises(allExercises, { query, group: 'all' }).map(({ id }) => id));
      return ranked.filter(({ exercise }) => found.has(exercise.id));
    }
    const relevant = ranked.filter(({ isRelevant, exercise }) => isRelevant || exercise.id === preferredId);
    // With pain, the joint decides what comes first, not habit.
    if (reason === 'pain') return relevant;
    const isPreferred = ({ exercise }: SwapCandidate) => Number(exercise.id === preferredId);
    return relevant.sort((a, b) => isPreferred(b) - isPreferred(a));
  }, [exerciseMap, source, availableEquipment, reason, supportedOnly, respectEquipment, area, log, query, preferredId]);

  return (
    <Sheet title={pending ? 'والمجموعات اللي سجلتها؟' : `بديل لـ ${source.nameAr}`} onClose={onClose}>
      {(close) => {
        const apply = (to: Exercise, remember: boolean, discardCompleted: boolean) => {
          onSwap({ to, reason, remember, discardCompleted });
          close();
        };
        if (pending) {
          const { to, remember } = pending;
          return (
            <LoggedSetsChoice
              oldName={source.nameAr}
              newName={to.nameAr}
              count={completedCount}
              onKeep={() => apply(to, remember, false)}
              onDiscard={() => apply(to, remember, true)}
              onBack={() => setPending(undefined)}
            />
          );
        }
        return (
          // Fixed height, so the sheet does not jump while filtering.
          <div className="h-[78dvh] space-y-3">
            <div role="group" aria-label="بتبدّل ليه؟" className="grid grid-cols-2 gap-2">
              {REASONS.map(([value, label]) => (
                <ChoiceChip
                  key={value}
                  selected={reason === value}
                  onClick={() => setReason(value)}
                  className="rounded-xl px-2 text-sm"
                >
                  {label}
                </ChoiceChip>
              ))}
            </div>

            {reason === 'pain' && (
              <div className="space-y-2">
                <p className="text-sm leading-relaxed text-ink-muted">
                  للوجع الخفيف بس. لو حاد، أو فيه تنميل أو ورم، وقّف وماتبدّلش. فين الوجع؟
                </p>
                <div role="group" aria-label="مكان الوجع" className="grid grid-cols-4 gap-2">
                  {AREAS.map(([value, label]) => (
                    <ChoiceChip
                      key={value}
                      selected={area === value}
                      onClick={() => setArea(area === value ? undefined : value)}
                      className="rounded-xl px-1 text-sm"
                    >
                      {label}
                    </ChoiceChip>
                  ))}
                </div>
              </div>
            )}

            <div role="group" aria-label="فلاتر" className="flex flex-wrap gap-2">
              <ChoiceChip
                selected={supportedOnly}
                onClick={() => setSupportedOnly(!supportedOnly)}
                className="rounded-full px-3 text-sm"
              >
                مدعوم / ضهرك مسنود
              </ChoiceChip>
              <ChoiceChip
                selected={respectEquipment}
                onClick={() => setRespectEquipment(!respectEquipment)}
                className="rounded-full px-3 text-sm"
              >
                معدات جيمي فقط
              </ChoiceChip>
            </div>

            <div className="flex min-h-12 items-center rounded-xl border border-line bg-canvas ps-4 focus-within:border-accent">
              <Search aria-hidden className="size-5 shrink-0 text-ink-muted" />
              <input
                type="text"
                enterKeyHint="search"
                autoComplete="off"
                aria-label="دوّر على بديل"
                placeholder="دوّر بالاسم…"
                value={query}
                maxLength={60}
                onChange={(event) => setQuery(event.target.value)}
                className="min-h-12 w-full min-w-0 flex-1 bg-transparent px-3 outline-none placeholder:text-ink-muted"
              />
            </div>

            {preferredId !== undefined && (
              <div data-preferred className="flex items-center gap-2 rounded-xl border border-accent/50 bg-accent/10 ps-3">
                <Star aria-hidden className="size-4 shrink-0 text-accent" />
                <p className="min-w-0 flex-1 py-2 text-sm leading-relaxed">
                  مفضّلك: <span className="font-semibold">{preferred?.nameAr ?? 'تمرينة ممسوحة'}</span>
                </p>
                <button
                  type="button"
                  aria-label="شيل البديل المفضّل"
                  onClick={() => void forgetPreferredSwap(rootId)}
                  className="grid size-11 shrink-0 place-items-center text-ink-muted active:text-ink"
                >
                  <X aria-hidden className="size-5" />
                </button>
              </div>
            )}

            {results.length === 0 && (
              <div data-empty className="space-y-2">
                <p className="leading-relaxed text-ink-muted">
                  مفيش بديل مناسب بالاختيارات دي. وسّع البحث شوية:
                </p>
                {respectEquipment && (
                  <button type="button" onClick={() => setRespectEquipment(false)} className={outlineButton}>
                    اعرض كل المعدات
                  </button>
                )}
                {supportedOnly && (
                  <button type="button" onClick={() => setSupportedOnly(false)} className={outlineButton}>
                    شيل فلتر المدعوم
                  </button>
                )}
                {query !== '' && (
                  <button type="button" onClick={() => setQuery('')} className={outlineButton}>
                    امسح البحث
                  </button>
                )}
              </div>
            )}

            <ul className="space-y-2">
              {results.slice(0, shown).map((candidate) => (
                <CandidateCard
                  key={candidate.exercise.id}
                  candidate={candidate}
                  isPreferred={candidate.exercise.id === preferredId}
                  onPick={(remember) =>
                    completedCount > 0
                      ? setPending({ to: candidate.exercise, remember })
                      : apply(candidate.exercise, remember, false)
                  }
                />
              ))}
            </ul>
            {results.length > shown && (
              <button type="button" onClick={() => setShown(shown + PAGE_SIZE)} className={outlineButton}>
                بدايل أكتر
              </button>
            )}
          </div>
        );
      }}
    </Sheet>
  );
}
