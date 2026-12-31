import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { Toast, type Notice } from '../../components/Toast.tsx';
import { useProfile } from '../../db/profileStore.ts';
import {
  caffeineEntries,
  evaluateCaffeineTiming,
  evaluateStackBudget,
  summarizeCaffeineDay,
  summarizeHiddenIntake,
  SUMMARY_DAYS,
} from '../../engine/nutritionEngine.ts';
import { addDays } from '../../utils/dates.ts';
import { useToday } from '../../utils/useToday.ts';
import { BudgetTab } from './BudgetTab.tsx';
import { IntakeTab } from './IntakeTab.tsx';
import { DEFAULT_BEDTIME, nutritionProfile, useNutrition } from './nutritionStore.ts';
import { useNow, type Run } from './parts.tsx';
import { syncPricesIfDue } from './priceSyncStore.ts';
import { useAppSettings } from './scheduleStore.ts';
import { StackTab } from './StackTab.tsx';
import { SummaryStrip } from './SummaryStrip.tsx';

const TABS = [
  { id: 'doses', label: 'جرعاتي' },
  { id: 'budget', label: 'الميزانية والـ\u00a0ROI' },
  { id: 'intake', label: 'الفتات والكافيين' },
] as const;
type TabId = (typeof TABS)[number]['id'];

/** Supplements, what they cost, and the small things that slip into the day. */
export function NutritionPage() {
  const today = useToday();
  const now = useNow();
  const { status: profileStatus, profile } = useProfile();
  const data = useNutrition(today);
  const settings = useAppSettings();
  // In the address, so a reload or a trip to the profile comes back to the same tab.
  const [params, setParams] = useSearchParams();
  const [notice, setNotice] = useState<Notice | null>(null);
  const closeNotice = useCallback(() => setNotice(null), []);

  const isReady = data?.status === 'ready';
  useEffect(() => {
    if (isReady) void syncPricesIfDue();
  }, [isReady]);

  if (!data || !settings || profileStatus === 'loading') return null; // A few milliseconds; zeros would flash.

  const tab = TABS.find(({ id }) => id === params.get('tab'))?.id ?? 'doses';
  const openTab = (id: TabId) => setParams(id === 'doses' ? {} : { tab: id }, { replace: true });
  const run: Run = async (write, successText) => {
    try {
      await write();
      setNotice(successText ? { kind: 'success', text: successText } : null);
      return true;
    } catch (error) {
      console.warn(error);
      setNotice({ kind: 'error', text: 'ماتحفظش. اتأكد إن المتصفح سامح بالحفظ وجرّب تاني.' });
      return false;
    }
  };

  const bedtimeHour = profile?.bedtimeHour ?? DEFAULT_BEDTIME;
  const scoring = nutritionProfile(profile);
  const stack = evaluateStackBudget(data.supplements, scoring);
  const summary = summarizeHiddenIntake(data.hiddenLogs, today);
  const entries = caffeineEntries(data.hiddenLogs, data.supplementLogs);
  const caffeine = summarizeCaffeineDay(entries, today, bedtimeHour);
  const weekStart = addDays(today, 1 - SUMMARY_DAYS);
  const inWeek = ({ date }: { date: string }) => date >= weekStart && date <= today;

  return (
    <>
      <div className="space-y-3">
        {data.status === 'unavailable' && (
          <p role="status" className="rounded-2xl border border-line bg-surface-raised p-4 leading-relaxed">
            تقدر تتفرج على المكملات، بس المتصفح مانع الحفظ فمش هينفع تسجل. لو فاتح تصفح خفي، افتحه من نافذة عادية.
          </p>
        )}
        <SummaryStrip
          stack={stack}
          currency={scoring.currency}
          caffeine={caffeine}
          timing={evaluateCaffeineTiming(now, bedtimeHour)}
          todayKcal={summary.today.kcal}
        />
        <div role="group" aria-label="أقسام المكملات" className="grid grid-cols-3 gap-2">
          {TABS.map(({ id, label }) => (
            <ChoiceChip
              key={id}
              selected={tab === id}
              onClick={() => openTab(id)}
              className="rounded-xl px-1 py-1 text-sm leading-snug"
            >
              {label}
            </ChoiceChip>
          ))}
        </div>

        {tab === 'doses' && (
          <StackTab
            now={now}
            bedtimeHour={bedtimeHour}
            prefs={settings.supplementSchedulePrefs ?? {}}
            nickname={profile?.nickname}
            stack={stack.ranked.map(({ item }) => item).filter((item) => item.isActiveInStack)}
            logs={data.supplementLogs}
            caffeine={entries}
            run={run}
            onOpenCatalog={() => openTab('budget')}
          />
        )}
        {tab === 'budget' && <BudgetTab stack={stack} profile={scoring} settings={settings} now={now} run={run} />}
        {tab === 'intake' && (
          <IntakeTab
            today={today}
            now={now}
            bedtimeHour={bedtimeHour}
            logs={data.hiddenLogs.filter(inWeek)}
            summary={summary}
            caffeine={caffeine}
            supplementCaffeineMg={caffeineEntries([], data.supplementLogs.filter(inWeek)).reduce((sum, { mg }) => sum + mg, 0)}
            run={run}
          />
        )}

        <p className="pt-2 text-sm leading-relaxed text-ink-muted">
          معلومات عامة ومش نصيحة طبية. لو بتاخد أدوية، أو في حمل أو رضاعة، أو عندك مشكلة في الكلى أو القلب أو مرض مزمن، اسأل
          دكتورك قبل أي مكمل.
        </p>
      </div>
      <Toast notice={notice} onClose={closeNotice} />
    </>
  );
}
