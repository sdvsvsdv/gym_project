import { lazy, Suspense, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { CoachFab } from '../features/coach/CoachFab.tsx';
import { useDockVisible, WorkoutDock } from '../features/workout/components/WorkoutDock.tsx';
import { AppHeader } from './AppHeader.tsx';
import { BottomNav } from './BottomNav.tsx';
import { ACTIVE_WORKOUT_PATH, screenTitle } from './navigation.ts';
import { ScreenBoundary } from './ScreenBoundary.tsx';
import { UpdateToast } from './UpdateToast.tsx';

// Draws nothing: without it the app only loses its optional notifications.
const SupplementNotifier = lazy(() =>
  import('../features/nutrition/SupplementNotifier.tsx').then(
    ({ SupplementNotifier: Notifier }) => ({ default: Notifier }),
    () => ({ default: () => null }),
  ),
);

/** Scroll offset of each visited history entry. Lives outside React to survive full-screen forms. */
const scrollPositions = new Map<string, number>();

/** New screens open at the top. Going back returns to where the user was. */
function useScrollPosition() {
  const { key, pathname } = useLocation();
  const navigation = useNavigationType();
  const shownPath = useRef<string>(undefined);

  useLayoutEffect(() => {
    // Filters change only the query string, and must not move the page.
    if (shownPath.current !== pathname) {
      window.scrollTo(0, navigation === 'POP' ? (scrollPositions.get(key) ?? 0) : 0);
      shownPath.current = pathname;
    }
    const remember = () => scrollPositions.set(key, window.scrollY);
    remember();
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, [key, pathname, navigation]);
}

/** Phone-width column shared by every screen: header, content, bottom nav, coach. */
export function AppShell() {
  const { pathname } = useLocation();
  useScrollPosition();
  const dockVisible = useDockVisible();

  return (
    <div
      style={dockVisible ? ({ '--dock-height': '4rem' } as CSSProperties) : undefined}
      className="mx-auto flex min-h-dvh max-w-md flex-col bg-canvas sm:border-x sm:border-line"
    >
      <AppHeader title={screenTitle(pathname)} />
      <UpdateToast />
      {/* Bottom padding clears the nav (4rem) and the coach button (3.5rem + gaps). */}
      <main className="flex-1 px-4 pt-4 pb-[calc(var(--nav-height)+var(--dock-height)+env(safe-area-inset-bottom)+6rem)]">
        <ScreenBoundary>
          <Outlet />
        </ScreenBoundary>
      </main>
      {pathname !== ACTIVE_WORKOUT_PATH && <CoachFab />}
      <WorkoutDock />
      <BottomNav />
      <Suspense fallback={null}>
        <SupplementNotifier />
      </Suspense>
    </div>
  );
}
