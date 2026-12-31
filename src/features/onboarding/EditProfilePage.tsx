import { Navigate, useNavigate } from 'react-router-dom';
import { SETTINGS_PATH } from '../../app/navigation.ts';
import { useProfile } from '../../db/profileStore.ts';
import { OnboardingWizard } from './OnboardingWizard.tsx';

/** The same wizard, filled with the saved answers. */
export function EditProfilePage() {
  const { status, profile } = useProfile();
  const navigate = useNavigate();
  const backToSettings = () => navigate(SETTINGS_PATH, { replace: true });

  if (status === 'loading') return null;
  if (status === 'unavailable') return <Navigate to={SETTINGS_PATH} replace />;
  return <OnboardingWizard profile={profile} onSaved={backToSettings} onCancel={backToSettings} />;
}
