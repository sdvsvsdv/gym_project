import { useEffect, useState } from 'react';
import type { ISODate } from '../db/types.ts';
import { toISODate } from './dates.ts';

/** Today's date. An installed app can stay open for days, so it is checked again on every return. */
export function useToday(): ISODate {
  const [today, setToday] = useState(() => toISODate(new Date()));

  useEffect(() => {
    const refresh = () => setToday(toISODate(new Date()));
    const timer = setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  return today;
}
