import { useCareContext } from '../../../../app/providers/CareContextProvider';

export function useAuthProfile() {
  const {
    profiles,
    activeProfile,
    selectProfile,
    navigateTo,
    currentAccount,
    isAuthenticated,
    authBusy,
    registerAccount,
    loginAccount,
    loginWithGoogle,
    logoutAccount,
    requestPasswordReset,
    confirmPasswordReset,
    resetPasswordWithGoogle,
    createHdCareProfile,
    updateCareProfile,
    updateAccountDetails,
    changeAccountPassword,
    deleteCareProfile,
    openOnboardingModal,
    quickContactsByProfileId,
    emailNotificationSettings,
    emailPrefsBusy,
    authEmailNotice,
    updateLoginAlertPreference,
  } = useCareContext();

  const accountProfiles = profiles.filter((p) => Boolean(p.accountId));

  const handleSelectProfile = (profileId: string) => {
    selectProfile(profileId);
    navigateTo('dashboard');
  };

  return {
    profiles,
    accountProfiles,
    activeProfile,
    handleSelectProfile,
    navigateTo,
    currentAccount,
    isAuthenticated,
    authBusy,
    registerAccount,
    loginAccount,
    loginWithGoogle,
    logoutAccount,
    requestPasswordReset,
    confirmPasswordReset,
    resetPasswordWithGoogle,
    createHdCareProfile,
    updateCareProfile,
    updateAccountDetails,
    changeAccountPassword,
    deleteCareProfile,
    openOnboardingModal,
    quickContactsByProfileId,
    emailNotificationSettings,
    emailPrefsBusy,
    authEmailNotice,
    updateLoginAlertPreference,
  };
}

