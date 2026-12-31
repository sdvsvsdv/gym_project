import { useEffect } from 'react';
import { reminderTitle } from '../../engine/supplementSchedule.ts';
import { notify } from './notifications.ts';
import { claimNotification, useAppSettings } from './scheduleStore.ts';
import { useSupplementReminders } from './useSupplementReminders.ts';

/** Browser notifications on every screen. Draws nothing, and stays silent until the user turns them on. */
export function SupplementNotifier() {
  const reminder = useSupplementReminders();
  // Part of the effect: turning them on in the middle of a window must notify right away.
  const isEnabled = Boolean(useAppSettings()?.supplementSchedulePrefs?.notificationsEnabled);
  const slot = reminder?.kind === 'due' ? reminder.slots[0] : undefined;
  const date = reminder?.date;
  const key = slot?.key;
  const title = slot && reminderTitle([slot], slot.pending);
  const body = reminder?.hasLateCaffeine
    ? 'خد بالك: الكافيين دلوقتي قريب من نومك.'
    : 'افتح الكوتش وعلّم عليها لما تاخدها.';

  useEffect(() => {
    if (!isEnabled || !date || !key || !title) return;
    notify({ title, body, tag: `${date}_${key}` }, () => claimNotification(date, key)).catch((error: unknown) =>
      console.warn(error),
    );
  }, [isEnabled, date, key, title, body]);
  return null;
}
