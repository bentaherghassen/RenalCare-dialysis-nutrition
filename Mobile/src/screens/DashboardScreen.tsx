import React, { useState } from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { QuickLogModal } from '../components/QuickLogModal';
import {
  Card,
  NoticeBanner,
  NutrientBudgetRow,
} from '../components/UiPrimitives';
import { isPhosphateBinderMed } from '../services/fcmNotifications';
import { useMobileAuth } from '../state/MobileAuthContext';
import { RC_COLORS, RC_RADII } from '../theme/tokens';
import { DayCadence, LogEntryType, NutrientKey } from '../types/renal';

const NUTRIENT_ORDER: NutrientKey[] = [
  'potassium',
  'phosphorus',
  'sodium',
  'protein',
  'fluid',
];

const CADENCE_LABELS: Record<DayCadence, string> = {
  dialysis_day: 'Dialysis Day',
  non_dialysis_day: 'Non-Dialysis Day',
  daily_pd: 'Daily PD',
  standard_ckd: 'Daily CKD Plan',
};

function sanitizeDialNumber(phone: string): string {
  return phone.replace(/[^0-9+*#]/g, '');
}

export const DashboardScreen: React.FC = () => {
  const {
    activeProfile,
    activeQuickContacts,
    activeCadence,
    setActiveCadence,
    workspace,
    consumedTotals,
    deleteLogEntry,
    fcmStatus,
    fcmMedications,
    fcmBusy,
    fcmNotice,
    localRemindersScheduled,
    refreshMedications,
    enablePushNotifications,
    toggleDoseTaken,
    updateDialysisPushSchedule,
    triggerTestMedicationPush,
    triggerTestDialysisPush,
  } = useMobileAuth();

  const [quickLogType, setQuickLogType] = useState<LogEntryType | null>(null);
  const [actionNotice, setActionNotice] = useState<{
    tone: 'info' | 'safe' | 'alert';
    text: string;
  } | null>(null);

  if (!activeProfile) {
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyTitle}>No active care profile</Text>
        <Text style={styles.emptySubtitle}>
          Create or select a Care Profile in the Account tab to view live nutrient budgets, daily logs, and clinic contacts.
        </Text>
      </View>
    );
  }

  const availableCadences = Object.keys(
    activeProfile.targetsByCadence,
  ) as DayCadence[];
  const targets =
    activeProfile.targetsByCadence[activeCadence] ??
    activeProfile.targetsByCadence[activeProfile.defaultCadence];

  const profileMeds = fcmMedications.filter(
    (m) => m.profileId === activeProfile.id,
  );
  const visibleMeds = profileMeds.length > 0 ? profileMeds : fcmMedications;
  const mobileDevicesCount =
    fcmStatus?.devices.filter(
      (d) => d.platform === 'android' || d.platform === 'ios',
    ).length ?? 0;

  const recentLogs = workspace.logs
    .filter((l) => !l.patientId || l.patientId === activeProfile.id)
    .slice(0, 8);

  const handleCall = async (label: string, phoneNumber: string) => {
    const cleaned = sanitizeDialNumber(phoneNumber);
    if (!cleaned) {
      setActionNotice({
        tone: 'alert',
        text: `No phone number saved for ${label}.`,
      });
      return;
    }
    const telUrl = `tel:${cleaned}`;
    try {
      const supported = await Linking.canOpenURL(telUrl);
      if (!supported) {
        setActionNotice({
          tone: 'info',
          text: `Dial ${label} directly: ${phoneNumber}`,
        });
        return;
      }
      await Linking.openURL(telUrl);
    } catch {
      setActionNotice({
        tone: 'info',
        text: `Dial ${label} directly: ${phoneNumber}`,
      });
    }
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      {actionNotice && (
        <NoticeBanner tone={actionNotice.tone} message={actionNotice.text} />
      )}

      <Card>
        <Text style={styles.kicker}>{activeProfile.modalityLabel}</Text>
        <Text style={styles.title}>{activeProfile.displayName}</Text>
        <Text style={styles.subtitle}>{activeProfile.regimenSummary}</Text>

        {availableCadences.length > 1 && (
          <View style={styles.cadenceRow}>
            {availableCadences.map((cadence) => {
              const selected = cadence === activeCadence;
              return (
                <TouchableOpacity
                  key={cadence}
                  style={[
                    styles.cadenceChip,
                    selected && styles.cadenceChipActive,
                  ]}
                  onPress={() => setActiveCadence(cadence)}
                >
                  <Text
                    style={[
                      styles.cadenceText,
                      selected && styles.cadenceTextActive,
                    ]}
                  >
                    {CADENCE_LABELS[cadence]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <View style={styles.quickLogBar}>
          <TouchableOpacity
            style={styles.quickLogBtn}
            onPress={() => setQuickLogType('meal')}
          >
            <Text style={styles.quickLogBtnText}>+ Meal</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickLogBtn}
            onPress={() => setQuickLogType('fluid')}
          >
            <Text style={styles.quickLogBtnText}>+ Fluid</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickLogBtn}
            onPress={() => setQuickLogType('weight')}
          >
            <Text style={styles.quickLogBtnText}>+ Weight</Text>
          </TouchableOpacity>
        </View>
      </Card>

      {targets && (
        <Card>
          <Text style={styles.sectionTitle}>
            Today&apos;s Budget · {CADENCE_LABELS[activeCadence]}
          </Text>
          {NUTRIENT_ORDER.map((key) => {
            const target = targets[key];
            if (!target) return null;
            return (
              <NutrientBudgetRow
                key={key}
                target={target}
                consumed={consumedTotals[key] ?? 0}
              />
            );
          })}
        </Card>
      )}

      <Card>
        <View style={styles.medHeaderRow}>
          <View style={styles.medHeaderText}>
            <Text style={styles.sectionTitleTight}>
              Medications & Push Reminders
            </Text>
            <Text style={styles.medSubtext}>
              {mobileDevicesCount > 0
                ? `${mobileDevicesCount} mobile FCM device(s) paired`
                : 'Pair device for remote FCM dose reminders'}
              {localRemindersScheduled > 0
                ? ` · ${localRemindersScheduled} local backup alert(s)`
                : ''}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.refreshBtn}
            disabled={fcmBusy}
            onPress={() => {
              void refreshMedications();
            }}
          >
            <Text style={styles.refreshBtnText}>
              {fcmBusy ? 'Syncing...' : 'Sync'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.pushActionRow}>
          <TouchableOpacity
            style={styles.pushPrimaryBtn}
            disabled={fcmBusy}
            onPress={() => {
              void enablePushNotifications();
            }}
          >
            <Text style={styles.pushPrimaryBtnText}>Enable Push</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.pushSecondaryBtn}
            disabled={fcmBusy}
            onPress={() => {
              void triggerTestMedicationPush();
            }}
          >
            <Text style={styles.pushSecondaryBtnText}>Test Binder</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.pushSecondaryBtn}
            disabled={fcmBusy}
            onPress={() => {
              void triggerTestDialysisPush();
            }}
          >
            <Text style={styles.pushSecondaryBtnText}>Test HD Push</Text>
          </TouchableOpacity>
        </View>

        {fcmStatus?.dialysisSchedule && (
          <View style={styles.hdScheduleBox}>
            <View style={styles.hdScheduleRow}>
              <View style={styles.hdScheduleMeta}>
                <Text style={styles.hdScheduleTitle}>
                  Hemodialysis Push ({fcmStatus.dialysisSchedule.enabled ? 'Active' : 'Paused'})
                </Text>
                <Text style={styles.hdScheduleSub}>
                  {fcmStatus.dialysisSchedule.scheduleLabel} ·{' '}
                  {fcmStatus.dialysisSchedule.sessionTime} ({fcmStatus.dialysisSchedule.leadMinutes}m before)
                </Text>
              </View>
              <Switch
                value={fcmStatus.dialysisSchedule.enabled}
                disabled={fcmBusy}
                onValueChange={(enabled) => {
                  void updateDialysisPushSchedule({ enabled });
                }}
                trackColor={{
                  false: RC_COLORS.hairline,
                  true: RC_COLORS.primary,
                }}
              />
            </View>
          </View>
        )}

        {fcmNotice && <NoticeBanner tone="info" message={fcmNotice} />}

        {visibleMeds.length === 0 ? (
          <Text style={styles.emptyMedsText}>
            No synced medication schedules yet. Add prescriptions in the RenalCare web dashboard to sync dose slots and phosphate binder pushes here.
          </Text>
        ) : (
          visibleMeds.map((med) => (
            <View key={`${med.profileId}-${med.medId}`} style={styles.medItem}>
              <View style={styles.medTitleRow}>
                <Text style={styles.medName}>
                  {med.medName}
                  {isPhosphateBinderMed(med.medName, med.frequency)
                    ? ' · Binder'
                    : ''}
                </Text>
                <Text style={styles.medDose}>
                  {med.dose} · {med.frequency}
                </Text>
              </View>
              {Boolean(med.clinicalNote) && (
                <Text style={styles.medNote}>{med.clinicalNote}</Text>
              )}
              <View style={styles.doseSlotsRow}>
                {med.scheduledTimes.map((timeLabel) => {
                  const taken = med.takenTimesToday.includes(timeLabel);
                  return (
                    <TouchableOpacity
                      key={timeLabel}
                      disabled={fcmBusy}
                      style={[
                        styles.doseSlotButton,
                        taken && styles.doseSlotButtonTaken,
                      ]}
                      onPress={() => {
                        void toggleDoseTaken(
                          med.profileId,
                          med.medId,
                          timeLabel,
                        );
                      }}
                    >
                      <Text
                        style={[
                          styles.doseSlotText,
                          taken && styles.doseSlotTextTaken,
                        ]}
                      >
                        {timeLabel} · {taken ? 'Taken' : 'Mark Taken'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ))
        )}
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>
          Recent Logs ({recentLogs.length})
        </Text>
        {recentLogs.length === 0 ? (
          <Text style={styles.emptyMedsText}>
            No meals, fluids, or weight checks logged yet today. Tap + Meal, + Fluid, or + Weight above to record one.
          </Text>
        ) : (
          recentLogs.map((item) => (
            <View key={item.id} style={styles.logRow}>
              <View style={styles.logMeta}>
                <Text style={styles.logTitle}>{item.title}</Text>
                <Text style={styles.logSub}>
                  {item.portionOrAmount} · {item.timestampLabel}
                  {item.type === 'meal'
                    ? ` · K ${item.potassiumMg}mg · P ${item.phosphorusMg}mg`
                    : ''}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.logDeleteBtn}
                onPress={() => {
                  void deleteLogEntry(item.id);
                }}
              >
                <Text style={styles.logDeleteText}>Remove</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </Card>

      {activeQuickContacts && (
        <Card>
          <Text style={styles.sectionTitle}>Quick Contact</Text>

          <View style={styles.contactRow}>
            <View style={styles.contactMeta}>
              <Text style={styles.contactTitle}>
                {activeQuickContacts.nephrologistName}
              </Text>
              <Text style={styles.contactSub}>
                {activeQuickContacts.nephrologistClinic} ·{' '}
                {activeQuickContacts.nephrologistPhone}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.callButton}
              onPress={() => {
                void handleCall(
                  activeQuickContacts.nephrologistName,
                  activeQuickContacts.nephrologistPhone,
                );
              }}
            >
              <Text style={styles.callButtonText}>Call Clinic</Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.contactRow, styles.contactRowLast]}>
            <View style={styles.contactMeta}>
              <Text style={styles.contactTitle}>
                {activeQuickContacts.emergencyContactName}
              </Text>
              <Text style={styles.contactSub}>
                {activeQuickContacts.emergencyRelationship} ·{' '}
                {activeQuickContacts.emergencyPhone}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.emergencyCallButton}
              onPress={() => {
                void handleCall(
                  activeQuickContacts.emergencyContactName,
                  activeQuickContacts.emergencyPhone,
                );
              }}
            >
              <Text style={styles.emergencyCallText}>Call SOS</Text>
            </TouchableOpacity>
          </View>
        </Card>
      )}

      <Card>
        <Text style={styles.sectionTitle}>Latest Lab Snapshots</Text>
        {activeProfile.labSnapshots.map((lab) => (
          <View key={lab.id} style={styles.labRow}>
            <View>
              <Text style={styles.labLabel}>{lab.label}</Text>
              <Text style={styles.labRange}>Ref: {lab.referenceRange}</Text>
            </View>
            <Text style={styles.labValue}>
              {lab.value} {lab.unit}
            </Text>
          </View>
        ))}
      </Card>

      <QuickLogModal
        visible={quickLogType !== null}
        initialType={quickLogType ?? 'meal'}
        onClose={() => setQuickLogType(null)}
        onLogged={(summary) =>
          setActionNotice({ tone: 'safe', text: summary })
        }
      />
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
  emptyState: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: RC_COLORS.canvasWarm,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: RC_COLORS.ink,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 15,
    color: RC_COLORS.bodyMuted,
    textAlign: 'center',
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    color: RC_COLORS.secondaryTeal,
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: RC_COLORS.ink,
  },
  subtitle: {
    fontSize: 14,
    color: RC_COLORS.bodyMuted,
    marginTop: 2,
  },
  cadenceRow: {
    flexDirection: 'row',
    marginTop: 14,
    backgroundColor: RC_COLORS.surfaceSubtle,
    borderRadius: RC_RADII.md,
    padding: 4,
    gap: 6,
  },
  cadenceChip: {
    flex: 1,
    minHeight: 38,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: RC_RADII.sm,
  },
  cadenceChipActive: {
    backgroundColor: RC_COLORS.canvas,
  },
  cadenceText: {
    fontSize: 12,
    fontWeight: '600',
    color: RC_COLORS.bodyMuted,
  },
  cadenceTextActive: {
    color: RC_COLORS.primary,
    fontWeight: '700',
  },
  quickLogBar: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  quickLogBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: RC_RADII.md,
    borderWidth: 1,
    borderColor: RC_COLORS.primary,
    backgroundColor: RC_COLORS.primaryTint,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickLogBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: RC_COLORS.primary,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: RC_COLORS.ink,
    marginBottom: 10,
  },
  sectionTitleTight: {
    fontSize: 17,
    fontWeight: '700',
    color: RC_COLORS.ink,
  },
  medHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  medHeaderText: {
    flex: 1,
  },
  medSubtext: {
    fontSize: 12,
    color: RC_COLORS.bodyMuted,
    marginTop: 3,
  },
  refreshBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: RC_RADII.sm,
    borderWidth: 1,
    borderColor: RC_COLORS.hairline,
    backgroundColor: RC_COLORS.surfaceSubtle,
    justifyContent: 'center',
    alignItems: 'center',
  },
  refreshBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: RC_COLORS.ink,
  },
  pushActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  pushPrimaryBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: RC_RADII.md,
    backgroundColor: RC_COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  pushPrimaryBtnText: {
    color: RC_COLORS.onPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  pushSecondaryBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: RC_RADII.md,
    borderWidth: 1,
    borderColor: RC_COLORS.borderStrong,
    backgroundColor: RC_COLORS.canvasWarm,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  pushSecondaryBtnText: {
    color: RC_COLORS.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  hdScheduleBox: {
    backgroundColor: RC_COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: RC_COLORS.hairline,
    borderRadius: RC_RADII.md,
    padding: 10,
    marginBottom: 8,
  },
  hdScheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  hdScheduleMeta: {
    flex: 1,
  },
  hdScheduleTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: RC_COLORS.ink,
  },
  hdScheduleSub: {
    fontSize: 12,
    color: RC_COLORS.bodyMuted,
    marginTop: 2,
  },
  emptyMedsText: {
    fontSize: 13,
    color: RC_COLORS.bodyMuted,
    lineHeight: 19,
    marginTop: 6,
  },
  medItem: {
    paddingTop: 10,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: RC_COLORS.dividerSoft,
  },
  medTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
  },
  medName: {
    fontSize: 15,
    fontWeight: '700',
    color: RC_COLORS.ink,
    flex: 1,
  },
  medDose: {
    fontSize: 12,
    fontWeight: '600',
    color: RC_COLORS.secondaryTeal,
  },
  medNote: {
    fontSize: 12,
    color: RC_COLORS.bodyMuted,
    marginTop: 4,
  },
  doseSlotsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  doseSlotButton: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: RC_RADII.sm,
    borderWidth: 1,
    borderColor: RC_COLORS.caution,
    backgroundColor: RC_COLORS.cautionBg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  doseSlotButtonTaken: {
    borderColor: RC_COLORS.safe,
    backgroundColor: RC_COLORS.safeBg,
  },
  doseSlotText: {
    fontSize: 12,
    fontWeight: '700',
    color: RC_COLORS.caution,
  },
  doseSlotTextTaken: {
    color: RC_COLORS.safe,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: RC_COLORS.dividerSoft,
    gap: 10,
  },
  logMeta: {
    flex: 1,
  },
  logTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: RC_COLORS.ink,
  },
  logSub: {
    fontSize: 12,
    color: RC_COLORS.bodyMuted,
    marginTop: 2,
  },
  logDeleteBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RC_RADII.sm,
    backgroundColor: RC_COLORS.surfaceSubtle,
  },
  logDeleteText: {
    fontSize: 12,
    fontWeight: '600',
    color: RC_COLORS.alert,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: RC_COLORS.dividerSoft,
    gap: 10,
  },
  contactRowLast: {
    borderBottomWidth: 0,
    marginBottom: 0,
    paddingBottom: 0,
  },
  contactMeta: {
    flex: 1,
  },
  contactTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: RC_COLORS.ink,
  },
  contactSub: {
    fontSize: 13,
    color: RC_COLORS.bodyMuted,
    marginTop: 2,
  },
  callButton: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: RC_RADII.md,
    backgroundColor: RC_COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  callButtonText: {
    color: RC_COLORS.onPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  emergencyCallButton: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: RC_RADII.md,
    backgroundColor: RC_COLORS.alertBg,
    borderWidth: 1,
    borderColor: RC_COLORS.alert,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emergencyCallText: {
    color: RC_COLORS.alert,
    fontSize: 13,
    fontWeight: '700',
  },
  labRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: RC_COLORS.dividerSoft,
  },
  labLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: RC_COLORS.ink,
  },
  labRange: {
    fontSize: 12,
    color: RC_COLORS.textSubtle,
    marginTop: 2,
  },
  labValue: {
    fontSize: 16,
    fontWeight: '700',
    color: RC_COLORS.safe,
  },
});
