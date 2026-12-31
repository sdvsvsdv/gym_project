import { MonitorPlay, Pause, Play, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useOnlineStatus } from '../../../app/useOnlineStatus.ts';
import { StretchFigure } from './StretchFigure.tsx';
import type { FrameId } from './stretchLayout.ts';
import { STRETCH_SCENES } from './stretchScenes.ts';
import { videoSearchUrl, type StretchGuide } from './stretchVisualCatalog.ts';

export { guideFor } from './stretchVisualCatalog.ts';
export { StretchFigure };

const FRAME_MS = 1600;
const FRAMES: readonly [FrameId, string][] = [['start', 'البداية'], ['end', 'النهاية']];
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

const chip = 'min-h-11 rounded-xl px-2 text-sm font-semibold active:opacity-80';

function Pose({ guide, name }: { guide: StretchGuide; name: string }) {
  const scene = STRETCH_SCENES[guide.visualId];
  const moves = scene.start !== undefined;
  const [frame, setFrame] = useState<FrameId>(moves ? 'start' : 'end');
  const [playing, setPlaying] = useState(() => moves && !matchMedia(REDUCED_MOTION).matches);
  const [mediaFailed, setMediaFailed] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setFrame((now) => (now === 'start' ? 'end' : 'start')), FRAME_MS);
    return () => clearInterval(timer);
  }, [playing]);

  // Someone who turns the setting on while the drawing is moving wants it to stop now.
  useEffect(() => {
    const query = matchMedia(REDUCED_MOTION);
    const stop = () => query.matches && setPlaying(false);
    query.addEventListener('change', stop);
    return () => query.removeEventListener('change', stop);
  }, []);

  if (guide.mediaUrl && !mediaFailed) {
    return (
      <img
        src={guide.mediaUrl}
        alt={name}
        onError={() => setMediaFailed(true)}
        className="mx-auto max-h-60 w-full rounded-xl bg-surface object-contain"
      />
    );
  }

  return (
    <div className="space-y-2">
      <div className="rounded-xl border border-line bg-surface">
        <p className="px-3 pt-1.5 text-xs font-medium text-ink-muted">{scene.stanceAr}</p>
        <StretchFigure
          visualId={guide.visualId}
          frame={frame}
          label={`رسم ${name}${moves ? `، ${frame === 'start' ? 'البداية' : 'النهاية'}` : ''}`}
          className="mx-auto max-h-[34dvh] w-full"
        />
      </div>
      {moves && (
        <div role="group" aria-label="مراحل الحركة" className="grid grid-cols-3 gap-2">
          {FRAMES.map(([id, label], i) => (
            <button
              key={id}
              type="button"
              aria-pressed={frame === id}
              onClick={() => {
                setPlaying(false);
                setFrame(id);
              }}
              className={`${chip} border ${frame === id ? 'border-ink bg-ink text-canvas' : 'border-line bg-surface'}`}
            >
              {i + 1}. {label}
            </button>
          ))}
          <button
            type="button"
            data-pose-play
            onClick={() => setPlaying(!playing)}
            className={`${chip} flex items-center justify-center gap-1.5 border border-line bg-surface`}
          >
            {playing ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4 -scale-x-100" />}
            {playing ? 'إيقاف' : 'تشغيل'}
          </button>
        </div>
      )}
    </div>
  );
}

function VideoLink({ query }: { query: string }) {
  const online = useOnlineStatus();
  if (!online) {
    return (
      <p data-video-offline className="flex min-h-11 items-center gap-2 text-sm text-ink-muted">
        <WifiOff aria-hidden className="size-4 shrink-0" />
        الفيديو محتاج نت — الرسم قدامك شغال
      </p>
    );
  }
  return (
    <a
      href={videoSearchUrl(query)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm font-semibold active:bg-surface-raised"
    >
      <MonitorPlay aria-hidden className="size-4 shrink-0" />
      شوفها فيديو
      <span className="text-xs font-normal text-ink-muted">بحث يوتيوب</span>
    </a>
  );
}

interface StepGuideProps {
  guide: StretchGuide;
  name: string;
  /** The routine's own cue, shown under the simple one. */
  tip?: string;
}

/** What to do in one step: the drawing, the plain-language cue and an optional video search. */
export function StepGuide({ guide, name, tip }: StepGuideProps) {
  return (
    <div data-step-guide className="space-y-2">
      <Pose guide={guide} name={name} />
      <p data-how-to className="leading-relaxed">{guide.howToSimpleAr}</p>
      {tip && <p className="text-sm leading-relaxed text-ink-muted">{tip}</p>}
      <VideoLink query={guide.englishSearchQuery} />
    </div>
  );
}
