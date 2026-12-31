import { BookOpen, CalendarCheck, ClipboardList, Dumbbell, Pill, type LucideIcon } from 'lucide-react';

export interface Tab {
  path: string;
  label: string;
  icon: LucideIcon;
}

/** Bottom navigation, in reading order (first item sits on the right in RTL). */
export const TABS: readonly Tab[] = [
  { path: '/', label: 'اليوم', icon: CalendarCheck },
  { path: '/workout', label: 'التمرين', icon: Dumbbell },
  { path: '/programs', label: 'البرامج', icon: ClipboardList },
  { path: '/nutrition', label: 'المكملات', icon: Pill },
  { path: '/guides', label: 'الأدلة', icon: BookOpen },
];

export const SETTINGS_PATH = '/settings';
export const EDIT_PROFILE_PATH = '/profile';
export const EXERCISES_PATH = '/exercises';
export const NEW_EXERCISE_PATH = '/exercises/new';
export const ACTIVE_WORKOUT_PATH = '/workout/active';
export const TWEAKS_PATH = '/tweaks';
export const STRETCHES_PATH = '/stretches';

export const exercisePath = (id: string) => `${EXERCISES_PATH}/${encodeURIComponent(id)}`;
export const editExercisePath = (id: string) => `${exercisePath(id)}/edit`;

/** Screens reached from a tab. `undefined` for the tabs themselves. */
export function parentPath(pathname: string): string | undefined {
  if ([EXERCISES_PATH, ACTIVE_WORKOUT_PATH, TWEAKS_PATH, STRETCHES_PATH].includes(pathname)) return '/workout';
  return pathname.startsWith(`${EXERCISES_PATH}/`) ? EXERCISES_PATH : undefined;
}

/** Tab to highlight: the library, tweaks lab, stretches and the session live under the workout tab. */
export function activeTabPath(pathname: string): string {
  const underWorkout =
    pathname.startsWith(EXERCISES_PATH) || [ACTIVE_WORKOUT_PATH, TWEAKS_PATH, STRETCHES_PATH].includes(pathname);
  return underWorkout ? '/workout' : pathname;
}

export function screenTitle(pathname: string): string {
  if (pathname === SETTINGS_PATH) return 'الإعدادات';
  if (pathname === ACTIVE_WORKOUT_PATH) return 'تمرينة شغالة';
  if (pathname === TWEAKS_PATH) return 'معمل التريكات';
  if (pathname === STRETCHES_PATH) return 'التسخين والاستريتش';
  if (pathname === EXERCISES_PATH) return 'مكتبة التمارين';
  if (pathname.startsWith(`${EXERCISES_PATH}/`)) return 'التمرينة';
  return TABS.find((tab) => tab.path === pathname)?.label ?? 'الكوتش';
}
