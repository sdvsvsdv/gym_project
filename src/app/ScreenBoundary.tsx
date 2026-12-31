import { LoaderCircle } from 'lucide-react';
import { Component, Suspense, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

interface LoadErrorBoundaryProps {
  pathname: string;
  children: ReactNode;
}

/**
 * Only happens before the service worker has stored the app: the connection dropped, or a new
 * version replaced the file on the server. Without this the whole app would go blank.
 */
class LoadErrorBoundary extends Component<LoadErrorBoundaryProps, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  /** Moving to another screen gets a fresh try. */
  override componentDidUpdate(previous: LoadErrorBoundaryProps) {
    if (this.state.failed && previous.pathname !== this.props.pathname) this.setState({ failed: false });
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-lg font-semibold">الشاشة دي ماحمّلتش</p>
        <p className="mt-1 leading-relaxed text-ink-muted">اتأكد من النت وجرّب تاني. بياناتك زي ما هي.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-5 min-h-12 rounded-xl bg-accent px-6 font-semibold text-on-accent active:opacity-80"
        >
          جرّب تاني
        </button>
      </div>
    );
  }
}

/**
 * Wraps screens loaded on demand. The router navigates in a transition, so the current screen
 * stays up until the next one is ready. The spinner is for the first screen after opening the app.
 */
export function ScreenBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <LoadErrorBoundary pathname={pathname}>
      <Suspense
        fallback={
          <div role="status" className="grid place-items-center py-24 text-ink-muted">
            <LoaderCircle aria-hidden className="size-8 animate-spin motion-reduce:animate-none" />
            <span className="sr-only">الشاشة بتفتح</span>
          </div>
        }
      >
        {children}
      </Suspense>
    </LoadErrorBoundary>
  );
}
