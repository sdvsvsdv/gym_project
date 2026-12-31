import { lazy } from 'react';
import { HashRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { DashboardPage } from '../features/dashboard/DashboardPage.tsx';
import { FirstRunGate } from '../features/onboarding/FirstRunGate.tsx';
import { WorkoutPage } from '../features/workout/WorkoutPage.tsx';
import { AppShell } from './AppShell.tsx';
import {
  ACTIVE_WORKOUT_PATH,
  EDIT_PROFILE_PATH,
  EQUIPMENT_PATH,
  EXERCISES_PATH,
  GUIDES_PATH,
  MINOR_MUSCLES_PATH,
  NEW_EXERCISE_PATH,
  NEW_PROGRAM_PATH,
  PAIN_GUIDE_PATH,
  POWERLIFTING_PATH,
  PROGRAMS_PATH,
  SETTINGS_PATH,
  STRETCHES_PATH,
  TWEAKS_PATH,
  VOLUME_PATH,
} from './navigation.ts';
import { ScreenBoundary } from './ScreenBoundary.tsx';

// The first two tabs ship with the app. The rest load on first visit; the service
// worker stores every file up front, so they open offline too.
const ExerciseLibraryPage = lazy(async () => ({
  default: (await import('../features/exercises/ExerciseLibraryPage.tsx')).ExerciseLibraryPage,
}));
const ExerciseDetailPage = lazy(async () => ({
  default: (await import('../features/exercises/ExerciseDetailPage.tsx')).ExerciseDetailPage,
}));
const ExerciseFormPage = lazy(async () => ({
  default: (await import('../features/exercises/ExerciseFormPage.tsx')).ExerciseFormPage,
}));
const ActiveWorkoutPage = lazy(async () => ({
  default: (await import('../features/workout/ActiveWorkoutPage.tsx')).ActiveWorkoutPage,
}));
const TweaksPage = lazy(async () => ({ default: (await import('../features/tweaks/TweaksPage.tsx')).TweaksPage }));
const StretchesPage = lazy(async () => ({
  default: (await import('../features/stretches/StretchesPage.tsx')).StretchesPage,
}));
const VolumePage = lazy(async () => ({ default: (await import('../features/volume/VolumePage.tsx')).VolumePage }));
const GuidesPage = lazy(async () => ({ default: (await import('../features/guides/GuidesPage.tsx')).GuidesPage }));
const EquipmentPage = lazy(async () => ({
  default: (await import('../features/guides/EquipmentPage.tsx')).EquipmentPage,
}));
const MinorMusclesPage = lazy(async () => ({
  default: (await import('../features/guides/MinorMusclesPage.tsx')).MinorMusclesPage,
}));
const PainGuidePage = lazy(async () => ({
  default: (await import('../features/guides/PainGuidePage.tsx')).PainGuidePage,
}));
const NutritionPage = lazy(async () => ({
  default: (await import('../features/nutrition/NutritionPage.tsx')).NutritionPage,
}));
const ProgramsPage = lazy(async () => ({
  default: (await import('../features/programs/ProgramsPage.tsx')).ProgramsPage,
}));
const ProgramGeneratorPage = lazy(async () => ({
  default: (await import('../features/programs/ProgramGeneratorPage.tsx')).ProgramGeneratorPage,
}));
const ProgramEditorPage = lazy(async () => ({
  default: (await import('../features/programs/ProgramEditorPage.tsx')).ProgramEditorPage,
}));
const PowerliftingPage = lazy(async () => ({
  default: (await import('../features/programs/powerlifting/PowerliftingPage.tsx')).PowerliftingPage,
}));
const SystemPage = lazy(async () => ({
  default: (await import('../features/programs/powerlifting/SystemPage.tsx')).SystemPage,
}));
const SettingsPage = lazy(async () => ({
  default: (await import('../features/settings/SettingsPage.tsx')).SettingsPage,
}));
const EditProfilePage = lazy(async () => ({
  default: (await import('../features/onboarding/EditProfilePage.tsx')).EditProfilePage,
}));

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
          <Route path={ACTIVE_WORKOUT_PATH} element={<ActiveWorkoutPage />} />
          <Route path={PROGRAMS_PATH} element={<ProgramsPage />} />
          <Route path={POWERLIFTING_PATH} element={<PowerliftingPage />} />
          <Route path="/nutrition" element={<NutritionPage />} />
          <Route path={GUIDES_PATH} element={<GuidesPage />} />
          <Route path={EQUIPMENT_PATH} element={<EquipmentPage />} />
          <Route path={MINOR_MUSCLES_PATH} element={<MinorMusclesPage />} />
          <Route path={PAIN_GUIDE_PATH} element={<PainGuidePage />} />
          <Route path={EXERCISES_PATH} element={<ExerciseLibraryPage />} />
          <Route path={`${EXERCISES_PATH}/:id`} element={<ExerciseDetailPage />} />
          <Route path={TWEAKS_PATH} element={<TweaksPage />} />
          <Route path={STRETCHES_PATH} element={<StretchesPage />} />
          <Route path={VOLUME_PATH} element={<VolumePage />} />
          <Route path={SETTINGS_PATH} element={<SettingsPage />} />
        </Route>
        {/* Outside the shell: no bottom nav or coach button while editing. */}
        <Route
          element={
            <FirstRunGate>
              <ScreenBoundary>
                <Outlet />
              </ScreenBoundary>
            </FirstRunGate>
          }
        >
          <Route path={NEW_EXERCISE_PATH} element={<ExerciseFormPage />} />
          <Route path={`${EXERCISES_PATH}/:id/edit`} element={<ExerciseFormPage />} />
          <Route path={NEW_PROGRAM_PATH} element={<ProgramGeneratorPage />} />
          <Route path={`${POWERLIFTING_PATH}/:systemId`} element={<SystemPage />} />
          <Route path={`${PROGRAMS_PATH}/:id`} element={<ProgramEditorPage />} />
        </Route>
        <Route
          path={EDIT_PROFILE_PATH}
          element={
            <ScreenBoundary>
              <EditProfilePage />
            </ScreenBoundary>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
