import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useMobileAuth } from '../state/MobileAuthContext';
import { RC_COLORS, RC_RADII } from '../theme/tokens';
import {
  Card,
  LabeledField,
  NoticeBanner,
  PrimaryButton,
} from './UiPrimitives';

export const AccountManagementCard: React.FC = () => {
  const { account, authBusy, updateAccountDetails, changePassword } =
    useMobileAuth();

  const [fullName, setFullName] = useState(account?.fullName ?? '');
  const [email, setEmail] = useState(account?.email ?? '');
  const [emailConfirmPassword, setEmailConfirmPassword] = useState('');
  const [profileNotice, setProfileNotice] = useState<{
    tone: 'safe' | 'alert';
    text: string;
  } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordNotice, setPasswordNotice] = useState<{
    tone: 'safe' | 'alert';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (account) {
      setFullName(account.fullName);
      setEmail(account.email);
    }
  }, [account]);

  if (!account) return null;

  const emailChanged =
    email.trim().toLowerCase() !== account.email.trim().toLowerCase();
  const hasPassword = account.hasPassword !== false;

  const handleSaveAccount = async () => {
    setProfileNotice(null);
    if (fullName.trim().length < 2) {
      setProfileNotice({
        tone: 'alert',
        text: 'Full name must be at least 2 characters.',
      });
      return;
    }
    if (emailChanged && hasPassword && !emailConfirmPassword) {
      setProfileNotice({
        tone: 'alert',
        text: 'Enter your current password to confirm an email change.',
      });
      return;
    }

    try {
      const msg = await updateAccountDetails({
        fullName: fullName.trim(),
        email: email.trim(),
        currentPassword: emailChanged ? emailConfirmPassword : undefined,
      });
      setEmailConfirmPassword('');
      setProfileNotice({ tone: 'safe', text: msg });
    } catch (err: unknown) {
      setProfileNotice({
        tone: 'alert',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to update account settings.',
      });
    }
  };

  const handleChangePassword = async () => {
    setPasswordNotice(null);
    if (hasPassword && !currentPassword) {
      setPasswordNotice({
        tone: 'alert',
        text: 'Enter your current password.',
      });
      return;
    }
    if (newPassword.length < 8) {
      setPasswordNotice({
        tone: 'alert',
        text: 'New password must be at least 8 characters.',
      });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordNotice({
        tone: 'alert',
        text: 'New passwords do not match.',
      });
      return;
    }

    try {
      const msg = await changePassword({
        currentPassword: hasPassword ? currentPassword : '',
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordNotice({ tone: 'safe', text: msg });
    } catch (err: unknown) {
      setPasswordNotice({
        tone: 'alert',
        text:
          err instanceof Error ? err.message : 'Unable to update password.',
      });
    }
  };

  return (
    <>
      <Card>
        <Text style={styles.sectionTitle}>Profile & Email Settings</Text>
        <Text style={styles.sectionSub}>
          Changes sync immediately with your RenalCare web account.
        </Text>

        {profileNotice && (
          <NoticeBanner
            tone={profileNotice.tone}
            message={profileNotice.text}
          />
        )}

        <LabeledField
          label="Full Name"
          value={fullName}
          onChangeText={setFullName}
          placeholder="Your full name"
        />

        <LabeledField
          label="Sign-In Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="you@example.com"
        />

        {emailChanged && hasPassword && (
          <LabeledField
            label="Current Password (required for email change)"
            value={emailConfirmPassword}
            onChangeText={setEmailConfirmPassword}
            secureTextEntry
            placeholder="Verify current password"
          />
        )}

        <PrimaryButton
          label="Save Profile Details"
          loading={authBusy}
          onPress={() => {
            void handleSaveAccount();
          }}
        />
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>
          {hasPassword ? 'Change Password' : 'Set Local Password'}
        </Text>
        <Text style={styles.sectionSub}>
          Minimum 8 characters. Security alerts are emailed upon update.
        </Text>

        {passwordNotice && (
          <NoticeBanner
            tone={passwordNotice.tone}
            message={passwordNotice.text}
          />
        )}

        {hasPassword && (
          <LabeledField
            label="Current Password"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry
            placeholder="Enter current password"
          />
        )}

        <LabeledField
          label="New Password (8+ chars)"
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
          placeholder="Minimum 8 characters"
        />

        <LabeledField
          label="Confirm New Password"
          value={confirmNewPassword}
          onChangeText={setConfirmNewPassword}
          secureTextEntry
          placeholder="Re-enter new password"
        />

        <View style={styles.buttonSpacer}>
          <PrimaryButton
            label={hasPassword ? 'Update Password' : 'Set Password'}
            loading={authBusy}
            onPress={() => {
              void handleChangePassword();
            }}
          />
        </View>
      </Card>
    </>
  );
};

const styles = StyleSheet.create({
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: RC_COLORS.ink,
  },
  sectionSub: {
    fontSize: 13,
    color: RC_COLORS.bodyMuted,
    marginTop: 3,
    marginBottom: 6,
  },
  buttonSpacer: {
    marginTop: 2,
    borderRadius: RC_RADII.md,
  },
});
