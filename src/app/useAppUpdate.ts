import { useEffect, useState } from 'react';

/**
 * Tracks a new app version that is installed but waiting (`registerType: 'prompt'`).
 * The plugin's injected `registerSW.js` already registers the worker, so this only
 * observes that registration instead of registering a second time.
 */
export function useAppUpdate() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const listeners = new AbortController();
    const { signal } = listeners;

    const watch = (worker: ServiceWorker | null) => {
      worker?.addEventListener(
        'statechange',
        () => {
          if (worker.state === 'installed') setWaiting(worker);
        },
        { signal },
      );
    };

    // `ready` resolves once a version is active, so anything newer is an update.
    void navigator.serviceWorker.ready.then((registration) => {
      if (signal.aborted) return;
      setWaiting(registration.waiting);
      watch(registration.installing);
      registration.addEventListener('updatefound', () => watch(registration.installing), { signal });
    });

    return () => listeners.abort();
  }, []);

  const applyUpdate = () => {
    // Already activated from another tab: a reload is all that is left.
    if (!waiting || waiting.state !== 'installed') {
      window.location.reload();
      return;
    }
    waiting.addEventListener('statechange', () => {
      if (waiting.state === 'activated') window.location.reload();
    });
    waiting.postMessage({ type: 'SKIP_WAITING' });
  };

  return { updateReady: waiting !== null, applyUpdate, dismissUpdate: () => setWaiting(null) };
}
