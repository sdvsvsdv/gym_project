import { useMemo } from 'react';
import { useProfile } from '../../db/profileStore.ts';
import { buildDailyBriefing, type DailyBriefing } from '../../engine/coachRules.ts';
import { useToday } from '../../utils/useToday.ts';
import { useAttendance } from '../dashboard/attendanceStore.ts';

/** Today's briefing, kept current as the profile and the attendance change. */
export function useBriefing(): DailyBriefing {
  const todayDate = useToday();
  const profile = useProfile((state) => state.profile);
  const attendance = useAttendance((state) => state.entries);
  return useMemo(() => buildDailyBriefing({ todayDate, profile, attendance }), [todayDate, profile, attendance]);
}
