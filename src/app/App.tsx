import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { DashboardPage } from '../features/dashboard/DashboardPage.tsx';
import { GuidesPage } from '../features/guides/GuidesPage.tsx';
import { NutritionPage } from '../features/nutrition/NutritionPage.tsx';
import { ProgramsPage } from '../features/programs/ProgramsPage.tsx';
import { SettingsPage } from '../features/settings/SettingsPage.tsx';
import { WorkoutPage } from '../features/workout/WorkoutPage.tsx';
import { AppShell } from './AppShell.tsx';
import { SETTINGS_PATH } from './navigation.ts';

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/workout" element={<WorkoutPage />} />
          <Route path="/programs" element={<ProgramsPage />} />
          <Route path="/nutrition" element={<NutritionPage />} />
          <Route path="/guides" element={<GuidesPage />} />
          <Route path={SETTINGS_PATH} element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
