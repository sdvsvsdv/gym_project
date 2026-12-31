import { Camera, ChevronDown, Images, X } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { TextField } from '../../../components/fields.tsx';
import { shrinkImage } from '../../../utils/imagePreview.ts';

const pickButton =
  'flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line px-2 font-semibold focus-within:border-accent active:bg-surface-raised';

interface PhotoCheckProps {
  note: string;
  onNote: (note: string) => void;
}

/** Optional look at the setup before logging it. The picture lives in this component and goes with it. */
export function PhotoCheck({ note, onNote }: PhotoCheckProps) {
  const [open, setOpen] = useState(note !== '');
  const [preview, setPreview] = useState<string>();
  const [failed, setFailed] = useState(false);

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      setPreview(await shrinkImage(file));
      setFailed(false);
    } catch (error) {
      console.warn(error);
      setPreview(undefined);
      setFailed(true);
    }
    input.value = ''; // Picking the same file again must count as a change.
  };

  return (
    <div className="rounded-2xl border border-line">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-12 w-full items-center gap-2.5 px-3 py-2 text-start font-medium"
      >
        <Camera aria-hidden className="size-5 shrink-0 text-ink-muted" />
        <span className="min-w-0 flex-1">صوّر أو اختار صورة تتأكد بيها (اختياري)</span>
        <ChevronDown aria-hidden className={`size-5 shrink-0 text-ink-muted ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="space-y-3 px-3 pb-3">
          {/* `capture` opens the camera and hides the gallery on phones, so each has its own button. */}
          <div className="grid grid-cols-2 gap-2">
            <label className={pickButton}>
              <Camera aria-hidden className="size-5" />
              صوّر
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(event) => void pick(event)}
                className="sr-only"
              />
            </label>
            <label className={pickButton}>
              <Images aria-hidden className="size-5" />
              اختار صورة
              <input type="file" accept="image/*" onChange={(event) => void pick(event)} className="sr-only" />
            </label>
          </div>
          {failed && (
            <p role="alert" className="text-sm leading-relaxed">
              الصورة دي مش بتفتح هنا. جرّب صورة تانية أو كمّل من غيرها.
            </p>
          )}
          {preview && (
            <div className="relative">
              <img
                src={preview}
                alt="معاينة وضعك"
                className="max-h-64 w-full rounded-xl bg-canvas object-contain"
              />
              <button
                type="button"
                aria-label="شيل الصورة"
                onClick={() => setPreview(undefined)}
                className="absolute end-1 top-1 grid size-11 place-items-center rounded-full bg-canvas/80"
              >
                <X aria-hidden className="size-5" />
              </button>
            </div>
          )}
          <p className="text-sm leading-relaxed text-ink-muted">
            الصورة للمعاينة دلوقتي بس ومش بتتخزن في النسخة الاحتياطية عشان المساحة — الفحص التلقائي بالكاميرا للـ&nbsp;Big&nbsp;3
            هييجي قدام.
          </p>
          <TextField
            label="شايف إيه في الصورة؟ (اختياري)"
            value={note}
            onChange={onNote}
            maxLength={120}
            placeholder="أوسع من الكتف بـ 5 سم تقريباً"
          />
        </div>
      )}
    </div>
  );
}
