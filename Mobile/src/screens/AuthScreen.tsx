import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { AccountManagementCard } from '../components/AccountManagementCard';
import { CareProfileModal } from '../components/CareProfileModal';
import { ServerConnectionCard } from '../components/ServerConnectionCard';
import {
  Card,
  LabeledField,
  NoticeBanner,
  PrimaryButton,
  SecondaryButton,
} from '../components/UiPrimitives';
import { useMobileAuth } from '../state/MobileAuthContext';
import { RC_COLORS, RC_RADII } from '../theme/tokens';
import { HdCareProfileInput } from '../types/renal';

type AuthMode = 'login' | 'register' | 'forgot';

const SCHEDULES: HdCareProfileInput['schedule'][] = [
  'Mon / Wed / Fri',
  'Tue / Thu / Sat',
  'Nocturnal HD · 3x/wk',
  'Home HD · 4-5x/wk',
];

export const AuthScreen: React.FC = () => {
  const {
    account,
    profiles,
    activeProfile,
    activeQuickContacts,
    authBusy,
    signIn,
    register,
    requestPasswordReset,
    confirmPasswordReset,
    selectProfile,
    signOut,
  } = useMobileAuth();

  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [includeHdProfile, setIncludeHdProfile] = useState(true);
  const [schedule, setSchedule] =
    useState<HdCareProfileInput['schedule']>('Mon / Wed / Fri');
  const [dryWeightText, setDryWeightText] = useState('72.0');
  const [clinicPhone, setClinicPhone] = useState('');

  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [resetCode, setResetCode] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [profileModalMode, setProfileModalMode] = useState<'create' | 'edit' | null>(
    null,
  );

  if (account) {
    return (
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
      >
        <ServerConnectionCard />

        <Card>
          <Text style={styles.kicker}>SIGNED-IN ACCOUNT</Text>
          <Text style={styles.title}>{account.fullName}</Text>
          <Text style={styles.subtitle}>{account.email}</Text>

          {statusMsg && <NoticeBanner tone="safe" message={statusMsg} />}

          <SecondaryButton
            label="Sign Out"
            onPress={() => {
              void signOut();
            }}
          />
        </Card>

        <Card>
          <View style={styles.profileHeaderRow}>
            <Text style={styles.sectionTitle}>
              Care Profiles ({profiles.length})
            </Text>
            <TouchableOpacity
              style={styles.smallAddBtn}
              onPress={() => setProfileModalMode('create')}
            >
              <Text style={styles.smallAddBtnText}>+ New Profile</Text>
            </TouchableOpacity>
          </View>

          {profiles.length === 0 ? (
            <Text style={styles.bodyMuted}>
              No care profiles saved on this account yet. Tap + New Profile to set up HD, PD, or CKD targets.
            </Text>
          ) : (
            profiles.map((profile) => {
              const selected = activeProfile?.id === profile.id;
              return (
                <TouchableOpacity
                  key={profile.id}
                  style={[
                    styles.profileRow,
                    selected && styles.profileRowSelected,
                  ]}
                  onPress={() => selectProfile(profile.id)}
                >
                  <View style={styles.profileTextCol}>
                    <Text style={styles.profileName}>{profile.displayName}</Text>
                    <Text style={styles.profileMeta}>{profile.modalityLabel}</Text>
                  </View>
                  <Text
                    style={[
                      styles.profileAction,
                      selected && styles.profileActionSelected,
                    ]}
                  >
                    {selected ? 'Active' : 'Select'}
                  </Text>
                </TouchableOpacity>
              );
            })
          )}

          {activeProfile && (
            <SecondaryButton
              label={`Edit "${activeProfile.displayName}"`}
              onPress={() => setProfileModalMode('edit')}
            />
          )}
        </Card>

        <AccountManagementCard />

        <CareProfileModal
          visible={profileModalMode !== null}
          mode={profileModalMode ?? 'create'}
          initialProfile={activeProfile}
          initialContacts={activeQuickContacts}
          onClose={() => setProfileModalMode(null)}
          onSaved={(msg) => setStatusMsg(msg)}
        />
      </ScrollView>
    );
  }

  const handleLogin = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await signIn(email.trim(), password);
      setPassword('');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in.');
    }
  };

  const handleRegister = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    const parsedDryWeight = Number(dryWeightText) || 72.0;

    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        createHdProfile: includeHdProfile,
        hdProfile: includeHdProfile
          ? {
              schedule,
              accessType: 'AV Fistula',
              dryWeightKg: parsedDryWeight,
              defaultCadence: 'dialysis_day',
              potassiumMg: 2200,
              phosphorusMg: 900,
              sodiumMg: 2000,
              proteinG: 80,
              fluidMl: 1100,
              nephrologistPhone: clinicPhone.trim() || undefined,
            }
          : undefined,
      });
      setPassword('');
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to create account.',
      );
    }
  };

  const handleRequestCode = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await requestPasswordReset(email.trim());
      setResetStep('confirm');
      setStatusMsg(res.message);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to send reset code.',
      );
    }
  };

  const handleConfirmReset = async () => {
    setErrorMsg(null);
    setStatusMsg(null);

    if (!/^\d{6}$/.test(resetCode.trim())) {
      setErrorMsg('Enter the 6-digit verification code from your email.');
      return;
    }
    if (newResetPassword.length < 8) {
      setErrorMsg('New password must be at least 8 characters.');
      return;
    }
    if (newResetPassword !== confirmResetPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    try {
      const res = await confirmPasswordReset({
        email: email.trim(),
        code: resetCode.trim(),
        newPassword: newResetPassword,
      });
      setMode('login');
      setResetStep('request');
      setResetCode('');
      setNewResetPassword('');
      setConfirmResetPassword('');
      setStatusMsg(res.message);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to reset password.',
      );
    }
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <ServerConnectionCard />

      <Card>
        <Text style={styles.kicker}>RENALCARE MOBILE</Text>
        <Text style={styles.title}>
          {mode === 'login'
            ? 'Sign In to Your Care Plan'
            : mode === 'register'
              ? 'Create Account & HD Profile'
              : 'Reset Your Password'}
        </Text>

        {mode !== 'forgot' && (
          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tabButton, mode === 'login' && styles.tabActive]}
              onPress={() => {
                setMode('login');
                setErrorMsg(null);
              }}
            >
              <Text
                style={[
                  styles.tabText,
                  mode === 'login' && styles.tabTextActive,
                ]}
              >
                Sign In
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.tabButton,
                mode === 'register' && styles.tabActive,
              ]}
              onPress={() => {
                setMode('register');
                setErrorMsg(null);
              }}
            >
              <Text
                style={[
                  styles.tabText,
                  mode === 'register' && styles.tabTextActive,
                ]}
              >
                Create Account
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {statusMsg && <NoticeBanner tone="safe" message={statusMsg} />}
        {errorMsg && <NoticeBanner tone="alert" message={errorMsg} />}

        {mode === 'register' && (
          <LabeledField
            label="Full Name"
            value={fullName}
            onChangeText={setFullName}
            placeholder="Jordan Alvarez"
          />
        )}

        <LabeledField
          label="Email Address"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="jordan@example.com"
        />

        {mode !== 'forgot' && (
          <LabeledField
            label={mode === 'register' ? 'Password (8+ chars)' : 'Password'}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Enter password"
          />
        )}

        {mode === 'register' && (
          <View style={styles.hdBox}>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>
                Create HD Care Profile now
              </Text>
              <Switch
                value={includeHdProfile}
                onValueChange={setIncludeHdProfile}
                trackColor={{
                  false: RC_COLORS.hairline,
                  true: RC_COLORS.primary,
                }}
              />
            </View>

            {includeHdProfile && (
              <View style={styles.hdFields}>
                <Text style={styles.groupLabel}>Hemodialysis Schedule</Text>
                <View style={styles.chipWrap}>
                  {SCHEDULES.map((item) => {
                    const active = schedule === item;
                    return (
                      <TouchableOpacity
                        key={item}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => setSchedule(item)}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.chipTextActive,
                          ]}
                        >
                          {item}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <LabeledField
                  label="Dry Weight (kg)"
                  value={dryWeightText}
                  onChangeText={setDryWeightText}
                  keyboardType="decimal-pad"
                  placeholder="72.0"
                />

                <LabeledField
                  label="Nephrologist Office Phone"
                  value={clinicPhone}
                  onChangeText={setClinicPhone}
                  keyboardType="phone-pad"
                  placeholder="(555) 234-8910"
                />
              </View>
            )}
          </View>
        )}

        {mode === 'login' && (
          <>
            <PrimaryButton
              label="Sign In"
              loading={authBusy}
              onPress={() => {
                void handleLogin();
              }}
            />
            <TouchableOpacity
              style={styles.linkButton}
              onPress={() => {
                setMode('forgot');
                setResetStep('request');
                setErrorMsg(null);
                setStatusMsg(null);
              }}
            >
              <Text style={styles.linkText}>Forgot password?</Text>
            </TouchableOpacity>
          </>
        )}

        {mode === 'register' && (
          <PrimaryButton
            label={
              includeHdProfile
                ? 'Create Account & HD Profile'
                : 'Create Account'
            }
            loading={authBusy}
            onPress={() => {
              void handleRegister();
            }}
          />
        )}

        {mode === 'forgot' && resetStep === 'request' && (
          <View style={styles.forgotActions}>
            <PrimaryButton
              label="Send Verification Code"
              loading={authBusy}
              onPress={() => {
                void handleRequestCode();
              }}
            />
            <SecondaryButton
              label="I already have a code"
              onPress={() => setResetStep('confirm')}
            />
            <TouchableOpacity
              style={styles.linkButton}
              onPress={() => {
                setMode('login');
                setErrorMsg(null);
              }}
            >
              <Text style={styles.linkText}>Back to Sign In</Text>
            </TouchableOpacity>
          </View>
        )}

        {mode === 'forgot' && resetStep === 'confirm' && (
          <View style={styles.forgotActions}>
            <LabeledField
              label="6-Digit Verification Code"
              value={resetCode}
              onChangeText={(txt) =>
                setResetCode(txt.replace(/\D/g, '').slice(0, 6))
              }
              keyboardType="number-pad"
              maxLength={6}
              placeholder="000000"
            />
            <LabeledField
              label="New Password (8+ chars)"
              value={newResetPassword}
              onChangeText={setNewResetPassword}
              secureTextEntry
              placeholder="Minimum 8 characters"
            />
            <LabeledField
              label="Confirm New Password"
              value={confirmResetPassword}
              onChangeText={setConfirmResetPassword}
              secureTextEntry
              placeholder="Re-enter new password"
            />
            <PrimaryButton
              label="Reset Password"
              loading={authBusy}
              onPress={() => {
                void handleConfirmReset();
              }}
            />
            <TouchableOpacity
              style={styles.linkButton}
              onPress={() => {
                setMode('login');
                setResetStep('request');
                setErrorMsg(null);
              }}
            >
              <Text style={styles.linkText}>Back to Sign In</Text>
            </TouchableOpacity>
          </View>
        )}
      </Card>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: RC_COLORS.canvasWarm,
  },
  container: {
    padding: 16,
    gap: 14,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: RC_COLORS.primary,
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: RC_COLORS.ink,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: RC_COLORS.bodyMuted,
    marginBottom: 6,
  },
  profileHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: RC_COLORS.ink,
  },
  smallAddBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RC_RADII.sm,
    backgroundColor: RC_COLORS.primaryTint,
    borderWidth: 1,
    borderColor: RC_COLORS.primary,
  },
  smallAddBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: RC_COLORS.primary,
  },
  bodyMuted: {
    fontSize: 14,
    color: RC_COLORS.bodyMuted,
    lineHeight: 20,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: RC_COLORS.surfaceSubtle,
    borderRadius: RC_RADII.md,
    padding: 4,
    marginTop: 8,
    marginBottom: 8,
    gap: 6,
  },
  tabButton: {
    flex: 1,
    minHeight: 42,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: RC_RADII.sm,
  },
  tabActive: {
    backgroundColor: RC_COLORS.canvas,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: RC_COLORS.bodyMuted,
  },
  tabTextActive: {
    color: RC_COLORS.primary,
  },
  groupLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: RC_COLORS.ink,
    marginTop: 8,
    marginBottom: 6,
  },
  hdBox: {
    marginTop: 14,
    padding: 14,
    borderRadius: RC_RADII.md,
    backgroundColor: RC_COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: RC_COLORS.dividerSoft,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: RC_COLORS.ink,
    flex: 1,
  },
  hdFields: {
    marginTop: 8,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: RC_RADII.sm,
    borderWidth: 1,
    borderColor: RC_COLORS.borderStrong,
    backgroundColor: RC_COLORS.canvas,
  },
  chipActive: {
    borderColor: RC_COLORS.primary,
    backgroundColor: RC_COLORS.primaryTint,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: RC_COLORS.bodyMuted,
  },
  chipTextActive: {
    color: RC_COLORS.primary,
  },
  linkButton: {
    marginTop: 10,
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  linkText: {
    color: RC_COLORS.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  forgotActions: {
    marginTop: 4,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: RC_RADII.md,
    borderWidth: 1,
    borderColor: RC_COLORS.hairline,
    marginBottom: 8,
  },
  profileRowSelected: {
    borderColor: RC_COLORS.primary,
    backgroundColor: RC_COLORS.primaryTint,
  },
  profileTextCol: {
    flex: 1,
    paddingRight: 10,
  },
  profileName: {
    fontSize: 15,
    fontWeight: '700',
    color: RC_COLORS.ink,
  },
  profileMeta: {
    fontSize: 13,
    color: RC_COLORS.bodyMuted,
    marginTop: 2,
  },
  profileAction: {
    fontSize: 13,
    fontWeight: '700',
    color: RC_COLORS.bodyMuted,
  },
  profileActionSelected: {
    color: RC_COLORS.primary,
  },
});
