import { Navigate } from 'react-router-dom';
import { SETTINGS_PATH } from '../../app/navigation.ts';
import { useGoBack } from '../../app/useGoBack.ts';
import { useProfile } from '../../db/profileStore.ts';
import { OnboardingWizard } from './OnboardingWizard.tsx';

/** The same wizard, filled with the saved answers. */
export function EditProfilePage() {
  const { status, profile } = useProfile();
  const goBack = useGoBack(SETTINGS_PATH);

  if (status === 'loading') return null;
  if (status === 'unavailable') return <Navigate to={SETTINGS_PATH} replace />;
  return <OnboardingWizard profile={profile} onSaved={goBack} onCancel={goBack} />;
}
