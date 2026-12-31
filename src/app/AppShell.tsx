import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { CoachFab } from '../features/coach/CoachFab.tsx';
import { AppHeader } from './AppHeader.tsx';
import { BottomNav } from './BottomNav.tsx';
import { screenTitle } from './navigation.ts';
import { UpdateToast } from './UpdateToast.tsx';

/** Phone-width column shared by every screen: header, content, bottom nav, coach. */
export function AppShell() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-canvas sm:border-x sm:border-line">
      <AppHeader title={screenTitle(pathname)} />
      <UpdateToast />
      {/* Bottom padding clears the nav (4rem) and the coach button (3.5rem + gaps). */}
      <main className="flex-1 px-4 pt-4 pb-[calc(var(--nav-height)+env(safe-area-inset-bottom)+6rem)]">
        <Outlet />
      </main>
      <CoachFab />
      <BottomNav />
    </div>
  );
}
