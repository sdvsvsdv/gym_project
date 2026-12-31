import { Settings } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { SETTINGS_PATH } from './navigation.ts';
import { useOnlineStatus } from './useOnlineStatus.ts';

export function AppHeader({ title }: { title: string }) {
  const online = useOnlineStatus();

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-canvas pt-[env(safe-area-inset-top)]">
      <div className="flex h-(--header-height) items-center gap-3 ps-4 pe-2">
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
