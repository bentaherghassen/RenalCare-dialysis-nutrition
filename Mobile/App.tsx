import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AuthScreen } from './src/screens/AuthScreen';
import { CareChatScreen } from './src/screens/CareChatScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { MealScanScreen } from './src/screens/MealScanScreen';
import { addNotificationListeners } from './src/services/fcmNotifications';
import { MobileAuthProvider, useMobileAuth } from './src/state/MobileAuthContext';
import { RC_COLORS, RC_RADII } from './src/theme/tokens';

type MobileTab = 'today' | 'scan' | 'chat' | 'account';

const MobileShell: React.FC = () => {
  const {
    bootstrapping,
    account,
    serverConnection,
    selectProfile,
    refreshMedications,
  } = useMobileAuth();
  const [activeTab, setActiveTab] = useState<MobileTab>('today');

  useEffect(() => {
    if (!account) return;
    return addNotificationListeners((payload) => {
      if (payload.profileId) {
        selectProfile(payload.profileId);
      }
      setActiveTab('today');
      void refreshMedications();
    });
  }, [account, selectProfile, refreshMedications]);

  if (bootstrapping) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={RC_COLORS.primary} />
        <Text style={styles.splashText}>Connecting to RenalCare...</Text>
      </View>
    );
  }

  const effectiveTab: MobileTab = account ? activeTab : 'account';
  const statusBadge =
    serverConnection.status === 'connected'
      ? { bg: RC_COLORS.safeBg, fg: RC_COLORS.safe, label: 'Server Online' }
      : serverConnection.status === 'checking'
        ? { bg: RC_COLORS.primaryTint, fg: RC_COLORS.primary, label: 'Connecting' }
        : { bg: RC_COLORS.alertBg, fg: RC_COLORS.alert, label: 'Server Offline' };

  return (
    <SafeAreaView style={styles.outerFrame}>
      <StatusBar style="dark" />
      <View style={styles.shellContainer}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>RenalCare</Text>
            <Text style={styles.headerSub}>
              {account ? account.fullName : 'Patient Sign-In'}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.connPill, { backgroundColor: statusBadge.bg }]}
            onPress={() => setActiveTab('account')}
          >
            <Text style={[styles.connPillText, { color: statusBadge.fg }]}>
              {statusBadge.label}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.body}>
          {effectiveTab === 'today' && <DashboardScreen />}
          {effectiveTab === 'scan' && <MealScanScreen />}
          {effectiveTab === 'chat' && <CareChatScreen />}
          {effectiveTab === 'account' && <AuthScreen />}
        </View>

        {account && (
          <View style={styles.tabBar}>
            {(
              [
                { id: 'today', label: 'Today' },
                { id: 'scan', label: 'Scan' },
                { id: 'chat', label: 'Care Chat' },
                { id: 'account', label: 'Account' },
              ] as const
            ).map((tab) => {
              const active = effectiveTab === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  style={styles.tabItem}
                  onPress={() => setActiveTab(tab.id)}
                >
                  <Text
                    style={[
                      styles.tabLabel,
                      active && styles.tabLabelActive,
                    ]}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <MobileAuthProvider>
        <MobileShell />
      </MobileAuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  outerFrame: {
    flex: 1,
    backgroundColor: RC_COLORS.surfaceSubtle,
    alignItems: 'center',
  },
  shellContainer: {
    flex: 1,
    width: '100%',
    maxWidth: 540,
    backgroundColor: RC_COLORS.canvas,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: RC_COLORS.hairline,
  },
  splash: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    backgroundColor: RC_COLORS.canvasWarm,
  },
  splashText: {
    fontSize: 15,
    color: RC_COLORS.bodyMuted,
    fontWeight: '600',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: RC_COLORS.hairline,
    backgroundColor: RC_COLORS.canvas,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  brand: {
    fontSize: 20,
    fontWeight: '700',
    color: RC_COLORS.primary,
  },
  headerSub: {
    fontSize: 13,
    fontWeight: '600',
    color: RC_COLORS.bodyMuted,
  },
  connPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RC_RADII.sm,
  },
  connPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  body: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: RC_COLORS.hairline,
    backgroundColor: RC_COLORS.canvas,
    paddingVertical: 6,
  },
  tabItem: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: RC_COLORS.bodyMuted,
  },
  tabLabelActive: {
    color: RC_COLORS.primary,
    fontWeight: '700',
  },
});
