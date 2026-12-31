import { HashRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { DashboardPage } from '../features/dashboard/DashboardPage.tsx';
import { ExerciseDetailPage } from '../features/exercises/ExerciseDetailPage.tsx';
import { ExerciseFormPage } from '../features/exercises/ExerciseFormPage.tsx';
import { ExerciseLibraryPage } from '../features/exercises/ExerciseLibraryPage.tsx';
import { GuidesPage } from '../features/guides/GuidesPage.tsx';
import { NutritionPage } from '../features/nutrition/NutritionPage.tsx';
import { EditProfilePage } from '../features/onboarding/EditProfilePage.tsx';
import { FirstRunGate } from '../features/onboarding/FirstRunGate.tsx';
import { ProgramsPage } from '../features/programs/ProgramsPage.tsx';
import { SettingsPage } from '../features/settings/SettingsPage.tsx';
import { WorkoutPage } from '../features/workout/WorkoutPage.tsx';
import { AppShell } from './AppShell.tsx';
import { EDIT_PROFILE_PATH, EXERCISES_PATH, NEW_EXERCISE_PATH, SETTINGS_PATH } from './navigation.ts';

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route
          element={
            <FirstRunGate>
              <AppShell />
            </FirstRunGate>
          }
        >
          <Route path="/" element={<DashboardPage />} />
          <Route path="/workout" element={<WorkoutPage />} />
          <Route path="/programs" element={<ProgramsPage />} />
          <Route path="/nutrition" element={<NutritionPage />} />
          <Route path="/guides" element={<GuidesPage />} />
          <Route path={EXERCISES_PATH} element={<ExerciseLibraryPage />} />
          <Route path={`${EXERCISES_PATH}/:id`} element={<ExerciseDetailPage />} />
          <Route path={SETTINGS_PATH} element={<SettingsPage />} />
        </Route>
        {/* Outside the shell: no bottom nav or coach button while editing. */}
        <Route
          element={
            <FirstRunGate>
              <Outlet />
            </FirstRunGate>
          }
        >
          <Route path={NEW_EXERCISE_PATH} element={<ExerciseFormPage />} />
          <Route path={`${EXERCISES_PATH}/:id/edit`} element={<ExerciseFormPage />} />
        </Route>
        <Route path={EDIT_PROFILE_PATH} element={<EditProfilePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
