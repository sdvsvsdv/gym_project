import { Film, X } from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { extractVideoFrames } from '../../../utils/videoFrames.ts';

/**
 * Stills from a clip on the phone, to look at while filling the form. They live in this
 * component only: neither the video nor the pictures are saved.
 */
export function VideoFramesField({ onPick }: { onPick: (fileName: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [frames, setFrames] = useState<string[]>([]);
  const [status, setStatus] = useState<'idle' | 'busy' | 'failed'>('idle');

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setFrames([]);
    setStatus('busy');
    onPick(file.name);
    try {
      setFrames(await extractVideoFrames(file));
      setStatus('idle');
    } catch (error) {
      console.warn(error);
      setStatus('failed');
    }
  }

  return (
    <div>
      <p className="font-medium">لقطات من فيديو على موبايلك</p>
      <p className="mt-1 text-sm leading-relaxed text-ink-muted">
        اختياري. بنطلّع 3 لقطات تبص عليهم وانت بتكتب. الفيديو مش بيترفع ولا بيتحفظ، واللقطات بتروح لما تقفل الصفحة.
      </p>
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={status === 'busy'}
        className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-line px-4 font-semibold active:bg-surface-raised disabled:opacity-50"
      >
        <Film aria-hidden className="size-5" />
        {status === 'busy' ? 'بنطلّع اللقطات…' : frames.length > 0 ? 'اختار فيديو تاني' : 'اختار فيديو'}
      </button>
      <input
        ref={input}
        type="file"
        accept="video/*"
        aria-label="اختار فيديو من الموبايل"
        onChange={(event) => void handleFile(event)}
        className="hidden"
      />
      {status === 'failed' && (
        <p role="alert" className="mt-2 text-sm leading-relaxed">
          المتصفح مقدرش يفتح الفيديو ده. جرّب فيديو MP4، أو كمّل من غيره.
        </p>
      )}
      {frames.length > 0 && (
        <div className="mt-3">
          <div className="grid grid-cols-3 gap-2">
            {frames.map((frame, i) => (
              <img
                key={i}
                src={frame}
                alt={`لقطة ${i + 1} من الفيديو`}
                className="h-40 w-full rounded-lg bg-canvas object-contain"
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => setFrames([])}
            className="mt-1 flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink-muted"
          >
            <X aria-hidden className="size-4" />
            شيل اللقطات
          </button>
        </div>
      )}
    </div>
  );
}
