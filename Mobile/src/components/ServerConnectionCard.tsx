import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useMobileAuth } from '../state/MobileAuthContext';
import { RC_COLORS, RC_RADII } from '../theme/tokens';
import {
  Card,
  LabeledField,
  NoticeBanner,
  PrimaryButton,
  SecondaryButton,
} from './UiPrimitives';

export const ServerConnectionCard: React.FC<{ defaultExpanded?: boolean }> = ({
  defaultExpanded = false,
}) => {
  const {
    serverConnection,
    checkServerHealth,
    updateServerUrl,
    resetServerUrl,
  } = useMobileAuth();

  const [expanded, setExpanded] = useState(
    defaultExpanded || serverConnection.status === 'error',
  );
  const [urlDraft, setUrlDraft] = useState(serverConnection.url);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    setUrlDraft(serverConnection.url);
    if (serverConnection.status === 'error') {
      setExpanded(true);
    }
  }, [serverConnection.url, serverConnection.status]);

  const badgeColors =
    serverConnection.status === 'connected'
      ? { bg: RC_COLORS.safeBg, fg: RC_COLORS.safe, label: 'Connected' }
      : serverConnection.status === 'checking'
        ? { bg: RC_COLORS.primaryTint, fg: RC_COLORS.primary, label: 'Checking' }
        : { bg: RC_COLORS.alertBg, fg: RC_COLORS.alert, label: 'Disconnected' };

  const handleSaveAndTest = async () => {
    setTesting(true);
    try {
      await updateServerUrl(urlDraft);
    } finally {
      setTesting(false);
    }
  };

  const handleRecheck = async () => {
    setTesting(true);
    try {
      await checkServerHealth();
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card>
      <View style={styles.headerRow}>
        <View style={styles.headerMeta}>
          <Text style={styles.kicker}>BACKEND SERVER</Text>
          <Text style={styles.urlText} numberOfLines={1}>
            {serverConnection.url}
          </Text>
          <Text style={styles.metaText}>
            Source: {serverConnection.source.toUpperCase()}
            {serverConnection.database
              ? ` · ${serverConnection.database.toUpperCase()}`
              : ''}
            {serverConnection.checkedAt
              ? ` · Checked ${serverConnection.checkedAt}`
              : ''}
          </Text>
        </View>
        <View style={[styles.badge, { backgroundColor: badgeColors.bg }]}>
          <Text style={[styles.badgeText, { color: badgeColors.fg }]}>
            {badgeColors.label}
          </Text>
        </View>
      </View>

      {serverConnection.status === 'error' && serverConnection.error && (
        <NoticeBanner tone="alert" message={serverConnection.error} />
      )}

      <View style={styles.actionRow}>
        <TouchableOpacity
          style={styles.inlineButton}
          onPress={() => {
            void handleRecheck();
          }}
          disabled={testing}
        >
          <Text style={styles.inlineButtonText}>
            {testing ? 'Checking...' : 'Test Connection'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.inlineButton}
          onPress={() => setExpanded((prev) => !prev)}
        >
          <Text style={styles.inlineButtonText}>
            {expanded ? 'Hide URL Settings' : 'Change Server URL'}
          </Text>
        </TouchableOpacity>
      </View>

      {expanded && (
        <View style={styles.editorBox}>
          <LabeledField
            label="RenalCare Server Origin"
            value={urlDraft}
            onChangeText={setUrlDraft}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="https://your-renalcare-server.run.app or http://localhost:3000"
          />
          <Text style={styles.helperText}>
            For Expo Web on your computer use http://localhost:3000. For Android Emulator use http://10.0.2.2:3000. For hosted preview or physical phones, paste your HTTPS server URL or LAN IP.
          </Text>
          <PrimaryButton
            label="Save & Connect"
            loading={testing}
            onPress={() => {
              void handleSaveAndTest();
            }}
          />
          {serverConnection.source === 'custom' && (
            <SecondaryButton
              label="Reset to Auto-Detected URL"
              onPress={() => {
                void resetServerUrl();
              }}
            />
          )}
        </View>
      )}
    </Card>
  );
};

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  headerMeta: {
    flex: 1,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: RC_COLORS.secondaryTeal,
  },
  urlText: {
    fontSize: 14,
    fontWeight: '700',
    color: RC_COLORS.ink,
    marginTop: 3,
  },
  metaText: {
    fontSize: 12,
    color: RC_COLORS.bodyMuted,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RC_RADII.sm,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  inlineButton: {
    flex: 1,
    minHeight: 38,
    borderRadius: RC_RADII.sm,
    borderWidth: 1,
    borderColor: RC_COLORS.hairline,
    backgroundColor: RC_COLORS.surfaceSubtle,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  inlineButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: RC_COLORS.ink,
  },
  editorBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: RC_COLORS.dividerSoft,
  },
  helperText: {
    fontSize: 12,
    color: RC_COLORS.bodyMuted,
    marginTop: 6,
    lineHeight: 17,
  },
});
