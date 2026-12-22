import React, { useState } from 'react';
import {
  ArrowLeft,
  KeyRound,
  LogOut,
  MailCheck,
  Plus,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import {
  HdCareProfileInput,
  PatientProfile,
  UserAccount,
} from '../../domain/types';

interface AccountAuthPanelProps {
  currentAccount: UserAccount | null;
  isAuthenticated: boolean;
  authBusy: boolean;
  onRegister: (payload: {
    fullName: string;
    email: string;
    password: string;
    createHdProfile: boolean;
    hdProfile?: HdCareProfileInput;
  }) => Promise<{ createdProfile: PatientProfile | null }>;
  onLogin: (payload: { email: string; password: string }) => Promise<void>;
  onGoogleAuth: (options?: {
    createHdProfile?: boolean;
    hdProfile?: HdCareProfileInput;
  }) => Promise<{ createdProfile: PatientProfile | null; isNewAccount: boolean }>;
  onLogout: () => void;
  onRequestPasswordReset: (email: string) => Promise<{
    ok: boolean;
    emailDeliveryConfigured: boolean;
    message: string;
  }>;
  onConfirmPasswordReset: (payload: {
    email: string;
    code: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; message: string }>;
  onResetPasswordWithGoogle: (newPassword: string) => Promise<{
    ok: boolean;
    email: string;
    message: string;
  }>;
  onCreateHdProfile: (input: HdCareProfileInput) => Promise<PatientProfile>;
  onGoToDashboard: () => void;
}

interface GoogleSignInButtonProps {
  label: string;
  busy: boolean;
  onClick: () => void;
}

const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  label,
  busy,
  onClick,
}) => (
  <button
    type="button"
    disabled={busy}
    onClick={onClick}
    className="gsi-material-button inline-flex min-h-[44px] shrink-0 items-center justify-center gap-3 whitespace-nowrap rounded-[12px] border border-[#747775] bg-white px-4 py-2 text-[14px] font-medium text-[#1f1f1f] transition-colors hover:bg-[#f8f9fa] active:bg-[#eeeeee] disabled:opacity-60 dark:border-[#8e918f] dark:bg-[#131314] dark:text-[#e3e3e3] dark:hover:bg-[#1f1f20] dark:active:bg-[#2a2b2d]"
  >
    <span className="gsi-material-button-icon inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center">
      <svg
        version="1.1"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 48 48"
        className="block h-[18px] w-[18px]"
        aria-hidden="true"
      >
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
        <path fill="none" d="M0 0h48v48H0z" />
      </svg>
    </span>
    <span className="gsi-material-button-contents">{label}</span>
  </button>
);

const DEFAULT_HD_FORM: HdCareProfileInput = {
  displayName: '',
  schedule: 'Mon / Wed / Fri',
  accessType: 'AV Fistula',
  dryWeightKg: 72.0,
  defaultCadence: 'dialysis_day',
  potassiumMg: 2200,
  phosphorusMg: 900,
  sodiumMg: 2000,
  proteinG: 80,
  fluidMl: 1100,
  nephrologistName: '',
  nephrologistClinic: '',
  nephrologistPhone: '',
  emergencyContactName: '',
  emergencyPhone: '',
  clinicianNote: '',
};

interface HdProfileFieldsProps {
  value: HdCareProfileInput;
  onChange: (next: HdCareProfileInput) => void;
  idPrefix: string;
}

const HdProfileFields: React.FC<HdProfileFieldsProps> = ({
  value,
  onChange,
  idPrefix,
}) => {
  const updateField = <K extends keyof HdCareProfileInput>(
    key: K,
    fieldValue: HdCareProfileInput[K],
  ) => {
    onChange({ ...value, [key]: fieldValue });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`${idPrefix}-profile-name`}
            className="block text-[14px] font-semibold text-[var(--rc-ink)]"
          >
            HD Profile Label (optional)
          </label>
          <input
            id={`${idPrefix}-profile-name`}
            type="text"
            value={value.displayName ?? ''}
            onChange={(e) => updateField('displayName', e.target.value)}
            placeholder="Defaults to your account name"
            maxLength={80}
            className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)] focus:border-[var(--rc-primary)] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-schedule`}
            className="block text-[14px] font-semibold text-[var(--rc-ink)]"
          >
            Hemodialysis Schedule
          </label>
          <select
            id={`${idPrefix}-schedule`}
            value={value.schedule}
            onChange={(e) =>
              updateField('schedule', e.target.value as HdCareProfileInput['schedule'])
            }
            className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
          >
            <option value="Mon / Wed / Fri">Mon / Wed / Fri</option>
            <option value="Tue / Thu / Sat">Tue / Thu / Sat</option>
            <option value="Nocturnal HD · 3x/wk">Nocturnal HD · 3x/wk</option>
            <option value="Home HD · 4-5x/wk">Home HD · 4-5x/wk</option>
          </select>
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-access`}
            className="block text-[14px] font-semibold text-[var(--rc-ink)]"
          >
            Vascular Access Type
          </label>
          <select
            id={`${idPrefix}-access`}
            value={value.accessType}
            onChange={(e) =>
              updateField('accessType', e.target.value as HdCareProfileInput['accessType'])
            }
            className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
          >
            <option value="AV Fistula">AV Fistula</option>
            <option value="AV Graft">AV Graft</option>
            <option value="Tunneled Catheter">Tunneled Catheter</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor={`${idPrefix}-dry-weight`}
              className="block text-[14px] font-semibold text-[var(--rc-ink)]"
            >
              Dry Weight (kg)
            </label>
            <input
              id={`${idPrefix}-dry-weight`}
              type="number"
              step="0.1"
              min={25}
              max={250}
              value={value.dryWeightKg}
              onChange={(e) => updateField('dryWeightKg', Number(e.target.value))}
              className="tabular-nums-strict mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor={`${idPrefix}-cadence`}
              className="block text-[14px] font-semibold text-[var(--rc-ink)]"
            >
              Default Day
            </label>
            <select
              id={`${idPrefix}-cadence`}
              value={value.defaultCadence}
              onChange={(e) =>
                updateField(
                  'defaultCadence',
                  e.target.value as HdCareProfileInput['defaultCadence'],
                )
              }
              className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-2.5 text-[14px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
            >
              <option value="dialysis_day">Dialysis Day</option>
              <option value="non_dialysis_day">Non-Dialysis</option>
            </select>
          </div>
        </div>
      </div>

      <div className="border-t border-[var(--rc-divider-soft)] pt-4">
        <p className="text-[13px] font-semibold text-[var(--rc-body-muted)]">
          Dialysis-Day Daily Allowances (non-dialysis limits derive automatically)
        </p>
        <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div>
            <label
              htmlFor={`${idPrefix}-k`}
              className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
            >
              Potassium (mg)
            </label>
            <input
              id={`${idPrefix}-k`}
              type="number"
              min={800}
              max={5000}
              value={value.potassiumMg}
              onChange={(e) => updateField('potassiumMg', Number(e.target.value))}
              className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor={`${idPrefix}-p`}
              className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
            >
              Phosphorus (mg)
            </label>
            <input
              id={`${idPrefix}-p`}
              type="number"
              min={400}
              max={2500}
              value={value.phosphorusMg}
              onChange={(e) => updateField('phosphorusMg', Number(e.target.value))}
              className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor={`${idPrefix}-na`}
              className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
            >
              Sodium (mg)
            </label>
            <input
              id={`${idPrefix}-na`}
              type="number"
              min={800}
              max={4500}
              value={value.sodiumMg}
              onChange={(e) => updateField('sodiumMg', Number(e.target.value))}
              className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor={`${idPrefix}-pro`}
              className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
            >
              Protein (g)
            </label>
            <input
              id={`${idPrefix}-pro`}
              type="number"
              min={30}
              max={180}
              value={value.proteinG}
              onChange={(e) => updateField('proteinG', Number(e.target.value))}
              className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor={`${idPrefix}-fluid`}
              className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
            >
              Fluid (mL)
            </label>
            <input
              id={`${idPrefix}-fluid`}
              type="number"
              min={400}
              max={3500}
              value={value.fluidMl}
              onChange={(e) => updateField('fluidMl', Number(e.target.value))}
              className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 border-t border-[var(--rc-divider-soft)] pt-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`${idPrefix}-nephrologist`}
            className="block text-[13px] font-semibold text-[var(--rc-ink)]"
          >
            Nephrologist / Clinic (optional)
          </label>
          <input
            id={`${idPrefix}-nephrologist`}
            type="text"
            value={value.nephrologistName ?? ''}
            onChange={(e) => updateField('nephrologistName', e.target.value)}
            placeholder="Dr. Patel · Harbor Dialysis"
            maxLength={80}
            className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)] focus:border-[var(--rc-primary)] focus:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor={`${idPrefix}-clinic-phone`}
            className="block text-[13px] font-semibold text-[var(--rc-ink)]"
          >
            Clinic Office Phone (optional)
          </label>
          <input
            id={`${idPrefix}-clinic-phone`}
            type="tel"
            value={value.nephrologistPhone ?? ''}
            onChange={(e) => updateField('nephrologistPhone', e.target.value)}
            placeholder="(555) 234-8910"
            maxLength={30}
            className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)] focus:border-[var(--rc-primary)] focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
};

export const AccountAuthPanel: React.FC<AccountAuthPanelProps> = ({
  currentAccount,
  isAuthenticated,
  authBusy,
  onRegister,
  onLogin,
  onGoogleAuth,
  onLogout,
  onRequestPasswordReset,
  onConfirmPasswordReset,
  onResetPasswordWithGoogle,
  onGoToDashboard,
}) => {
  const { t, openOnboardingModal, authEmailNotice } = useCareContext();
  const [authTab, setAuthTab] = useState<'register' | 'login'>('register');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [showForgotView, setShowForgotView] = useState(false);
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');
  const [emailDeliveryNotice, setEmailDeliveryNotice] = useState<string | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      await onRegister({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        createHdProfile: false,
      });

      setPassword('');
      setStatusMsg('Account created. Complete your 3-step care setup to personalize your targets.');
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to create your account.',
      );
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      await onLogin({ email: email.trim(), password });
      setPassword('');
      setStatusMsg('Signed in. Your saved care profiles are loaded.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in.');
    }
  };

  const handleGoogleClick = async () => {
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const result = await onGoogleAuth({ createHdProfile: false });
      if (result.createdProfile) {
        setStatusMsg(
          `Signed in with Google and activated ${result.createdProfile.displayName} (${result.createdProfile.modalityLabel}).`,
        );
      } else {
        setStatusMsg('Signed in with your Google Account.');
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Google Sign-In could not be completed.';
      if (message.includes('popup-closed-by-user')) {
        setErrorMsg('Google Sign-In window was closed before completing.');
      } else if (message.includes('popup-blocked')) {
        setErrorMsg('Please allow popups for this site to sign in with Google.');
      } else {
        setErrorMsg(message);
      }
    }
  };

  const openForgotFlow = () => {
    setShowForgotView(true);
    setResetStep('request');
    setResetEmail(email.trim());
    setResetCode('');
    setNewResetPassword('');
    setConfirmResetPassword('');
    setEmailDeliveryNotice(null);
    setErrorMsg(null);
    setStatusMsg(null);
  };

  const closeForgotFlow = () => {
    setShowForgotView(false);
    setAuthTab('login');
    setEmailDeliveryNotice(null);
    setErrorMsg(null);
  };

  const handleRequestResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setEmailDeliveryNotice(null);

    const normalizedEmail = resetEmail.trim();
    if (!normalizedEmail) {
      setErrorMsg('Please enter the email address associated with your account.');
      return;
    }

    try {
      const result = await onRequestPasswordReset(normalizedEmail);
      setResetEmail(normalizedEmail);
      setResetStep('confirm');
      setStatusMsg(result.message);
      if (!result.emailDeliveryConfigured) {
        setEmailDeliveryNotice(
          'Outbound verification email delivery (RESEND_API_KEY) is not configured on this server yet. If your account uses Google Sign-In, you can verify your email via Google below.',
        );
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to start password reset right now.',
      );
    }
  };

  const handleResendResetCode = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setEmailDeliveryNotice(null);

    const normalizedEmail = resetEmail.trim();
    if (!normalizedEmail) {
      setErrorMsg('Enter your account email address first.');
      setResetStep('request');
      return;
    }

    try {
      const result = await onRequestPasswordReset(normalizedEmail);
      setResetCode('');
      setStatusMsg(result.message);
      if (!result.emailDeliveryConfigured) {
        setEmailDeliveryNotice(
          'Outbound verification email delivery (RESEND_API_KEY) is not configured on this server yet. If your account uses Google Sign-In, you can verify your email via Google below.',
        );
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not resend verification code.',
      );
    }
  };

  const handleConfirmResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const normalizedEmail = resetEmail.trim();
    const cleanedCode = resetCode.trim();
    if (!normalizedEmail) {
      setErrorMsg('Please provide your account email address.');
      return;
    }
    if (!/^\d{6}$/.test(cleanedCode)) {
      setErrorMsg('Please enter the 6-digit verification code sent to your email.');
      return;
    }
    if (newResetPassword.length < 8) {
      setErrorMsg('New password must be at least 8 characters.');
      return;
    }
    if (newResetPassword !== confirmResetPassword) {
      setErrorMsg('New password and confirmation do not match.');
      return;
    }

    try {
      const result = await onConfirmPasswordReset({
        email: normalizedEmail,
        code: cleanedCode,
        newPassword: newResetPassword,
      });
      setEmail(normalizedEmail);
      setPassword('');
      setResetCode('');
      setNewResetPassword('');
      setConfirmResetPassword('');
      setEmailDeliveryNotice(null);
      setShowForgotView(false);
      setAuthTab('login');
      setStatusMsg(result.message);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to reset your password. Please check your verification code.',
      );
    }
  };

  const handleGooglePasswordReset = async () => {
    setErrorMsg(null);
    setStatusMsg(null);

    if (newResetPassword.length < 8) {
      setErrorMsg('Enter a new password of at least 8 characters before verifying with Google.');
      return;
    }
    if (newResetPassword !== confirmResetPassword) {
      setErrorMsg('New password and confirmation do not match.');
      return;
    }

    try {
      const result = await onResetPasswordWithGoogle(newResetPassword);
      setEmail(result.email);
      setPassword('');
      setResetCode('');
      setNewResetPassword('');
      setConfirmResetPassword('');
      setEmailDeliveryNotice(null);
      setShowForgotView(false);
      setAuthTab('login');
      setStatusMsg(result.message);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Google verification could not be completed.';
      if (message.includes('popup-closed-by-user')) {
        setErrorMsg('Google Sign-In window was closed before completing.');
      } else if (message.includes('popup-blocked')) {
        setErrorMsg('Please allow popups for this site to verify with Google.');
      } else {
        setErrorMsg(message);
      }
    }
  };

  if (isAuthenticated && currentAccount) {
    return (
      <section className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-6 shadow-[var(--rc-shadow-card)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--rc-status-safe)]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.auth.signedInBadge}</span>
            </div>
            <h2 className="text-[20px] font-semibold tracking-[-0.01em] text-[var(--rc-ink)]">
              {currentAccount.fullName}
            </h2>
            <p className="text-[14px] text-[var(--rc-body-muted)]">
              {currentAccount.email}
              <span aria-hidden="true"> · </span>
              {currentAccount.authProvider?.includes('google')
                ? 'Google Account'
                : 'Email Account'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                openOnboardingModal();
              }}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)]"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.auth.createHdProfileBtn}</span>
            </button>
            <button
              type="button"
              onClick={onGoToDashboard}
              className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)]"
            >
              {t.auth.openDashboardBtn}
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusMsg(null);
                setErrorMsg(null);
                onLogout();
              }}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[12px] border border-[var(--rc-hairline)] px-3.5 py-2 text-[14px] font-semibold text-[var(--rc-body-muted)] transition-colors hover:bg-[var(--rc-surface-subtle)] hover:text-[var(--rc-ink)]"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.auth.signOutBtn}</span>
            </button>
          </div>
        </div>

        {authEmailNotice && (
          <p className="mt-4 flex items-center gap-2 rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] px-4 py-2.5 text-[13px] font-medium text-[var(--rc-body)]">
            <MailCheck className="h-4 w-4 shrink-0 text-[var(--rc-primary)]" aria-hidden="true" />
            <span>{authEmailNotice}</span>
          </p>
        )}

        {statusMsg && (
          <p
            role="status"
            className="mt-4 rounded-[12px] border border-[var(--rc-status-safe)] bg-[var(--rc-status-safe-bg)] px-4 py-3 text-[14px] font-medium text-[var(--rc-status-safe)]"
          >
            {statusMsg}
          </p>
        )}

        {errorMsg && (
          <p
            role="alert"
            className="mt-4 rounded-[12px] border border-[var(--rc-status-alert)] bg-[var(--rc-status-alert-bg)] px-4 py-3 text-[14px] font-medium text-[var(--rc-status-alert)]"
          >
            {errorMsg}
          </p>
        )}
      </section>
    );
  }

  if (showForgotView) {
    return (
      <section className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-6 shadow-[var(--rc-shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--rc-divider-soft)] pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--rc-primary)]">
              <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.auth.recoveryBadge}</span>
            </div>
            <h2 className="text-[20px] font-semibold tracking-[-0.01em] text-[var(--rc-ink)]">
              {t.auth.recoveryHeading}
            </h2>
            <p className="text-[14px] text-[var(--rc-body-muted)]">
              {resetStep === 'request'
                ? t.auth.recoverySubtitleRequest
                : t.auth.recoverySubtitleConfirm}
            </p>
          </div>

          <button
            type="button"
            onClick={closeForgotFlow}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)]"
          >
            <ArrowLeft className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
            <span>{t.auth.backToSignIn}</span>
          </button>
        </div>

        {statusMsg && (
          <p
            role="status"
            className="mt-4 rounded-[12px] border border-[var(--rc-status-safe)] bg-[var(--rc-status-safe-bg)] px-4 py-3 text-[14px] font-medium text-[var(--rc-status-safe)]"
          >
            {statusMsg}
          </p>
        )}

        {errorMsg && (
          <p
            role="alert"
            className="mt-4 rounded-[12px] border border-[var(--rc-status-alert)] bg-[var(--rc-status-alert-bg)] px-4 py-3 text-[14px] font-medium text-[var(--rc-status-alert)]"
          >
            {errorMsg}
          </p>
        )}

        {emailDeliveryNotice && (
          <p className="mt-4 rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-surface-subtle)] px-4 py-3 text-[14px] text-[var(--rc-body-muted)]">
            {emailDeliveryNotice}
          </p>
        )}

        {resetStep === 'request' ? (
          <form onSubmit={handleRequestResetSubmit} className="mt-5 space-y-4">
            <div className="max-w-md">
              <label
                htmlFor="forgot-email"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                {t.auth.emailLabel}
              </label>
              <input
                id="forgot-email"
                type="email"
                required
                maxLength={160}
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="jordan@example.com"
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)] focus:border-[var(--rc-primary)] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={authBusy}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2.5 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] disabled:opacity-60"
              >
                <MailCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {authBusy ? t.auth.sendingCode : t.auth.sendCodeBtn}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setStatusMsg(null);
                  setResetStep('confirm');
                }}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] border border-[var(--rc-hairline)] px-4 py-2.5 text-[14px] font-semibold text-[var(--rc-body-muted)] transition-colors hover:bg-[var(--rc-surface-subtle)] hover:text-[var(--rc-ink)]"
              >
                {t.auth.haveCodeBtn}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-5 space-y-5">
            <form onSubmit={handleConfirmResetSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="confirm-reset-email"
                    className="block text-[14px] font-semibold text-[var(--rc-ink)]"
                  >
                    {t.auth.emailLabel}
                  </label>
                  <input
                    id="confirm-reset-email"
                    type="email"
                    required
                    maxLength={160}
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="jordan@example.com"
                    className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)] focus:border-[var(--rc-primary)] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="confirm-reset-code"
                    className="block text-[14px] font-semibold text-[var(--rc-ink)]"
                  >
                    {t.auth.codeLabel}
                  </label>
                  <input
                    id="confirm-reset-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={6}
                    value={resetCode}
                    onChange={(e) =>
                      setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="000000"
                    className="tabular-nums-strict mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] tracking-[0.18em] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)] focus:border-[var(--rc-primary)] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="confirm-new-password"
                    className="block text-[14px] font-semibold text-[var(--rc-ink)]"
                  >
                    {t.auth.newPasswordLabel}
                  </label>
                  <input
                    id="confirm-new-password"
                    type="password"
                    required
                    minLength={8}
                    maxLength={128}
                    value={newResetPassword}
                    onChange={(e) => setNewResetPassword(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)] focus:border-[var(--rc-primary)] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="confirm-new-password-repeat"
                    className="block text-[14px] font-semibold text-[var(--rc-ink)]"
                  >
                    {t.auth.confirmPasswordLabel}
                  </label>
                  <input
                    id="confirm-new-password-repeat"
                    type="password"
                    required
                    minLength={8}
                    maxLength={128}
                    value={confirmResetPassword}
                    onChange={(e) => setConfirmResetPassword(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)] focus:border-[var(--rc-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleResendResetCode}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)] disabled:opacity-60"
                >
                  {t.auth.resendCodeBtn}
                </button>

                <button
                  type="submit"
                  disabled={authBusy}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2.5 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] disabled:opacity-60"
                >
                  {authBusy ? t.auth.resettingPassword : t.auth.resetPasswordBtn}
                </button>
              </div>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--rc-divider-soft)] bg-[var(--rc-surface-subtle)] px-4 py-3.5">
              <div className="space-y-0.5">
                <p className="text-[14px] font-semibold text-[var(--rc-ink)]">
                  {t.auth.googleRecoveryTitle}
                </p>
                <p className="text-[13px] text-[var(--rc-body-muted)]">
                  {t.auth.googleRecoveryDesc}
                </p>
              </div>
              <GoogleSignInButton
                label={authBusy ? t.auth.googleConnecting : t.auth.googleVerifyBtn}
                busy={authBusy}
                onClick={handleGooglePasswordReset}
              />
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-6 shadow-[var(--rc-shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--rc-divider-soft)] pb-4">
        <div>
          <h2 className="text-[20px] font-semibold tracking-[-0.01em] text-[var(--rc-ink)]">
            {authTab === 'register'
              ? t.auth.registerHeading
              : t.auth.loginHeading}
          </h2>
          <p className="mt-1 text-[14px] text-[var(--rc-body-muted)]">
            {authTab === 'register'
              ? t.auth.registerSubtitle
              : t.auth.loginSubtitle}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Account mode"
          className="inline-flex rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={authTab === 'register'}
            onClick={() => {
              setAuthTab('register');
              setErrorMsg(null);
            }}
            className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-[10px] px-4 text-[14px] font-semibold transition-colors ${
              authTab === 'register'
                ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
            }`}
          >
            {t.auth.tabCreateAccount}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authTab === 'login'}
            onClick={() => {
              setAuthTab('login');
              setErrorMsg(null);
            }}
            className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-[10px] px-4 text-[14px] font-semibold transition-colors ${
              authTab === 'login'
                ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
            }`}
          >
            {t.auth.tabSignIn}
          </button>
        </div>
      </div>

      {statusMsg && (
        <p
          role="status"
          className="mt-4 rounded-[12px] border border-[var(--rc-status-safe)] bg-[var(--rc-status-safe-bg)] px-4 py-3 text-[14px] font-medium text-[var(--rc-status-safe)]"
        >
          {statusMsg}
        </p>
      )}

      {errorMsg && (
        <p
          role="alert"
          className="mt-4 rounded-[12px] border border-[var(--rc-status-alert)] bg-[var(--rc-status-alert-bg)] px-4 py-3 text-[14px] font-medium text-[var(--rc-status-alert)]"
        >
          {errorMsg}
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--rc-divider-soft)] bg-[var(--rc-surface-subtle)] px-4 py-3.5">
        <div className="space-y-0.5">
          <p className="text-[14px] font-semibold text-[var(--rc-ink)]">
            {authTab === 'register'
              ? t.auth.googleContinueTitle
              : t.auth.googleSignInTitle}
          </p>
          <p className="text-[13px] text-[var(--rc-body-muted)]">
            {authTab === 'register'
              ? t.auth.googleContinueDesc
              : t.auth.googleSignInDesc}
          </p>
        </div>
        <GoogleSignInButton
          label={authBusy ? t.auth.googleConnecting : t.auth.googleBtnLabel}
          busy={authBusy}
          onClick={handleGoogleClick}
        />
      </div>

      <div className="my-5 flex items-center gap-3 text-[13px] text-[var(--rc-text-subtle)]">
        <span className="h-px flex-1 bg-[var(--rc-divider-soft)]" aria-hidden="true" />
        <span>{t.auth.orDivider}</span>
        <span className="h-px flex-1 bg-[var(--rc-divider-soft)]" aria-hidden="true" />
      </div>

      {authTab === 'register' ? (
        <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="reg-fullname"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                {t.auth.fullNameLabel}
              </label>
              <input
                id="reg-fullname"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jordan Alvarez"
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)] focus:border-[var(--rc-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                {t.auth.emailLabel}
              </label>
              <input
                id="reg-email"
                type="email"
                required
                maxLength={160}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jordan@example.com"
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)] focus:border-[var(--rc-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                {t.auth.passwordRegLabel}
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)] focus:border-[var(--rc-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-[14px] border border-[var(--rc-divider-soft)] bg-[var(--rc-surface-subtle)] px-4 py-3.5 text-[13px] text-[var(--rc-body-muted)]">
            After creating your account, our guided <strong className="font-semibold text-[var(--rc-ink)]">3-step care setup</strong> walks you through weight &amp; dialysis regimen, optional bilan PDF/photo AI auto-fill, and daily nutrient &amp; WhatsApp/Telegram alerts.
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[13px] text-[var(--rc-text-subtle)]">
              Your credentials and health workspace remain private and accessible strictly under your account.
            </span>
            <button
              type="submit"
              disabled={authBusy}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2.5 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)] disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {authBusy ? t.auth.creatingAccount : t.auth.createAccountCta}
              </span>
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="login-email"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                {t.auth.emailLabel}
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jordan@example.com"
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)] focus:border-[var(--rc-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                {t.auth.passwordLoginLabel}
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)] focus:border-[var(--rc-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={openForgotFlow}
              className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap text-[14px] font-semibold text-[var(--rc-primary)] hover:underline"
            >
              {t.auth.forgotPasswordLink}
            </button>

            <button
              type="submit"
              disabled={authBusy}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2.5 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] disabled:opacity-60"
            >
              {authBusy ? t.auth.signingIn : t.auth.signInBtn}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
