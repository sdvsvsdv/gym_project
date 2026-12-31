import type { TableName } from './database.ts';

export const TABLE_LABELS: Record<TableName, string> = {
  profile: 'البروفايل',
  exercises: 'التمارين',
  programs: 'البرامج',
  workoutLogs: 'سجل التمرينات',
  tweakExperiments: 'تجارب التكنيك',
  attendanceLog: 'الحضور',
  supplements: 'المكملات',
  supplementLogs: 'جرعات المكملات',
  hiddenIntakeLogs: 'الفتات',
  painReports: 'سجل الوجع',
  equipmentGuides: 'أدلة المعدات',
  stretchRoutines: 'الإطالات',
  coachMessages: 'كلام الكوتش',
  aiCache: 'ردود محفوظة',
  settings: 'الإعدادات',
};
