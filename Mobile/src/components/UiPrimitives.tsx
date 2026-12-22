import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from 'react-native';
import { RC_COLORS, RC_RADII } from '../theme/tokens';
import { NutrientTarget } from '../types/renal';

export const Card: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <View style={styles.card}>{children}</View>
);

export const NoticeBanner: React.FC<{
  tone: 'info' | 'safe' | 'alert';
  message: string;
}> = ({ tone, message }) => (
  <View
    style={[
      styles.banner,
      tone === 'safe'
        ? styles.bannerSafe
        : tone === 'alert'
          ? styles.bannerAlert
          : styles.bannerInfo,
    ]}
  >
    <Text
      style={[
        styles.bannerText,
        tone === 'safe'
          ? styles.bannerTextSafe
          : tone === 'alert'
            ? styles.bannerTextAlert
            : styles.bannerTextInfo,
      ]}
    >
      {message}
    </Text>
  </View>
);

export const PrimaryButton: React.FC<{
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}> = ({ label, onPress, disabled, loading }) => (
  <TouchableOpacity
    style={[styles.primaryButton, (disabled || loading) && styles.buttonDisabled]}
    disabled={disabled || loading}
    onPress={onPress}
  >
    {loading ? (
      <ActivityIndicator color={RC_COLORS.onPrimary} />
    ) : (
      <Text style={styles.primaryButtonText}>{label}</Text>
    )}
  </TouchableOpacity>
);

export const SecondaryButton: React.FC<{
  label: string;
  onPress: () => void;
  disabled?: boolean;
}> = ({ label, onPress, disabled }) => (
  <TouchableOpacity
    style={[styles.secondaryButton, disabled && styles.buttonDisabled]}
    disabled={disabled}
    onPress={onPress}
  >
    <Text style={styles.secondaryButtonText}>{label}</Text>
  </TouchableOpacity>
);

export const LabeledField: React.FC<
  TextInputProps & {
    label: string;
  }
> = ({ label, style, ...rest }) => (
  <View style={styles.fieldGroup}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <TextInput
      placeholderTextColor={RC_COLORS.textSubtle}
      style={[styles.input, style]}
      {...rest}
    />
  </View>
);

export const NutrientBudgetRow: React.FC<{
  target: NutrientTarget;
  consumed: number;
}> = ({ target, consumed }) => {
  const ratio =
    target.dailyLimit > 0 ? Math.min(1, consumed / target.dailyLimit) : 0;
  const isOver = target.mode === 'cap' && consumed > target.dailyLimit;
  const isWarn = target.mode === 'cap' && ratio >= 0.8 && !isOver;
  const barColor = isOver
    ? RC_COLORS.alert
    : isWarn
      ? RC_COLORS.caution
      : RC_COLORS.primary;

  return (
    <View style={styles.budgetRow}>
      <View style={styles.budgetHeader}>
        <Text style={styles.budgetLabel}>{target.label}</Text>
        <Text
          style={[
            styles.budgetNumbers,
            isOver && { color: RC_COLORS.alert },
            isWarn && { color: RC_COLORS.caution },
          ]}
        >
          {Math.round(consumed)} / {target.dailyLimit} {target.unit}{' '}
          {target.mode === 'target' ? '(goal)' : 'max'}
        </Text>
      </View>
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${Math.round(ratio * 100)}%`, backgroundColor: barColor },
          ]}
        />
      </View>
      <Text style={styles.budgetNote}>{target.guidanceNote}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: RC_COLORS.canvas,
    borderRadius: RC_RADII.lg,
    borderWidth: 1,
    borderColor: RC_COLORS.hairline,
    padding: 16,
  },
  banner: {
    marginTop: 10,
    padding: 12,
    borderRadius: RC_RADII.md,
    borderWidth: 1,
  },
  bannerInfo: {
    backgroundColor: RC_COLORS.primaryTint,
    borderColor: RC_COLORS.hairline,
  },
  bannerSafe: {
    backgroundColor: RC_COLORS.safeBg,
    borderColor: RC_COLORS.safe,
  },
  bannerAlert: {
    backgroundColor: RC_COLORS.alertBg,
    borderColor: RC_COLORS.alert,
  },
  bannerText: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 19,
  },
  bannerTextInfo: {
    color: RC_COLORS.ink,
  },
  bannerTextSafe: {
    color: RC_COLORS.safe,
  },
  bannerTextAlert: {
    color: RC_COLORS.alert,
  },
  primaryButton: {
    marginTop: 14,
    minHeight: 46,
    borderRadius: RC_RADII.md,
    backgroundColor: RC_COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  primaryButtonText: {
    color: RC_COLORS.onPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButton: {
    marginTop: 10,
    minHeight: 44,
    borderRadius: RC_RADII.md,
    borderWidth: 1,
    borderColor: RC_COLORS.borderStrong,
    backgroundColor: RC_COLORS.canvas,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  secondaryButtonText: {
    color: RC_COLORS.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  fieldGroup: {
    marginTop: 10,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: RC_COLORS.ink,
    marginBottom: 5,
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: RC_COLORS.borderStrong,
    borderRadius: RC_RADII.md,
    paddingHorizontal: 12,
    fontSize: 15,
    color: RC_COLORS.ink,
    backgroundColor: RC_COLORS.canvas,
  },
  budgetRow: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: RC_COLORS.dividerSoft,
  },
  budgetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  budgetLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: RC_COLORS.ink,
  },
  budgetNumbers: {
    fontSize: 13,
    fontWeight: '700',
    color: RC_COLORS.primary,
  },
  progressTrack: {
    height: 7,
    borderRadius: 99,
    backgroundColor: RC_COLORS.surfaceSubtle,
    overflow: 'hidden',
    marginTop: 6,
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
  budgetNote: {
    fontSize: 12,
    color: RC_COLORS.bodyMuted,
    marginTop: 4,
  },
});
