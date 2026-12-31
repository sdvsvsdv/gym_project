import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App.tsx';
import { watchProfile } from './db/profileStore.ts';
import { ensureSeeded } from './db/seed.ts';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element in index.html');

// Not awaited: the UI must appear even when the browser blocks storage.
const databaseReady = ensureSeeded();
databaseReady.catch((error: unknown) => console.warn('Local database unavailable', error));
watchProfile(databaseReady);

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
