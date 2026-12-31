import { Link, useLocation } from 'react-router-dom';
import { activeTabPath, TABS } from './navigation.ts';

export function BottomNav() {
  const activePath = activeTabPath(useLocation().pathname);

  return (
    <nav
      aria-label="التنقل الرئيسي"
      className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] sm:border-x"
    >
      <ul className="flex h-(--nav-height)">
        {TABS.map(({ path, label, icon: Icon }) => (
          <li key={path} className="flex-1">
            <Link
              to={path}
              aria-current={path === activePath ? 'page' : undefined}
              className="group flex h-full flex-col items-center justify-center gap-0.5 text-xs font-medium text-ink-muted aria-[current=page]:font-semibold aria-[current=page]:text-accent"
            >
              <span className="rounded-full px-4 py-1 group-active:bg-surface-raised group-aria-[current=page]:bg-accent/15">
                <Icon aria-hidden className="size-5.5" />
              </span>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
