import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { BUILT_IN_GUIDE_IDS } from '../../db/builtInGuideIds.ts';
import { db } from '../../db/database.ts';
import type { EquipmentGuide } from '../../db/types.ts';

const OPEN_TIMEOUT_MS = 3000;
const position = ({ id }: EquipmentGuide) => {
  const index = BUILT_IN_GUIDE_IDS.indexOf(id);
  return index < 0 ? BUILT_IN_GUIDE_IDS.length : index;
};

/** Guides in the curated order. `undefined` while loading, empty when nothing answered. */
export function useEquipmentGuides(): readonly EquipmentGuide[] | undefined {
  const [guides, setGuides] = useState<readonly EquipmentGuide[]>();

  useEffect(() => {
    let done = false;
    // Blocked storage, or rows that never arrive: show the built-in file instead.
    const loadBuiltIns = () =>
      void import('../../db/seedEquipmentGuides.ts')
        .then(({ SEED_EQUIPMENT_GUIDES }) => SEED_EQUIPMENT_GUIDES)
        .catch((): readonly EquipmentGuide[] => [])
        .then((rows) => {
          if (!done) setGuides(rows);
        });
    const timer = setTimeout(loadBuiltIns, OPEN_TIMEOUT_MS);
    const subscription = liveQuery(() => db.equipmentGuides.toArray()).subscribe({
      next: (rows) => {
        if (rows.length === 0) return; // The first start is still filling the table.
        done = true;
        clearTimeout(timer);
        setGuides(rows.sort((a, b) => position(a) - position(b)));
      },
      error: () => {
        clearTimeout(timer);
        loadBuiltIns();
      },
    });
    return () => {
      done = true;
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, []);

  return guides;
}
