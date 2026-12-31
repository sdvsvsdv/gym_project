import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PlaceholderPage } from './PlaceholderPage.tsx';

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<PlaceholderPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
