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

export function screenTitle(pathname: string): string {
  if (pathname === SETTINGS_PATH) return 'الإعدادات';
  return TABS.find((tab) => tab.path === pathname)?.label ?? 'الكوتش';
}
