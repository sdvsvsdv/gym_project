import type { Notice } from '../../components/Toast.tsx';
import { DueBanner } from './DueBanner.tsx';
import type { Run } from './parts.tsx';
import { useSupplementReminders } from './useSupplementReminders.ts';

/** On the home screen, only while something in the stack is due or was missed today. */
export function DueSupplementNote({ onNotice }: { onNotice: (notice: Notice) => void }) {
  const reminder = useSupplementReminders();
  if (!reminder) return null;
  const run: Run = async (write, successText) => {
    try {
      await write();
      if (successText) onNotice({ kind: 'success', text: successText });
      return true;
    } catch (error) {
      console.warn(error);
      onNotice({ kind: 'error', text: 'ماتحفظش. اتأكد إن المتصفح سامح بالحفظ وجرّب تاني.' });
      return false;
    }
  };
  return <DueBanner reminder={reminder} run={run} withLink />;
}
