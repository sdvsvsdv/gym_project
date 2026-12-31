import { useSearchParams } from 'react-router-dom';
import { ChoiceChip } from '../../../components/ChoiceChip.tsx';
import { Toast } from '../../../components/Toast.tsx';
import { useExercises } from '../../../db/exerciseStore.ts';
import { useProfile } from '../../../db/profileStore.ts';
import { clearProgramNotice, useProgramNotice } from '../programStore.ts';
import { PercentCalculator } from './PercentCalculator.tsx';
import { StickingPointFinder } from './StickingPointFinder.tsx';
import { SystemsExplorer } from './SystemsExplorer.tsx';

const TOOLS = [
  { id: 'systems', label: 'الأنظمة' },
  { id: 'calculator', label: 'حاسبة 1RM' },
  { id: 'sticking', label: 'بتقف فين؟' },
] as const;

/** Classic systems, the percentage calculator and the sticking-point finder. */
export function PowerliftingPage() {
  const [params, setParams] = useSearchParams();
  const profileStatus = useProfile((state) => state.status);
  const libraryStatus = useExercises((state) => state.status);
  const notice = useProgramNotice((state) => state.notice);
  if (profileStatus === 'loading' || libraryStatus === 'loading') return null;
  const tool = TOOLS.find(({ id }) => id === params.get('tool'))?.id ?? 'systems';
  return (
    <>
      <div className="space-y-4">
        <div role="group" aria-label="أدوات الـ Powerlifting" className="grid grid-cols-3 gap-2">
          {TOOLS.map(({ id, label }) => (
            <ChoiceChip key={id} selected={tool === id} onClick={() => setParams({ tool: id }, { replace: true })} className="rounded-xl px-1 text-sm">
              {label}
            </ChoiceChip>
          ))}
        </div>
        {tool === 'systems' && <SystemsExplorer />}
        {tool === 'calculator' && <PercentCalculator />}
        {tool === 'sticking' && <StickingPointFinder />}
      </div>
      <Toast notice={notice} onClose={clearProgramNotice} />
    </>
  );
}
