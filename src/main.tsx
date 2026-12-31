import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App.tsx';
import { watchExercises } from './db/exerciseStore.ts';
import { watchProfile } from './db/profileStore.ts';
import { ensureSeeded, openDatabase } from './db/seed.ts';
import { watchAttendance } from './features/dashboard/attendanceStore.ts';
import { watchPrograms } from './features/programs/activeProgram.ts';
import { watchTweaks } from './features/tweaks/tweakStore.ts';
import { watchWorkouts } from './features/workout/workoutStore.ts';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element in index.html');

// Not awaited: the UI must appear even when the browser blocks storage.
const databaseReady = openDatabase();
databaseReady.catch((error: unknown) => console.warn('Local database unavailable', error));
watchProfile(databaseReady);
watchAttendance(databaseReady);
watchWorkouts(databaseReady);
watchTweaks(databaseReady);
watchPrograms(databaseReady);
watchExercises(databaseReady.then(ensureSeeded));

window.history.scrollRestoration = 'manual'; // AppShell restores positions itself

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
