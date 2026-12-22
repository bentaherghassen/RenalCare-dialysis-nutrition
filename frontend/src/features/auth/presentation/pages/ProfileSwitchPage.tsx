import React, { useState } from 'react';
import { Bell, MailCheck, ShieldCheck, Sparkles } from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { DisclaimerBanner } from '../../../../shared/components/DisclaimerBanner';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';
import { AccountEmailType, EmailNotificationLogItem, PatientProfile } from '../../domain/types';
import { AccountAuthPanel } from '../components/AccountAuthPanel';
import { EditCareProfileModal } from '../components/EditCareProfileModal';
import { ProfileSelectorCard } from '../components/ProfileSelectorCard';
import { UserManagementSection } from '../components/UserManagementSection';
import { useAuthProfile } from '../hooks/useAuthProfile';

function getEmailTypeLabel(emailType: AccountEmailType): string {
  if (emailType === 'welcome') return 'Welcome Email';
  if (emailType === 'login_alert') return 'Login Security Info';
  if (emailType === 'security_change') return 'Account Security Change';
  return 'Password Reset';
}

function getEmailOutcomeStatus(
  outcome: EmailNotificationLogItem['status'],
): { semantic: 'safe' | 'caution' | 'alert'; label: string } {
  if (outcome === 'sent') return { semantic: 'safe', label: 'Sent' };
  if (outcome === 'failed') return { semantic: 'alert', label: 'Failed' };
  return { semantic: 'caution', label: 'Skipped' };
}

export const ProfileSwitchPage: React.FC = () => {
  const { t } = useCareContext();
  const {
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
    updateLoginAlertPreference,
  } = useAuthProfile();

  const [emailToggleFeedback, setEmailToggleFeedback] = useState<string | null>(null);
  const [emailToggleError, setEmailToggleError] = useState<string | null>(null);
  const [editingProfile, setEditingProfile] = useState<PatientProfile | null>(null);

  const loginAlertsEnabled =
    emailNotificationSettings?.loginAlertsEnabled ??
    currentAccount?.loginAlertsEnabled ??
    true;
  const emailDeliveryConfigured = Boolean(
    emailNotificationSettings?.emailDeliveryConfigured,
  );
  const recentEmails = emailNotificationSettings?.recentEmails ?? [];

  const handleToggleLoginAlerts = async () => {
    setEmailToggleFeedback(null);
    setEmailToggleError(null);
    try {
      const updated = await updateLoginAlertPreference(!loginAlertsEnabled);
      setEmailToggleFeedback(
        updated.loginAlertsEnabled
          ? 'Login security alert emails enabled for future sign-ins.'
          : 'Login security alert emails paused.',
      );
    } catch (err: unknown) {
      setEmailToggleError(
        err instanceof Error
          ? err.message
          : 'Unable to update email notification preference.',
      );
    }
  };

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] text-[var(--rc-ink)] sm:text-[32px] [text-wrap:balance]">
          {t.auth.pageTitle}
        </h1>
        <p className="max-w-[70ch] text-[17px] leading-[1.5] text-[var(--rc-body-muted)]">
          {t.auth.pageSubtitle}
        </p>
      </header>

      <AccountAuthPanel
        currentAccount={currentAccount}
        isAuthenticated={isAuthenticated}
        authBusy={authBusy}
        onRegister={registerAccount}
        onLogin={loginAccount}
        onGoogleAuth={loginWithGoogle}
        onLogout={logoutAccount}
        onRequestPasswordReset={requestPasswordReset}
        onConfirmPasswordReset={confirmPasswordReset}
        onResetPasswordWithGoogle={resetPasswordWithGoogle}
        onCreateHdProfile={createHdCareProfile}
        onGoToDashboard={() => navigateTo('dashboard')}
      />

      {isAuthenticated && currentAccount && (
        <UserManagementSection
          currentAccount={currentAccount}
          authBusy={authBusy}
          onUpdateAccount={updateAccountDetails}
          onChangePassword={changeAccountPassword}
        />
      )}

      {isAuthenticated && currentAccount && (
        <section
          aria-label="Account security and transactional email notifications"
          className="space-y-4 rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-6 shadow-[var(--rc-shadow-card)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--rc-divider-soft)] pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--rc-primary)]">
                <MailCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Transactional Email Delivery (Resend)</span>
              </div>
              <h2 className="text-[18px] font-semibold text-[var(--rc-ink)]">
                Account Security &amp; Welcome Emails
              </h2>
              <p className="text-[14px] text-[var(--rc-body-muted)]">
                Automatic welcome onboarding emails on registration and security info emails on sign-in (timestamp, device, and masked IP—never raw passwords).
              </p>
            </div>

            <StatusIndicator
              status={emailDeliveryConfigured ? 'safe' : 'caution'}
              label={
                emailDeliveryConfigured
                  ? 'Resend Delivery Active'
                  : 'Configure RESEND_API_KEY in .env'
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] p-4">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--rc-ink)]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--rc-status-safe)]" aria-hidden="true" />
                <span>Welcome Email on Registration</span>
              </div>
              <p className="mt-1.5 text-[13px] text-[var(--rc-body-muted)]">
                Automatically sent once when a new RenalCare account is created via Email or Google Sign-In to confirm workspace setup for {currentAccount.email}.
              </p>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] p-4">
              <div>
                <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--rc-ink)]">
                  <Bell className="h-4 w-4 shrink-0 text-[var(--rc-primary)]" aria-hidden="true" />
                  <span>Login Security Info Emails</span>
                </div>
                <p className="mt-1.5 text-[13px] text-[var(--rc-body-muted)]">
                  Sends a sign-in notification with authentication method, UTC time, parsed browser/device, and masked IP address.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[13px] font-semibold text-[var(--rc-ink)]">
                  Status: {loginAlertsEnabled ? 'Enabled' : 'Paused'}
                </span>
                <button
                  type="button"
                  disabled={emailPrefsBusy}
                  onClick={() => {
                    void handleToggleLoginAlerts();
                  }}
                  aria-pressed={loginAlertsEnabled}
                  className={`inline-flex min-h-[40px] shrink-0 items-center justify-center whitespace-nowrap rounded-[10px] px-4 py-1.5 text-[13px] font-semibold transition-colors disabled:opacity-60 ${
                    loginAlertsEnabled
                      ? 'bg-[var(--rc-primary)] text-[var(--rc-on-primary)] hover:bg-[var(--rc-primary-hover)]'
                      : 'border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-elevated)]'
                  }`}
                >
                  {emailPrefsBusy
                    ? 'Updating...'
                    : loginAlertsEnabled
                      ? 'Pause Login Emails'
                      : 'Enable Login Emails'}
                </button>
              </div>
            </div>
          </div>

          {emailToggleFeedback && (
            <p
              role="status"
              className="text-[13px] font-semibold text-[var(--rc-status-safe)]"
            >
              {emailToggleFeedback}
            </p>
          )}
          {emailToggleError && (
            <p
              role="alert"
              className="text-[13px] font-semibold text-[var(--rc-status-alert)]"
            >
              {emailToggleError}
            </p>
          )}

          <div className="space-y-2.5 pt-1">
            <h3 className="text-[14px] font-semibold text-[var(--rc-ink)]">
              Recent Account Email Activity
            </h3>
            {recentEmails.length === 0 ? (
              <p className="rounded-[10px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] px-4 py-3 text-[13px] text-[var(--rc-body-muted)]">
                No transactional email events recorded for this account yet.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--rc-divider-soft)] rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] px-4">
                {recentEmails.slice(0, 6).map((item) => {
                  const badge = getEmailOutcomeStatus(item.status);
                  return (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-start justify-between gap-3 py-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[13px] font-semibold text-[var(--rc-primary)]">
                            {getEmailTypeLabel(item.emailType)}
                          </span>
                          <span className="text-[13px] font-semibold text-[var(--rc-ink)]">
                            {item.subject}
                          </span>
                        </div>
                        <p className="text-[12px] text-[var(--rc-body-muted)]">
                          To {item.recipientEmail} — {item.detail}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <StatusIndicator status={badge.semantic} label={badge.label} />
                        <span className="tabular-nums-strict text-[11px] text-[var(--rc-text-subtle)]">
                          {new Date(item.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      )}

      {isAuthenticated && accountProfiles.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-[18px] font-semibold tracking-[-0.01em] text-[var(--rc-ink)]">
            {t.auth.accountProfilesHeading}
          </h2>
          <div className="grid grid-cols-1 gap-5">
            {accountProfiles.map((profile) => (
              <ProfileSelectorCard
                key={profile.id}
                profile={profile}
                isActive={profile.id === activeProfile.id}
                onSelect={handleSelectProfile}
                onEdit={(selected) => setEditingProfile(selected)}
                onDelete={deleteCareProfile}
                busy={authBusy}
              />
            ))}
          </div>
        </section>
      )}

      {isAuthenticated && accountProfiles.length === 0 && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-6 shadow-[var(--rc-shadow-card)]">
          <div className="space-y-1">
            <h2 className="text-[18px] font-semibold text-[var(--rc-ink)]">
              No care profile configured yet
            </h2>
            <p className="text-[14px] text-[var(--rc-body-muted)]">
              Complete the guided 3-step setup to add your weight, blood type, dialysis regimen, and baseline bloodwork (or upload a bilan PDF/photo for AI auto-fill).
            </p>
          </div>
          <button
            type="button"
            onClick={openOnboardingModal}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2.5 text-[14px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)]"
          >
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Start 3-Step Care Setup</span>
          </button>
        </section>
      )}

      {editingProfile && (
        <EditCareProfileModal
          profile={editingProfile}
          quickContacts={quickContactsByProfileId[editingProfile.id]}
          busy={authBusy}
          onClose={() => setEditingProfile(null)}
          onSave={updateCareProfile}
        />
      )}

      <DisclaimerBanner />
    </div>
  );
};


