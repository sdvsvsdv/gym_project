import { lazy, useEffect, useState, type ReactNode } from 'react';
import { ScreenBoundary } from '../../app/ScreenBoundary.tsx';
import { useProfile } from '../../db/profileStore.ts';

// Needed once per device, so it stays out of the main bundle.
const OnboardingWizard = lazy(async () => ({ default: (await import('./OnboardingWizard.tsx')).OnboardingWizard }));

/**
 * Shows the wizard instead of the app until a profile exists. Blocked storage goes straight
 * to the app: a profile could not be saved there, so asking would loop forever.
 */
export function FirstRunGate({ children }: { children: ReactNode }) {
  const { status, profile } = useProfile();
  const canEnter = status === 'unavailable' || profile !== undefined;
  // Once in, stay in. Restoring an old backup without a profile must not throw the user out.
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (canEnter) setEntered(true);
  }, [canEnter]);

  if (entered || canEnter) return children;
  if (status === 'ready') {
    return (
      <ScreenBoundary>
        <OnboardingWizard />
      </ScreenBoundary>
    );
  }
  return null; // Reading the profile takes a few milliseconds; a spinner would only flash.
}
