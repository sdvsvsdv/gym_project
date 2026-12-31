import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { BALANCED_MIX } from '../../config/profileOptions.ts';
import { db } from '../../db/database.ts';
import type { HiddenIntakeLog, ISODate, SupplementItem, SupplementLog, UserProfile } from '../../db/types.ts';
import { evaluateSupplementROI, monthlyCost, SUMMARY_DAYS, type NutritionProfile } from '../../engine/nutritionEngine.ts';
import { addDays } from '../../utils/dates.ts';

export interface NutritionData {
  /** `unavailable`: storage is blocked or silent. The catalog still shows, but nothing can be saved. */
  status: 'ready' | 'unavailable';
  supplements: readonly SupplementItem[];
  /** The last 90 days, enough for a long streak. */
  supplementLogs: readonly SupplementLog[];
  /** The last 7 days and the one before, for a night that started yesterday. */
  hiddenLogs: readonly HiddenIntakeLog[];
}

const OPEN_TIMEOUT_MS = 3000;
const STREAK_DAYS = 90;

/** Live copy of the three nutrition tables. `undefined` until they answer. */
export function useNutrition(today: ISODate): NutritionData | undefined {
  const [data, setData] = useState<NutritionData>();

  useEffect(() => {
    let done = false;
    // Blocked storage, or rows that never arrive: show the built-in catalog instead.
    const showCatalog = () =>
      void import('../../db/seedSupplements.ts')
        .then(({ SEED_SUPPLEMENTS }) => SEED_SUPPLEMENTS)
        .catch((): readonly SupplementItem[] => [])
        .then((supplements) => {
          if (!done) setData({ status: 'unavailable', supplements, supplementLogs: [], hiddenLogs: [] });
        });
    const timer = setTimeout(showCatalog, OPEN_TIMEOUT_MS);
    const subscription = liveQuery(async () => {
      const [supplements, supplementLogs, hiddenLogs] = await Promise.all([
        db.supplements.toArray(),
        db.supplementLogs.where('date').aboveOrEqual(addDays(today, -STREAK_DAYS)).toArray(),
        db.hiddenIntakeLogs.where('date').aboveOrEqual(addDays(today, -SUMMARY_DAYS)).toArray(),
      ]);
      return { supplements, supplementLogs, hiddenLogs };
    }).subscribe({
      next: (rows) => {
        if (rows.supplements.length === 0) return; // The first start is still filling the table.
        done = true;
        clearTimeout(timer);
        setData({ status: 'ready', ...rows });
      },
      error: (error: unknown) => {
        console.warn(error);
        clearTimeout(timer);
        done = false;
        showCatalog();
      },
    });
    return () => {
      done = true;
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [today]);

  return data;
}

export const DEFAULT_BEDTIME = 23;

/** The parts of the profile the scores need. Balanced and without a budget until there is one. */
export const nutritionProfile = (profile: UserProfile | undefined): NutritionProfile =>
  profile ?? { goalMix: BALANCED_MIX, monthlySuppBudget: 0, currency: 'EGP' };

// --- Supplements ---

/** Brings the derived cost and score up to date. */
export function withScores(item: SupplementItem, profile: NutritionProfile): SupplementItem {
  const { score, verdict } = evaluateSupplementROI(item, profile);
  const cost = monthlyCost(item, item.priceCurrency ?? profile.currency) ?? 0;
  return { ...item, monthlyCostEst: cost, roiScore: score, roiVerdict: verdict };
}

/** Writes one supplement whole. */
export async function saveSupplement(item: SupplementItem, profile: NutritionProfile): Promise<void> {
  await db.supplements.put(withScores(item, profile));
}

export async function setInStack(item: SupplementItem, isActiveInStack: boolean): Promise<void> {
  // `add` covers a row that has not been seeded yet.
  const updated = await db.supplements.update(item.id, { isActiveInStack });
  if (updated === 0 && !(await db.supplements.get(item.id))) await db.supplements.add({ ...item, isActiveInStack });
}

/** Custom supplements only: a built-in one would come back on the next start. */
export async function deleteSupplement(id: string): Promise<void> {
  await db.transaction('rw', db.supplements, db.supplementLogs, async () => {
    await db.supplements.delete(id);
    await db.supplementLogs.where('supplementId').equals(id).delete();
  });
}

// --- Doses ---

const doseLog = (item: SupplementItem, date: ISODate, takenAt: string | undefined): SupplementLog => ({
  id: `${date}_${item.id}`,
  date,
  supplementId: item.id,
  taken: true,
  ...(takenAt ? { takenAt } : {}),
  ...(item.caffeineMg ? { caffeineMg: item.caffeineMg } : {}),
});

export async function markTaken(item: SupplementItem, date: ISODate, takenAt: string | undefined): Promise<void> {
  await db.supplementLogs.put(doseLog(item, date, takenAt));
}

/** Taken just now. */
export async function markAllTaken(items: readonly SupplementItem[], date: ISODate): Promise<void> {
  const takenAt = new Date().toISOString();
  await db.supplementLogs.bulkPut(items.map((item) => doseLog(item, date, takenAt)));
}

export const unmarkTaken = (id: string) => db.supplementLogs.delete(id);
export const setTakenAt = (id: string, takenAt: string) => db.supplementLogs.update(id, { takenAt });

// --- Hidden intake ---

export type IntakeEntry = Omit<HiddenIntakeLog, 'id'>;

export async function saveIntake(entry: IntakeEntry, id: string = crypto.randomUUID()): Promise<void> {
  await db.hiddenIntakeLogs.put({ ...entry, id });
}

export const deleteIntake = (id: string) => db.hiddenIntakeLogs.delete(id);

// --- Budget ---

export const setBudget = (monthlySuppBudget: number) =>
  db.profile.update('me', { monthlySuppBudget, updatedAt: new Date().toISOString() });
