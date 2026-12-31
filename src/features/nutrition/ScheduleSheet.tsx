import { BellRing } from 'lucide-react';
import { useState } from 'react';
import { Sheet } from '../../components/Sheet.tsx';
import type { SupplementSchedulePrefs } from '../../db/types.ts';
import { resolveSlotTimes, SLOT_LABELS, SUPPLEMENT_SLOTS } from '../../engine/supplementSchedule.ts';
import { clockLabel } from './labels.ts';
import { askForNotifications, notificationSupport } from './notifications.ts';
import { OUTLINE_BUTTON, PRIMARY_BUTTON, TimeField, type Run } from './parts.tsx';
import { saveSlotTimes, setNotificationsEnabled } from './scheduleStore.ts';

interface ScheduleSheetProps {
  prefs: SupplementSchedulePrefs;
  bedtimeHour: number;
  run: Run;
  onClose: () => void;
}

/** The clock behind each part of the day, and the browser notifications. */
export function ScheduleSheet({ prefs, bedtimeHour, run, onClose }: ScheduleSheetProps) {
  const defaults = resolveSlotTimes(bedtimeHour);
  const [times, setTimes] = useState(() => resolveSlotTimes(bedtimeHour, prefs.slotTimes));
  const [support, setSupport] = useState(notificationSupport);
  const isOn = Boolean(prefs.notificationsEnabled) && support === 'granted';

  const save = async (close: () => void) => {
    // Only real changes are stored, so "before bed" keeps following a new bedtime.
    const changed = SUPPLEMENT_SLOTS.filter((slot) => times[slot] && times[slot] !== defaults[slot]);
    const slotTimes = Object.fromEntries(changed.map((slot) => [slot, times[slot]]));
    if (await run(() => saveSlotTimes(slotTimes), 'المواعيد اتحفظت. لو ضايفها للتقويم، ضيف الملف من جديد.')) close();
  };

  const toggle = async () => {
    if (isOn) {
      await run(() => setNotificationsEnabled(false), 'الإشعارات اتقفلت.');
      return;
    }
    const answer = await askForNotifications().catch(() => notificationSupport());
    setSupport(answer);
    if (answer === 'granted') await run(() => setNotificationsEnabled(true), 'الإشعارات اتفعّلت.');
  };

  return (
    <Sheet title="ظبط المواعيد والإشعارات" onClose={onClose}>
      {(close) => (
        <div className="space-y-4">
          <div className="grid grid-cols-2 items-end gap-3">
            {SUPPLEMENT_SLOTS.map((slot) => (
              <TimeField
                key={slot}
                label={SLOT_LABELS[slot]}
                value={times[slot]}
                onChange={(value) => setTimes({ ...times, [slot]: value })}
              />
            ))}
          </div>
          <p className="text-sm leading-relaxed text-ink-muted">
            «قبل النوم» محسوبة من ميعاد نومك في البروفايل ({clockLabel(`${bedtimeHour}:00`)}) لحد ما تغيّرها.
          </p>
          <button type="button" onClick={() => void save(close)} className={PRIMARY_BUTTON}>
            احفظ المواعيد
          </button>
          <button type="button" onClick={() => setTimes(defaults)} className={`${OUTLINE_BUTTON} w-full`}>
            رجّع المواعيد الأصلية
          </button>

          <section aria-labelledby="notify-title" className="space-y-2 border-t border-line pt-4">
            <h3 id="notify-title" className="flex items-center gap-2 font-semibold">
              <BellRing aria-hidden className="size-5 text-ink-muted" />
              إشعارات التطبيق
            </h3>
            {support !== 'unsupported' && support !== 'denied' && (
              <button
                type="button"
                data-notifications={isOn}
                aria-pressed={isOn}
                onClick={() => void toggle()}
                className={`${OUTLINE_BUTTON} w-full ${isOn ? 'border-accent/50 text-accent' : ''}`}
              >
                {isOn ? 'الإشعارات شغالة · اقفلها' : 'تفعيل إشعارات التطبيق'}
              </button>
            )}
            {support === 'unsupported' && (
              <p className="text-sm leading-relaxed">
                المتصفح ده مابيدعمش الإشعارات. على iPhone، ضيف التطبيق للشاشة الرئيسية وافتحه منها.
              </p>
            )}
            {support === 'denied' && (
              <p className="text-sm leading-relaxed text-caution">
                الإشعارات مقفولة من المتصفح. افتحها من إعدادات الموقع وارجع هنا.
              </p>
            )}
            <p data-push-note className="text-sm leading-relaxed text-ink-muted">
              إشعارات المتصفح شغالة والتطبيق مفتوح أو في الخلفية، والموبايل ممكن يوقفها لو سايبه فترة. أما التنبيه
              والتطبيق مقفول، فالمضمون حالياً زرار إضافة المواعيد للتقويم (.ics)، والإشعارات السحابية التلقائية هتتضاف في
              الخطوة الجاية.
            </p>
          </section>
        </div>
      )}
    </Sheet>
  );
}
