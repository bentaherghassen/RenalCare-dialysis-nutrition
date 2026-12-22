import React, { useEffect, useState } from 'react';
import { KeyRound, Lock, Mail, UserCog } from 'lucide-react';
import {
  ChangePasswordResponse,
  UpdateAccountResponse,
  UserAccount,
} from '../../domain/types';

interface UserManagementSectionProps {
  currentAccount: UserAccount;
  authBusy: boolean;
  onUpdateAccount: (payload: {
    fullName?: string;
    email?: string;
    currentPassword?: string;
  }) => Promise<UpdateAccountResponse>;
  onChangePassword: (payload: {
    currentPassword?: string;
    newPassword: string;
  }) => Promise<ChangePasswordResponse>;
}

export const UserManagementSection: React.FC<UserManagementSectionProps> = ({
  currentAccount,
  authBusy,
  onUpdateAccount,
  onChangePassword,
}) => {
  const [fullName, setFullName] = useState(currentAccount.fullName);
  const [email, setEmail] = useState(currentAccount.email);
  const [emailConfirmPassword, setEmailConfirmPassword] = useState('');
  const [accountStatus, setAccountStatus] = useState<string | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    setFullName(currentAccount.fullName);
    setEmail(currentAccount.email);
  }, [currentAccount.fullName, currentAccount.email]);

  const hasLocalPassword = currentAccount.hasPassword !== false;
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedCurrentEmail = currentAccount.email.trim().toLowerCase();
  const isEmailChanged = Boolean(normalizedEmail && normalizedEmail !== normalizedCurrentEmail);

  const handleAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountStatus(null);
    setAccountError(null);

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      setAccountError('Full name must be at least 2 characters.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setAccountError('Please enter a valid email address.');
      return;
    }

    if (isEmailChanged && !hasLocalPassword) {
      setAccountError(
        'Set a local password in the Security panel first before changing your sign-in email.',
      );
      return;
    }

    if (isEmailChanged && !emailConfirmPassword) {
      setAccountError('Enter your current password to confirm an email address change.');
      return;
    }

    try {
      const result = await onUpdateAccount({
        fullName: trimmedName,
        email: normalizedEmail,
        currentPassword: isEmailChanged ? emailConfirmPassword : undefined,
      });
      setEmailConfirmPassword('');
      setAccountStatus(result.message);
    } catch (err: unknown) {
      setAccountError(
        err instanceof Error
          ? err.message
          : 'Unable to update your account details right now.',
      );
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordStatus(null);
    setPasswordError(null);

    if (hasLocalPassword && !currentPassword) {
      setPasswordError('Enter your current password first.');
      return;
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      setPasswordError('New password must be between 8 and 128 characters.');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    if (hasLocalPassword && currentPassword === newPassword) {
      setPasswordError('Choose a new password that differs from your current password.');
      return;
    }

    try {
      const result = await onChangePassword({
        currentPassword: hasLocalPassword ? currentPassword : undefined,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordStatus(result.message);
    } catch (err: unknown) {
      setPasswordError(
        err instanceof Error ? err.message : 'Unable to update your password right now.',
      );
    }
  };

  return (
    <section
      aria-label="User account and security management"
      className="space-y-4 rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-6 shadow-[var(--rc-shadow-card)]"
    >
      <div className="space-y-1 border-b border-[var(--rc-divider-soft)] pb-4">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--rc-primary)]">
          <UserCog className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>User Management</span>
        </div>
        <h2 className="text-[18px] font-semibold text-[var(--rc-ink)]">
          Account Profile, Email &amp; Password
        </h2>
        <p className="text-[14px] text-[var(--rc-body-muted)]">
          Update your display name, change your sign-in email address, or rotate your password. Email changes re-verify your credentials and issue a fresh session token automatically.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <form
          onSubmit={handleAccountSubmit}
          className="flex flex-col justify-between space-y-4 rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] p-5"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-[var(--rc-ink)]">
              <Mail className="h-4 w-4 shrink-0 text-[var(--rc-primary)]" aria-hidden="true" />
              <span>Edit Profile &amp; Sign-In Email</span>
            </div>

            <div>
              <label
                htmlFor="um-full-name"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                Full Name
              </label>
              <input
                id="um-full-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="um-email"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                Sign-In Email Address
              </label>
              <input
                id="um-email"
                type="email"
                required
                maxLength={160}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
              />
            </div>

            {isEmailChanged && hasLocalPassword && (
              <div>
                <label
                  htmlFor="um-email-current-password"
                  className="block text-[14px] font-semibold text-[var(--rc-ink)]"
                >
                  Current Password (required to change email)
                </label>
                <input
                  id="um-email-current-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={emailConfirmPassword}
                  onChange={(e) => setEmailConfirmPassword(e.target.value)}
                  placeholder="Enter your current password"
                  className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
                />
              </div>
            )}

            {isEmailChanged && !hasLocalPassword && (
              <p className="rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2.5 text-[13px] text-[var(--rc-body-muted)]">
                Your account currently uses Google Sign-In only. Set a local password in the adjacent panel first so your email change can be password-verified.
              </p>
            )}

            {accountStatus && (
              <p
                role="status"
                className="rounded-[10px] border border-[var(--rc-status-safe)] bg-[var(--rc-status-safe-bg)] px-3.5 py-2.5 text-[13px] font-semibold text-[var(--rc-status-safe)]"
              >
                {accountStatus}
              </p>
            )}
            {accountError && (
              <p
                role="alert"
                className="rounded-[10px] border border-[var(--rc-status-alert)] bg-[var(--rc-status-alert-bg)] px-3.5 py-2.5 text-[13px] font-semibold text-[var(--rc-status-alert)]"
              >
                {accountError}
              </p>
            )}
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={authBusy}
              className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2.5 text-[14px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] disabled:opacity-60"
            >
              {authBusy ? 'Saving...' : 'Save Account Details'}
            </button>
          </div>
        </form>

        <form
          onSubmit={handlePasswordSubmit}
          className="flex flex-col justify-between space-y-4 rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] p-5"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-[var(--rc-ink)]">
              <KeyRound className="h-4 w-4 shrink-0 text-[var(--rc-primary)]" aria-hidden="true" />
              <span>{hasLocalPassword ? 'Change Password' : 'Set Local Password'}</span>
            </div>

            {!hasLocalPassword && (
              <p className="text-[13px] text-[var(--rc-body-muted)]">
                Adding a password lets you sign in with your email and password in addition to Google Sign-In.
              </p>
            )}

            {hasLocalPassword && (
              <div>
                <label
                  htmlFor="um-current-password"
                  className="block text-[14px] font-semibold text-[var(--rc-ink)]"
                >
                  Current Password
                </label>
                <input
                  id="um-current-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="um-new-password"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                New Password (min 8 characters)
              </label>
              <input
                id="um-new-password"
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="um-confirm-new-password"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                Confirm New Password
              </label>
              <input
                id="um-confirm-new-password"
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
              />
            </div>

            {passwordStatus && (
              <p
                role="status"
                className="rounded-[10px] border border-[var(--rc-status-safe)] bg-[var(--rc-status-safe-bg)] px-3.5 py-2.5 text-[13px] font-semibold text-[var(--rc-status-safe)]"
              >
                {passwordStatus}
              </p>
            )}
            {passwordError && (
              <p
                role="alert"
                className="rounded-[10px] border border-[var(--rc-status-alert)] bg-[var(--rc-status-alert-bg)] px-3.5 py-2.5 text-[13px] font-semibold text-[var(--rc-status-alert)]"
              >
                {passwordError}
              </p>
            )}
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={authBusy}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-5 py-2.5 text-[14px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-elevated)] disabled:opacity-60"
            >
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {authBusy
                  ? 'Updating...'
                  : hasLocalPassword
                    ? 'Update Password'
                    : 'Set Password'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};
