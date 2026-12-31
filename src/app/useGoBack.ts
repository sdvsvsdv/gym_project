import { useNavigate } from 'react-router-dom';

/** Returns to the previous screen, or to `fallback` when the app was opened on this one. */
export function useGoBack(fallback: string): () => void {
  const navigate = useNavigate();
  return () => {
    const position = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (position > 0) void navigate(-1);
    else void navigate(fallback, { replace: true });
  };
}
