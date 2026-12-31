import { useMemo } from 'react';
import { useProfile } from '../../db/profileStore.ts';
import { buildDailyBriefing, type DailyBriefing } from '../../engine/coachRules.ts';
import { useToday } from '../../utils/useToday.ts';
import { useAttendance } from '../dashboard/attendanceStore.ts';
import { useActiveProgram, useTodaySchedule, useTrainingWeekdays } from '../programs/activeProgram.ts';
import { useWeekLoad } from '../volume/useWeekLoad.ts';

const CNS_LEVELS = { light: 'low', moderate: 'moderate', high: 'high', deload: 'high' } as const;

/** Today's briefing, kept current as the profile, the attendance, the program and the training load change. */
export function useBriefing(): DailyBriefing {
  const todayDate = useToday();
  const profile = useProfile((state) => state.profile);
  const attendance = useAttendance((state) => state.entries);
  const tier = useWeekLoad()?.tier;
  const recentCnsLevel = tier && CNS_LEVELS[tier];
  const activeProgramLabel = useActiveProgram()?.name;
  const schedule = useTodaySchedule();
  const trainingDays = useTrainingWeekdays();
  return useMemo(
    () =>
      buildDailyBriefing({
        todayDate,
        profile,
        attendance,
        recentCnsLevel,
        activeProgramLabel,
        schedule,
        trainingDays,
      }),
    [todayDate, profile, attendance, recentCnsLevel, activeProgramLabel, schedule, trainingDays],
  );
}
