import { BookOpen, CalendarCheck, ClipboardList, Dumbbell, Pill, type LucideIcon } from 'lucide-react';
import type { Big3Family, MuscleGroup } from '../db/types.ts';

export interface Tab {
  path: string;
  label: string;
  icon: LucideIcon;
}

export const PROGRAMS_PATH = '/programs';
export const GUIDES_PATH = '/guides';

/** Bottom navigation, in reading order (first item sits on the right in RTL). */
export const TABS: readonly Tab[] = [
  { path: '/', label: 'اليوم', icon: CalendarCheck },
  { path: '/workout', label: 'التمرين', icon: Dumbbell },
  { path: PROGRAMS_PATH, label: 'البرامج', icon: ClipboardList },
  { path: '/nutrition', label: 'المكملات', icon: Pill },
  { path: GUIDES_PATH, label: 'الأدلة', icon: BookOpen },
];

export const SETTINGS_PATH = '/settings';
export const EDIT_PROFILE_PATH = '/profile';
export const EXERCISES_PATH = '/exercises';
export const NEW_EXERCISE_PATH = '/exercises/new';
export const ACTIVE_WORKOUT_PATH = '/workout/active';
export const TWEAKS_PATH = '/tweaks';
export const STRETCHES_PATH = '/stretches';
export const VOLUME_PATH = '/volume';
export const NEW_PROGRAM_PATH = '/programs/new';
export const POWERLIFTING_PATH = '/programs/powerlifting';

export const EQUIPMENT_PATH = '/guides/equipment';
export const MINOR_MUSCLES_PATH = '/guides/muscles';
export const PAIN_GUIDE_PATH = '/guides/pain';

export const exercisePath = (id: string) => `${EXERCISES_PATH}/${encodeURIComponent(id)}`;
/** The library, showing only exercises for one muscle. */
export const muscleExercisesPath = (muscle: MuscleGroup) => `${EXERCISES_PATH}?muscle=${muscle}`;
/** The equipment guide, open at one item and, for the belt, at one lift. */
export const equipmentPath = (guideId: string, lift?: Big3Family) =>
  `${EQUIPMENT_PATH}?guide=${guideId}${lift ? `&lift=${lift}` : ''}`;
export const programPath = (id: string) => `${PROGRAMS_PATH}/${encodeURIComponent(id)}`;
export const systemPath = (systemId: string) => `${POWERLIFTING_PATH}/${systemId}`;
export const editExercisePath = (id: string) => `${exercisePath(id)}/edit`;

const WORKOUT_SCREENS = [ACTIVE_WORKOUT_PATH, TWEAKS_PATH, STRETCHES_PATH, VOLUME_PATH];

/** Screens reached from a tab. `undefined` for the tabs themselves. */
export function parentPath(pathname: string): string | undefined {
  if (pathname === POWERLIFTING_PATH) return PROGRAMS_PATH;
  if (pathname.startsWith(`${GUIDES_PATH}/`)) return GUIDES_PATH;
  if ([EXERCISES_PATH, ...WORKOUT_SCREENS].includes(pathname)) return '/workout';
  return pathname.startsWith(`${EXERCISES_PATH}/`) ? EXERCISES_PATH : undefined;
}

/** Tab to highlight: the library, tweaks lab, stretches, weekly load and the session live under the workout tab. */
export function activeTabPath(pathname: string): string {
  if (pathname === POWERLIFTING_PATH) return PROGRAMS_PATH;
  if (pathname.startsWith(`${GUIDES_PATH}/`)) return GUIDES_PATH;
  return pathname.startsWith(EXERCISES_PATH) || WORKOUT_SCREENS.includes(pathname) ? '/workout' : pathname;
}

export function screenTitle(pathname: string): string {
  if (pathname === SETTINGS_PATH) return 'الإعدادات';
  if (pathname === ACTIVE_WORKOUT_PATH) return 'تمرينة شغالة';
  if (pathname === TWEAKS_PATH) return 'معمل التريكات';
  if (pathname === STRETCHES_PATH) return 'التسخين والاستريتش';
  if (pathname === VOLUME_PATH) return 'حمل الأسبوع';
  if (pathname === POWERLIFTING_PATH) return 'Powerlifting';
  if (pathname === EQUIPMENT_PATH) return 'دليل المعدات';
  if (pathname === MINOR_MUSCLES_PATH) return 'العضلات المنسية';
  if (pathname === PAIN_GUIDE_PATH) return 'أوجاع الجيم';
  if (pathname === EXERCISES_PATH) return 'مكتبة التمارين';
  if (pathname.startsWith(`${EXERCISES_PATH}/`)) return 'التمرينة';
  return TABS.find((tab) => tab.path === pathname)?.label ?? 'الكوتش';
}
