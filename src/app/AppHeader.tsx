import { ChevronRight, Settings } from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { parentPath, SETTINGS_PATH } from './navigation.ts';
import { useOnlineStatus } from './useOnlineStatus.ts';

export function AppHeader({ title }: { title: string }) {
  const online = useOnlineStatus();
  const navigate = useNavigate();
  const parent = parentPath(useLocation().pathname);

  // Going back keeps the list where the user left it. A link opened directly has nothing behind it.
  const goBack = () => {
    const position = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (position > 0) void navigate(-1);
    else if (parent) void navigate(parent, { replace: true });
  };

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-canvas pt-[env(safe-area-inset-top)]">
      <div className="flex h-(--header-height) items-center gap-3 ps-4 pe-2">
        {parent && (
          <button
            type="button"
            aria-label="رجوع"
            onClick={goBack}
            className="-ms-3 -me-2 grid size-11 shrink-0 place-items-center rounded-full active:bg-surface-raised"
          >
            <ChevronRight aria-hidden className="size-6" />
          </button>
        )}
        <h1 className="text-xl font-bold">{title}</h1>
        <span role="status" className="flex items-center gap-1.5 text-xs text-ink-muted">
          <span
            aria-hidden
            className={`size-2 rounded-full ${online ? 'bg-accent' : 'border border-ink-muted'}`}
          />
          <span className={online ? 'sr-only' : undefined}>{online ? 'متصل بالنت' : 'من غير نت'}</span>
        </span>
        <NavLink
          to={SETTINGS_PATH}
          aria-label="الإعدادات"
          className={({ isActive }) =>
            `ms-auto grid size-11 place-items-center rounded-full active:bg-surface-raised ${
              isActive ? 'text-accent' : 'text-ink-muted'
            }`
          }
        >
          <Settings aria-hidden className="size-6" />
        </NavLink>
      </div>
    </header>
  );
}
