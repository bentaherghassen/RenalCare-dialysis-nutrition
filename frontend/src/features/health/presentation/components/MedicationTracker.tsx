import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CalendarDays,
  Check,
  Clock,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Send,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { localStore } from '../../../../core/storage/localStore';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';
import {
  FcmPlatform,
  MedicationItem,
  MedicationScheduleFrequency,
  SemanticStatus,
} from '../../../auth/domain/types';
import {
  isWebFcmConfigured,
  subscribeForegroundFcmMessages,
} from '../../data/fcmWebClient';
import { MedicationCalendar } from './MedicationCalendar';

type BrowserNotificationPermission = NotificationPermission | 'unsupported';

const ALERTS_STORAGE_KEY = 'renalcare_med_alerts_enabled_v1';

function parseTimeLabelToMinutes(label: string): number | null {
  const match = label
    .trim()
    .match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return null;

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toUpperCase();

  if (Number.isNaN(hours) || Number.isNaN(minutes) || minutes < 0 || minutes > 59) {
    return null;
  }

  if (meridiem === 'AM') {
    if (hours === 12) hours = 0;
  } else if (meridiem === 'PM') {
    if (hours < 12) hours += 12;
  }

  if (hours < 0 || hours > 23) return null;
  return hours * 60 + minutes;
}

function getBrowserPermission(): BrowserNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

const FREQUENCY_DEFAULT_TIMES: Record<MedicationScheduleFrequency, string> = {
  'Once Daily': '08:00 AM',
  'Twice Daily': '08:00 AM, 08:00 PM',
  'With Every Meal': '08:00 AM, 12:30 PM, 06:30 PM',
  'Dialysis Days Only': '02:30 PM',
  Weekly: '09:00 AM',
};

const FREQUENCY_OPTIONS: MedicationScheduleFrequency[] = [
  'Once Daily',
  'Twice Daily',
  'With Every Meal',
  'Dialysis Days Only',
  'Weekly',
];

const WEEKDAY_OPTIONS: { dayIndex: number; shortLabel: string }[] = [
  { dayIndex: 0, shortLabel: 'Sun' },
  { dayIndex: 1, shortLabel: 'Mon' },
  { dayIndex: 2, shortLabel: 'Tue' },
  { dayIndex: 3, shortLabel: 'Wed' },
  { dayIndex: 4, shortLabel: 'Thu' },
  { dayIndex: 5, shortLabel: 'Fri' },
  { dayIndex: 6, shortLabel: 'Sat' },
];

const BINDER_KEYWORD_REGEX =
  /\b(sevelamer|renvela|renagel|calcium acetate|phoslo|phoslyra|lanthanum|fosrenol|sucroferric|velphoro|ferric citrate|auryxia|tenapanor|xphozah|binder|phosphate|phosphorus|chélateur)\b/i;

function isPhosphateBinderMed(medName: string, frequency?: string): boolean {
  if (frequency === 'With Every Meal') return true;
  return BINDER_KEYWORD_REGEX.test(medName);
}

function getDispatchCategoryLabel(category?: string): string {
  if (category === 'hemodialysis') return 'Hemodialysis';
  if (category === 'binder') return 'Phosphate Binder';
  return 'Medication';
}

interface SupplyEvaluation {
  pillsRemaining: number;
  refillThreshold: number;
  daysLeft: number;
  daysLeftLabel: string;
  isOut: boolean;
  isLow: boolean;
  needsAction: boolean;
  status: SemanticStatus;
  statusLabel: string;
}

function evaluateSupplyStatus(med: MedicationItem): SupplyEvaluation {
  const pillsRemaining = Math.max(0, med.pillsRemaining ?? 30);
  const refillThreshold = Math.max(1, med.refillThreshold ?? 7);
  const pillsPerDose = Math.max(1, med.pillsPerDose ?? 1);
  const slotCount = Math.max(1, med.scheduledTimes.length);

  let dosesPerDay = slotCount;
  if (med.frequency === 'Dialysis Days Only') {
    dosesPerDay = (slotCount * 3) / 7;
  } else if (med.frequency === 'Weekly') {
    dosesPerDay = slotCount / 7;
  }

  const dailyUsage = dosesPerDay * pillsPerDose;
  const daysLeft =
    dailyUsage > 0 ? Math.floor(pillsRemaining / dailyUsage) : pillsRemaining;

  const isOut = pillsRemaining === 0;
  const isLow = pillsRemaining > 0 && (pillsRemaining <= refillThreshold || daysLeft <= 5);
  const needsAction = isOut || isLow || Boolean(med.refillRequested);

  let daysLeftLabel = `~${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`;
  if (isOut) {
    daysLeftLabel = '0 days left';
  } else if (daysLeft === 0) {
    daysLeftLabel = '< 1 day left';
  }

  let status: SemanticStatus = 'safe';
  let statusLabel = 'In stock';
  if (isOut) {
    status = 'alert';
    statusLabel = 'Out of pills';
  } else if (med.refillRequested) {
    status = 'info';
    statusLabel = 'Refill requested';
  } else if (isLow) {
    status = 'caution';
    statusLabel = 'Low supply';
  }

  return {
    pillsRemaining,
    refillThreshold,
    daysLeft,
    daysLeftLabel,
    isOut,
    isLow,
    needsAction,
    status,
    statusLabel,
  };
}

export const MedicationTracker: React.FC = () => {
  const {
    activeProfile,
    activeProfileMedications,
    addMedication,
    toggleMedicationDose,
    toggleMedicationReminder,
    updateMedicationSupply,
    requestMedicationRefill,
    completeMedicationRefill,
    removeMedication,
    isAuthenticated,
    fcmStatus,
    fcmBusy,
    registerFcmDevice,
    removeFcmDevice,
    enableBrowserFcmPush,
    triggerMobileMedicationPush,
    saveFcmDialysisSchedule,
    triggerMobileDialysisPush,
  } = useCareContext();

  const [viewMode, setViewMode] = useState<'daily' | 'calendar'>('daily');
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [frequency, setFrequency] =
    useState<MedicationScheduleFrequency>('Once Daily');
  const [timesInput, setTimesInput] = useState(
    FREQUENCY_DEFAULT_TIMES['Once Daily'],
  );
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [clinicalNote, setClinicalNote] = useState('');
  const [initialPillsInput, setInitialPillsInput] = useState('30');
  const [refillThresholdInput, setRefillThresholdInput] = useState('7');
  const [pharmacyInput, setPharmacyInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [editingSupplyId, setEditingSupplyId] = useState<string | null>(null);
  const [editPillsValue, setEditPillsValue] = useState('');
  const [editThresholdValue, setEditThresholdValue] = useState('');
  const [editPharmacyValue, setEditPharmacyValue] = useState('');
  const [refillFeedback, setRefillFeedback] = useState<string | null>(null);

  const [alertsEnabled, setAlertsEnabled] = useState<boolean>(() =>
    localStore.get<boolean>(ALERTS_STORAGE_KEY, true),
  );
  const [browserPermission, setBrowserPermission] =
    useState<BrowserNotificationPermission>(() => getBrowserPermission());
  const [now, setNow] = useState<Date>(() => new Date());
  const [snoozedUntilMap, setSnoozedUntilMap] = useState<Record<string, number>>({});
  const [dismissedKeys, setDismissedKeys] = useState<Record<string, boolean>>({});
  const [testAlertActive, setTestAlertActive] = useState(false);
  const [notificationStatusMsg, setNotificationStatusMsg] = useState<string | null>(
    null,
  );
  const [showMobilePushPanel, setShowMobilePushPanel] = useState(false);
  const [pairPlatform, setPairPlatform] = useState<FcmPlatform>('android');
  const [pairDeviceLabel, setPairDeviceLabel] = useState('');
  const [pairTokenInput, setPairTokenInput] = useState('');
  const [fcmFeedbackMsg, setFcmFeedbackMsg] = useState<string | null>(null);
  const [fcmErrorMsg, setFcmErrorMsg] = useState<string | null>(null);
  const [hdPushEnabled, setHdPushEnabled] = useState(true);
  const [hdWeekdays, setHdWeekdays] = useState<number[]>([1, 3, 5]);
  const [hdSessionTime, setHdSessionTime] = useState('07:30 AM');
  const [hdLeadMinutes, setHdLeadMinutes] = useState(60);
  const notifiedKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const sched = fcmStatus?.dialysisSchedule;
    if (!sched) return;
    setHdPushEnabled(sched.enabled);
    setHdWeekdays(sched.weekdays.length > 0 ? sched.weekdays : [1, 3, 5]);
    setHdSessionTime(sched.sessionTime || '07:30 AM');
    setHdLeadMinutes(Number.isFinite(sched.leadMinutes) ? sched.leadMinutes : 60);
  }, [fcmStatus?.dialysisSchedule]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const unsubForeground = subscribeForegroundFcmMessages((payload) => {
      setAlertsEnabled(true);
      setTestAlertActive(true);
      setNotificationStatusMsg(`${payload.title}: ${payload.body}`);
    });
    return unsubForeground;
  }, []);

  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const summary = useMemo(() => {
    let totalSlots = 0;
    let takenSlots = 0;
    const dueNowAlerts: {
      alertKey: string;
      medId: string;
      medName: string;
      dose: string;
      frequency: MedicationScheduleFrequency;
      timeLabel: string;
      clinicalNote: string;
      isBinder: boolean;
    }[] = [];
    const upcomingReminders: {
      medId: string;
      medName: string;
      dose: string;
      timeLabel: string;
      frequency: MedicationScheduleFrequency;
      isDueNow: boolean;
      isBinder: boolean;
    }[] = [];

    for (const med of activeProfileMedications) {
      totalSlots += med.scheduledTimes.length;
      const isBinder = isPhosphateBinderMed(med.name, med.frequency);
      for (const slot of med.scheduledTimes) {
        if (med.takenTimesToday.includes(slot)) {
          takenSlots += 1;
        } else if (med.reminderEnabled) {
          const parsedMin = parseTimeLabelToMinutes(slot);
          const isDueNow = parsedMin !== null && parsedMin <= nowMinutes;
          const alertKey = `${med.id}::${slot}`;
          const snoozedUntil = snoozedUntilMap[alertKey] ?? 0;
          const isSnoozed = Date.now() < snoozedUntil;
          const isDismissed = Boolean(dismissedKeys[alertKey]);

          if (isDueNow && alertsEnabled && !isSnoozed && !isDismissed) {
            dueNowAlerts.push({
              alertKey,
              medId: med.id,
              medName: med.name,
              dose: med.dose,
              frequency: med.frequency,
              timeLabel: slot,
              clinicalNote: med.clinicalNote,
              isBinder,
            });
          }

          upcomingReminders.push({
            medId: med.id,
            medName: med.name,
            dose: med.dose,
            timeLabel: slot,
            frequency: med.frequency,
            isDueNow,
            isBinder,
          });
        }
      }
    }

    let status: SemanticStatus = 'safe';
    let statusLabel = 'All doses taken';
    if (totalSlots === 0) {
      status = 'info';
      statusLabel = 'No doses scheduled';
    } else if (dueNowAlerts.length > 0) {
      status = 'caution';
      statusLabel = `${dueNowAlerts.length} due now`;
    } else if (takenSlots < totalSlots) {
      status = upcomingReminders.length > 0 ? 'caution' : 'info';
      statusLabel = `${totalSlots - takenSlots} remaining today`;
    }

    return {
      totalSlots,
      takenSlots,
      dueNowAlerts,
      upcomingReminders,
      status,
      statusLabel,
    };
  }, [
    activeProfileMedications,
    alertsEnabled,
    dismissedKeys,
    nowMinutes,
    snoozedUntilMap,
  ]);

  const sendBrowserNotification = (title: string, body: string) => {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      window.Notification.permission !== 'granted'
    ) {
      return false;
    }
    try {
      new window.Notification(title, { body });
      return true;
    } catch {
      return false;
    }
  };

  const refillAlerts = useMemo(() => {
    return activeProfileMedications
      .map((med) => ({
        med,
        supply: evaluateSupplyStatus(med),
      }))
      .filter(({ supply }) => supply.needsAction);
  }, [activeProfileMedications]);

  useEffect(() => {
    if (!alertsEnabled || browserPermission !== 'granted') return;

    const todayTag = now.toDateString();
    summary.dueNowAlerts.forEach((alert) => {
      const dedupeKey = `${todayTag}::${alert.alertKey}`;
      if (!notifiedKeysRef.current.has(dedupeKey)) {
        notifiedKeysRef.current.add(dedupeKey);
        sendBrowserNotification(
          `Medication Reminder: ${alert.medName}`,
          `${alert.dose} scheduled for ${alert.timeLabel}. ${alert.clinicalNote}`,
        );
      }
    });

    refillAlerts.forEach(({ med, supply }) => {
      if ((supply.isLow || supply.isOut) && !med.refillRequested) {
        const refillDedupeKey = `${todayTag}::refill::${med.id}`;
        if (!notifiedKeysRef.current.has(refillDedupeKey)) {
          notifiedKeysRef.current.add(refillDedupeKey);
          const pharmacyPart = med.pharmacyName
            ? ` at ${med.pharmacyName}`
            : '';
          sendBrowserNotification(
            `Refill Reminder: ${med.name}`,
            `${supply.pillsRemaining} pills left (${supply.daysLeftLabel}). Request a prescription renewal${pharmacyPart}.`,
          );
        }
      }
    });
  }, [alertsEnabled, browserPermission, now, refillAlerts, summary.dueNowAlerts]);

  const handleToggleGlobalAlerts = () => {
    setAlertsEnabled((prev) => {
      const next = !prev;
      localStore.set(ALERTS_STORAGE_KEY, next);
      if (!next) {
        setTestAlertActive(false);
      }
      setNotificationStatusMsg(
        next
          ? 'Medication visual alerts enabled.'
          : 'Medication visual alerts paused.',
      );
      return next;
    });
  };

  const handleEnableBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserPermission('unsupported');
      setNotificationStatusMsg(
        'Browser push notifications are unavailable here; in-app visual alerts remain active.',
      );
      return;
    }

    try {
      const result = await window.Notification.requestPermission();
      setBrowserPermission(result);
      if (result === 'granted') {
        setAlertsEnabled(true);
        localStore.set(ALERTS_STORAGE_KEY, true);
        setNotificationStatusMsg('Browser notifications & visual alerts enabled.');
      } else {
        setNotificationStatusMsg(
          'Browser notifications blocked; using in-app visual alerts.',
        );
      }
    } catch {
      setNotificationStatusMsg(
        'Browser notifications restricted in this view; using in-app visual alerts.',
      );
    }
  };

  const handleTriggerTestAlert = async () => {
    if (!alertsEnabled) {
      setAlertsEnabled(true);
      localStore.set(ALERTS_STORAGE_KEY, true);
    }
    setTestAlertActive(true);
    const targetItem =
      summary.dueNowAlerts[0] ??
      summary.upcomingReminders[0] ?? {
        medId: 'scheduled-dose',
        medName: 'Scheduled Renal Medication',
        dose: 'Prescribed dose',
        timeLabel: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        clinicalNote: 'Take as prescribed by your nephrology care team.',
      };

    const sentNative = sendBrowserNotification(
      `RenalCare Reminder: ${targetItem.medName}`,
      `${targetItem.dose} scheduled at ${targetItem.timeLabel}.`,
    );

    if (isAuthenticated && (fcmStatus?.devices.length ?? 0) > 0) {
      try {
        const res = await triggerMobileMedicationPush({
          medId: targetItem.medId,
          medName: targetItem.medName,
          dose: targetItem.dose,
          frequency: 'frequency' in targetItem ? targetItem.frequency : undefined,
          timeLabel: targetItem.timeLabel,
          clinicalNote:
            'clinicalNote' in targetItem ? targetItem.clinicalNote : '',
          targetScope: 'all',
        });
        setNotificationStatusMsg(
          res.ok
            ? `Triggered web alert & FCM push to ${res.sentCount} device(s).`
            : `${sentNative ? 'Web notification shown. ' : ''}${res.logEntry.detail}`,
        );
        return;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unable to send mobile push.';
        setNotificationStatusMsg(
          `${sentNative ? 'Web alert triggered. ' : ''}Mobile push note: ${msg}`,
        );
        return;
      }
    }

    setNotificationStatusMsg(
      sentNative
        ? 'Triggered browser notification and visual alert.'
        : 'Triggered in-app visual medication alert.',
    );
  };

  const handleSendMobileAlert = async (alert: {
    medId: string;
    medName: string;
    dose: string;
    frequency?: MedicationScheduleFrequency;
    timeLabel: string;
    clinicalNote: string;
  }) => {
    setFcmErrorMsg(null);
    setFcmFeedbackMsg(null);
    try {
      const res = await triggerMobileMedicationPush({
        medId: alert.medId,
        medName: alert.medName,
        dose: alert.dose,
        frequency: alert.frequency,
        timeLabel: alert.timeLabel,
        clinicalNote: alert.clinicalNote,
        targetScope: 'all',
      });
      setFcmFeedbackMsg(res.logEntry.detail);
      setNotificationStatusMsg(res.logEntry.detail);
    } catch (err: unknown) {
      setFcmErrorMsg(
        err instanceof Error ? err.message : 'Unable to dispatch mobile push alert.',
      );
    }
  };

  const handleTriggerBinderTestPush = async () => {
    setFcmErrorMsg(null);
    setFcmFeedbackMsg(null);
    const binderMed = activeProfileMedications.find((med) =>
      isPhosphateBinderMed(med.name, med.frequency),
    );
    const targetName = binderMed?.name ?? 'Sevelamer Carbonate (Phosphate Binder)';
    const targetDose = binderMed?.dose ?? '800 mg';
    const targetSlot =
      binderMed?.scheduledTimes[0] ??
      now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const targetNote =
      binderMed?.clinicalNote ||
      'Take with your meal or snack to bind dietary phosphorus.';

    sendBrowserNotification(
      `Phosphate Binder Reminder: ${targetName}`,
      `With your meal: take ${targetDose} (${targetSlot}). ${targetNote}`,
    );

    try {
      const res = await triggerMobileMedicationPush({
        medId: binderMed?.id ?? 'binder-reminder',
        medName: targetName,
        dose: targetDose,
        frequency: binderMed?.frequency ?? 'With Every Meal',
        timeLabel: targetSlot,
        clinicalNote: targetNote,
        targetScope: 'all',
      });
      setFcmFeedbackMsg(res.logEntry.detail);
      setNotificationStatusMsg(res.logEntry.detail);
    } catch (err: unknown) {
      setFcmErrorMsg(
        err instanceof Error ? err.message : 'Unable to send phosphate binder FCM push.',
      );
    }
  };

  const handleToggleHdWeekday = (dayIndex: number) => {
    setHdWeekdays((prev) => {
      if (prev.includes(dayIndex)) {
        return prev.length > 1 ? prev.filter((d) => d !== dayIndex) : prev;
      }
      return [...prev, dayIndex].sort((a, b) => a - b);
    });
  };

  const handleSaveHdSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setFcmErrorMsg(null);
    setFcmFeedbackMsg(null);
    try {
      const state = await saveFcmDialysisSchedule({
        enabled: hdPushEnabled,
        weekdays: hdWeekdays,
        sessionTime: hdSessionTime.trim() || '07:30 AM',
        leadMinutes: hdLeadMinutes,
      });
      const updated = state.dialysisSchedule;
      setFcmFeedbackMsg(
        updated?.enabled
          ? `Saved HD push reminders (${updated.scheduleLabel} at ${updated.sessionTime}, ${updated.leadMinutes}m before).`
          : 'Hemodialysis session push reminders paused.',
      );
    } catch (err: unknown) {
      setFcmErrorMsg(
        err instanceof Error ? err.message : 'Could not save hemodialysis push schedule.',
      );
    }
  };

  const handleTestHdPush = async () => {
    setFcmErrorMsg(null);
    setFcmFeedbackMsg(null);
    sendBrowserNotification(
      'Hemodialysis Session Reminder',
      `Session scheduled at ${hdSessionTime}. Review fluid allowance and vascular access care before treatment.`,
    );
    try {
      const res = await triggerMobileDialysisPush('all');
      setFcmFeedbackMsg(res.logEntry.detail);
      setNotificationStatusMsg(res.logEntry.detail);
    } catch (err: unknown) {
      setFcmErrorMsg(
        err instanceof Error ? err.message : 'Unable to send hemodialysis push alert.',
      );
    }
  };

  const handleEnableWebFcm = async () => {
    setFcmErrorMsg(null);
    setFcmFeedbackMsg(null);
    try {
      const state = await enableBrowserFcmPush();
      setBrowserPermission(getBrowserPermission());
      setFcmFeedbackMsg(
        `Registered this browser for FCM push (${state.devices.length} total paired device(s)).`,
      );
    } catch (err: unknown) {
      setFcmErrorMsg(
        err instanceof Error ? err.message : 'Could not enable Web FCM push.',
      );
    }
  };

  const handlePairMobileToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setFcmErrorMsg(null);
    setFcmFeedbackMsg(null);
    const cleanedToken = pairTokenInput.trim();
    if (cleanedToken.length < 16) {
      setFcmErrorMsg('Enter a valid FCM device registration token (at least 16 characters).');
      return;
    }

    try {
      const state = await registerFcmDevice({
        token: cleanedToken,
        platform: pairPlatform,
        deviceLabel:
          pairDeviceLabel.trim() ||
          (pairPlatform === 'ios'
            ? 'iOS Patient Device'
            : pairPlatform === 'web'
              ? 'Web Browser (FCM)'
              : 'Android Patient Device'),
      });
      setPairTokenInput('');
      setPairDeviceLabel('');
      setFcmFeedbackMsg(
        `Mobile push device paired (${state.devices.length} active device(s)). Scheduled medication times are synced automatically.`,
      );
    } catch (err: unknown) {
      setFcmErrorMsg(
        err instanceof Error ? err.message : 'Failed to pair mobile device token.',
      );
    }
  };

  const handleSnoozeAlert = (alertKey: string) => {
    setSnoozedUntilMap((prev) => ({
      ...prev,
      [alertKey]: Date.now() + 15 * 60 * 1000,
    }));
  };

  const handleDismissAlert = (alertKey: string) => {
    setDismissedKeys((prev) => ({ ...prev, [alertKey]: true }));
  };

  const handleFrequencyChange = (nextFreq: MedicationScheduleFrequency) => {
    setFrequency(nextFreq);
    setTimesInput(FREQUENCY_DEFAULT_TIMES[nextFreq]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !dose.trim()) {
      setFormError('Please enter both medication name and dose.');
      return;
    }

    const parsedTimes = timesInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const parsedPills = Math.max(0, Math.round(Number(initialPillsInput) || 30));
    const parsedThreshold = Math.max(
      1,
      Math.round(Number(refillThresholdInput) || 7),
    );

    addMedication({
      name: name.trim(),
      dose: dose.trim(),
      frequency,
      scheduledTimes:
        parsedTimes.length > 0 ? parsedTimes : [FREQUENCY_DEFAULT_TIMES[frequency]],
      reminderEnabled,
      clinicalNote:
        clinicalNote.trim() ||
        `${frequency} regimen added to ${activeProfile.displayName}’s schedule.`,
      pillsRemaining: parsedPills,
      refillThreshold: parsedThreshold,
      pillsPerDose: 1,
      pharmacyName: pharmacyInput.trim() || undefined,
      refillRequested: false,
    });

    setName('');
    setDose('');
    setFrequency('Once Daily');
    setTimesInput(FREQUENCY_DEFAULT_TIMES['Once Daily']);
    setReminderEnabled(true);
    setClinicalNote('');
    setInitialPillsInput('30');
    setRefillThresholdInput('7');
    setPharmacyInput('');
    setFormError(null);
    setShowAddForm(false);
  };

  const handleRequestRefill = (med: MedicationItem) => {
    requestMedicationRefill(med.id);
    const pharmacyNote = med.pharmacyName
      ? ` with ${med.pharmacyName}`
      : ' with your pharmacy';
    setRefillFeedback(
      `Renewal prompt logged for ${med.name}. Call or message${pharmacyNote} to request your refill.`,
    );
  };

  const handleCompleteRefill = (med: MedicationItem) => {
    completeMedicationRefill(med.id, 30);
    setRefillFeedback(`Added 30 pills to ${med.name} and cleared the refill alert.`);
  };

  const openSupplyEditor = (med: MedicationItem) => {
    setEditingSupplyId(med.id);
    setEditPillsValue(String(med.pillsRemaining ?? 30));
    setEditThresholdValue(String(med.refillThreshold ?? 7));
    setEditPharmacyValue(med.pharmacyName ?? '');
  };

  const saveSupplyEditor = (medId: string) => {
    const parsedCount = Number(editPillsValue);
    const parsedThreshold = Number(editThresholdValue);
    updateMedicationSupply(medId, {
      pillsRemaining: Number.isFinite(parsedCount) ? Math.max(0, parsedCount) : 0,
      refillThreshold: Number.isFinite(parsedThreshold)
        ? Math.max(1, parsedThreshold)
        : 7,
      pharmacyName: editPharmacyValue,
    });
    setEditingSupplyId(null);
  };

  return (
    <section
      aria-label="Daily medications and recurring dosage reminders"
      className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[18px] font-semibold leading-[1.35] text-[var(--rc-ink)]">
              Daily Medications &amp; Reminders
            </h2>
            <StatusIndicator
              status={summary.status}
              label={summary.statusLabel}
            />
          </div>
          <p className="tabular-nums-strict mt-1 text-[14px] text-[var(--rc-body-muted)]">
            {summary.takenSlots} of {summary.totalSlots} scheduled doses logged today
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Medication view mode"
            className="inline-flex rounded-[12px] bg-[var(--rc-surface-subtle)] p-1"
          >
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              aria-pressed={viewMode === 'daily'}
              className={`min-h-[40px] whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                viewMode === 'daily'
                  ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                  : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
              }`}
            >
              Today&apos;s Doses
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              aria-pressed={viewMode === 'calendar'}
              className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                viewMode === 'calendar'
                  ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                  : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Month Calendar</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            aria-expanded={showAddForm}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)]"
          >
            {showAddForm ? (
              <>
                <X className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Close Form</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Add Medication</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Visual Alert, Browser Notification & Mobile FCM Push Control Bar */}
      <div className="mt-4 space-y-3 rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] px-3.5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleToggleGlobalAlerts}
              aria-pressed={alertsEnabled}
              className={`inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[14px] font-semibold transition-colors ${
                alertsEnabled
                  ? 'bg-[var(--rc-primary)] text-[var(--rc-on-primary)]'
                  : 'border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-body-muted)]'
              }`}
            >
              {alertsEnabled ? (
                <BellRing className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <BellOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{alertsEnabled ? 'Visual Alerts On' : 'Visual Alerts Paused'}</span>
            </button>

            {browserPermission === 'default' && (
              <button
                type="button"
                onClick={handleEnableBrowserNotifications}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-primary-tint)] hover:text-[var(--rc-primary)]"
              >
                <Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Allow Browser Alerts</span>
              </button>
            )}

            {browserPermission === 'granted' && (
              <span className="text-[13px] font-semibold text-[var(--rc-status-safe)]">
                Browser notifications permitted
              </span>
            )}

            {(browserPermission === 'denied' || browserPermission === 'unsupported') && (
              <span className="text-[13px] text-[var(--rc-body-muted)]">
                In-app visual alert mode active
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowMobilePushPanel((prev) => !prev)}
              aria-expanded={showMobilePushPanel}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] border px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                showMobilePushPanel
                  ? 'border-[var(--rc-primary)] bg-[var(--rc-primary-tint)] text-[var(--rc-primary)]'
                  : 'border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Mobile Push (FCM)
                {isAuthenticated && fcmStatus
                  ? ` · ${fcmStatus.devices.length}`
                  : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                void handleTriggerTestAlert();
              }}
              disabled={fcmBusy}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-primary)] transition-colors hover:bg-[var(--rc-primary-tint)] disabled:opacity-60"
            >
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Test Dose Alert</span>
            </button>
          </div>
        </div>

        {/* Expandable Mobile Push (FCM) Device Pairing & Dispatch Panel */}
        {showMobilePushPanel && (
          <div className="space-y-3 border-t border-[var(--rc-hairline)] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--rc-ink)]">
                  Mobile Medication Push Alerts (Firebase Cloud Messaging)
                </h3>
                <p className="text-[13px] text-[var(--rc-body-muted)]">
                  Scheduled medication times sync to the server so registered mobile devices receive push notifications automatically—complementing on-screen web alerts.
                </p>
              </div>
              {isAuthenticated && isWebFcmConfigured() && (
                <button
                  type="button"
                  disabled={fcmBusy}
                  onClick={() => {
                    void handleEnableWebFcm();
                  }}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[var(--rc-primary)] bg-[var(--rc-canvas)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-primary)] transition-colors hover:bg-[var(--rc-primary-tint)] disabled:opacity-60"
                >
                  <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Register Browser FCM</span>
                </button>
              )}
            </div>

            {!isAuthenticated ? (
              <p className="rounded-[10px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] px-3.5 py-2.5 text-[13px] text-[var(--rc-body-muted)]">
                Sign in with your RenalCare account to pair mobile devices and deliver scheduled FCM medication push notifications.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusIndicator
                      status={fcmStatus?.fcmConfigured ? 'safe' : 'info'}
                      label={
                        fcmStatus?.fcmConfigured
                          ? 'FCM HTTP v1 active'
                          : 'Configure FCM .env keys for live push'
                      }
                    />
                    <span className="text-[var(--rc-body-muted)]">
                      · {fcmStatus?.devices.length ?? 0} paired{' '}
                      {(fcmStatus?.devices.length ?? 0) === 1 ? 'device' : 'devices'}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={fcmBusy}
                    onClick={() => {
                      void handleTriggerBinderTestPush();
                    }}
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-1.5 text-[12px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-primary-tint)] hover:text-[var(--rc-primary)] disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Test Binder Push</span>
                  </button>
                </div>

                {/* Scheduled Hemodialysis Push Reminders (FCM) */}
                <form
                  onSubmit={(e) => {
                    void handleSaveHdSchedule(e);
                  }}
                  className="space-y-3 rounded-[10px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-[14px] font-semibold text-[var(--rc-ink)]">
                        Scheduled Hemodialysis Push Reminders
                      </h4>
                      <p className="text-[12px] text-[var(--rc-body-muted)]">
                        Sends pre-session FCM reminders on your dialysis days ({fcmStatus?.dialysisSchedule?.modality ?? activeProfile.modality}).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setHdPushEnabled((prev) => !prev)}
                      aria-pressed={hdPushEnabled}
                      className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                        hdPushEnabled
                          ? 'bg-[var(--rc-primary)] text-[var(--rc-on-primary)]'
                          : 'border border-[var(--rc-border-strong)] bg-[var(--rc-surface-subtle)] text-[var(--rc-body-muted)]'
                      }`}
                    >
                      {hdPushEnabled ? 'HD Push On' : 'HD Push Paused'}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[12px] font-semibold text-[var(--rc-ink)]">
                      Dialysis Days
                    </span>
                    <div
                      role="group"
                      aria-label="Hemodialysis session weekdays"
                      className="flex flex-wrap gap-1.5"
                    >
                      {WEEKDAY_OPTIONS.map((opt) => {
                        const selected = hdWeekdays.includes(opt.dayIndex);
                        return (
                          <button
                            key={opt.dayIndex}
                            type="button"
                            onClick={() => handleToggleHdWeekday(opt.dayIndex)}
                            aria-pressed={selected}
                            className={`min-h-[36px] rounded-[8px] border px-2.5 text-[12px] font-semibold transition-colors ${
                              selected
                                ? 'border-[var(--rc-primary)] bg-[var(--rc-primary-tint)] text-[var(--rc-primary)]'
                                : 'border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
                            }`}
                          >
                            {opt.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-end">
                    <div className="sm:col-span-4">
                      <label
                        htmlFor="hd-session-time"
                        className="block text-[12px] font-semibold text-[var(--rc-ink)]"
                      >
                        Session Start Time
                      </label>
                      <input
                        id="hd-session-time"
                        type="text"
                        list="hd-session-time-presets"
                        value={hdSessionTime}
                        onChange={(e) => setHdSessionTime(e.target.value)}
                        placeholder="07:30 AM"
                        className="tabular-nums-strict mt-1 min-h-[40px] w-full rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-2.5 text-[13px] text-[var(--rc-ink)]"
                      />
                      <datalist id="hd-session-time-presets">
                        <option value="06:00 AM" />
                        <option value="07:30 AM" />
                        <option value="12:00 PM" />
                        <option value="05:30 PM" />
                        <option value="09:00 PM" />
                      </datalist>
                    </div>

                    <div className="sm:col-span-4">
                      <label
                        htmlFor="hd-lead-minutes"
                        className="block text-[12px] font-semibold text-[var(--rc-ink)]"
                      >
                        Notify Before Session
                      </label>
                      <select
                        id="hd-lead-minutes"
                        value={hdLeadMinutes}
                        onChange={(e) => setHdLeadMinutes(Number(e.target.value))}
                        className="mt-1 min-h-[40px] w-full rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-2.5 text-[13px] text-[var(--rc-ink)]"
                      >
                        <option value={0}>At session time (0 min)</option>
                        <option value={30}>30 minutes before</option>
                        <option value={60}>60 minutes before</option>
                        <option value={90}>90 minutes before</option>
                        <option value={120}>2 hours before</option>
                      </select>
                    </div>

                    <div className="flex flex-wrap gap-2 sm:col-span-4 sm:justify-end">
                      <button
                        type="submit"
                        disabled={fcmBusy}
                        className="inline-flex min-h-[40px] shrink-0 items-center justify-center whitespace-nowrap rounded-[8px] bg-[var(--rc-primary)] px-3 text-[13px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] disabled:opacity-60"
                      >
                        Save HD Schedule
                      </button>
                      <button
                        type="button"
                        disabled={fcmBusy}
                        onClick={() => {
                          void handleTestHdPush();
                        }}
                        className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[13px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)] disabled:opacity-60"
                      >
                        <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Test HD Push</span>
                      </button>
                    </div>
                  </div>
                </form>

                {/* Paired Devices List */}
                {fcmStatus && fcmStatus.devices.length > 0 && (
                  <ul className="divide-y divide-[var(--rc-divider-soft)] rounded-[10px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] px-3">
                    {fcmStatus.devices.map((dev) => (
                      <li
                        key={dev.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-[var(--rc-ink)]">
                            {dev.deviceLabel}{' '}
                            <span className="text-[12px] font-semibold uppercase text-[var(--rc-primary)]">
                              · {dev.platform}
                            </span>
                          </p>
                          <p className="tabular-nums-strict text-[12px] text-[var(--rc-text-subtle)]">
                            Token {dev.tokenPreview}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={fcmBusy}
                          onClick={() => {
                            void removeFcmDevice(dev.id);
                          }}
                          aria-label={`Remove ${dev.deviceLabel}`}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-[8px] px-2.5 text-[12px] font-semibold text-[var(--rc-body-muted)] hover:bg-[var(--rc-status-alert-bg)] hover:text-[var(--rc-status-alert)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Unpair</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Pair Device Form (Complements automatic pairing in the Mobile app) */}
                <form
                  onSubmit={(e) => {
                    void handlePairMobileToken(e);
                  }}
                  className="grid grid-cols-1 gap-2 rounded-[10px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] p-3 sm:grid-cols-12 sm:items-end"
                >
                  <div className="sm:col-span-3">
                    <label
                      htmlFor="fcm-platform"
                      className="block text-[12px] font-semibold text-[var(--rc-ink)]"
                    >
                      Platform
                    </label>
                    <select
                      id="fcm-platform"
                      value={pairPlatform}
                      onChange={(e) => setPairPlatform(e.target.value as FcmPlatform)}
                      className="mt-1 min-h-[40px] w-full rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-2.5 text-[13px] text-[var(--rc-ink)]"
                    >
                      <option value="android">Android (FCM)</option>
                      <option value="ios">iOS (FCM/APNs)</option>
                      <option value="web">Web Browser</option>
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor="fcm-label"
                      className="block text-[12px] font-semibold text-[var(--rc-ink)]"
                    >
                      Device Name
                    </label>
                    <input
                      id="fcm-label"
                      type="text"
                      value={pairDeviceLabel}
                      onChange={(e) => setPairDeviceLabel(e.target.value)}
                      placeholder="e.g., Pixel 8"
                      className="mt-1 min-h-[40px] w-full rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-2.5 text-[13px] text-[var(--rc-ink)]"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="fcm-token"
                      className="block text-[12px] font-semibold text-[var(--rc-ink)]"
                    >
                      FCM Device Token
                    </label>
                    <input
                      id="fcm-token"
                      type="text"
                      value={pairTokenInput}
                      onChange={(e) => setPairTokenInput(e.target.value)}
                      placeholder="Paste device push token (auto-paired in Mobile app)"
                      className="mt-1 min-h-[40px] w-full rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-2.5 text-[13px] text-[var(--rc-ink)]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={fcmBusy}
                      className="inline-flex min-h-[40px] w-full items-center justify-center rounded-[8px] bg-[var(--rc-primary)] px-3 text-[13px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] disabled:opacity-60"
                    >
                      Pair Device
                    </button>
                  </div>
                </form>

                {fcmStatus && fcmStatus.recentDispatches.length > 0 && (
                  <div className="rounded-[10px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] p-3">
                    <p className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                      Latest Push Alert (
                      {getDispatchCategoryLabel(fcmStatus.recentDispatches[0].category)}):{' '}
                      <span className="text-[var(--rc-ink)]">
                        {fcmStatus.recentDispatches[0].medName} (
                        {fcmStatus.recentDispatches[0].timeLabel})
                      </span>{' '}
                      — {fcmStatus.recentDispatches[0].detail}
                    </p>
                  </div>
                )}
              </>
            )}

            {fcmFeedbackMsg && (
              <p role="status" className="text-[13px] font-semibold text-[var(--rc-status-safe)]">
                {fcmFeedbackMsg}
              </p>
            )}
            {fcmErrorMsg && (
              <p role="alert" className="text-[13px] font-semibold text-[var(--rc-status-alert)]">
                {fcmErrorMsg}
              </p>
            )}
          </div>
        )}
      </div>

      {notificationStatusMsg && (
        <p
          role="status"
          className="mt-2 text-[13px] font-semibold text-[var(--rc-body-muted)]"
        >
          {notificationStatusMsg}
        </p>
      )}

      {/* Active Visual Due-Dose Notification Banner */}
      {alertsEnabled && (summary.dueNowAlerts.length > 0 || testAlertActive) && (
        <div
          role="alert"
          aria-live="assertive"
          className="mt-4 rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-status-caution-bg)] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusIndicator
              status="caution"
              label={
                summary.dueNowAlerts.length > 0
                  ? `Scheduled dose due (${summary.dueNowAlerts.length})`
                  : 'Test Medication Alert'
              }
            />
            {testAlertActive && (
              <button
                type="button"
                onClick={() => setTestAlertActive(false)}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-[8px] px-2.5 text-[13px] font-semibold text-[var(--rc-status-caution)] hover:bg-[var(--rc-canvas)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Close Preview</span>
              </button>
            )}
          </div>

          {summary.dueNowAlerts.length > 0 ? (
            <ul className="mt-3 divide-y divide-[var(--rc-hairline)]">
              {summary.dueNowAlerts.map((alert) => (
                <li
                  key={alert.alertKey}
                  className="flex flex-col justify-between gap-3 py-2.5 first:pt-1 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[15px] font-semibold text-[var(--rc-ink)]">
                        {alert.medName} ·{' '}
                        <span className="tabular-nums-strict">{alert.dose}</span>
                      </p>
                      {alert.isBinder && (
                        <span className="rounded-[6px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--rc-primary)]">
                          Phosphate Binder · With Meal
                        </span>
                      )}
                    </div>
                    <p className="tabular-nums-strict text-[13px] text-[var(--rc-body)]">
                      Scheduled {alert.timeLabel} — {alert.clinicalNote}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleMedicationDose(alert.medId, alert.timeLabel)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[8px] bg-[var(--rc-primary)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-on-primary)] hover:bg-[var(--rc-primary-hover)]"
                    >
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Mark Taken</span>
                    </button>
                    {isAuthenticated && (
                      <button
                        type="button"
                        disabled={fcmBusy}
                        onClick={() => {
                          void handleSendMobileAlert(alert);
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[var(--rc-primary)] bg-[var(--rc-canvas)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-primary)] hover:bg-[var(--rc-primary-tint)] disabled:opacity-60"
                      >
                        <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Push to Mobile</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleSnoozeAlert(alert.alertKey)}
                      className="inline-flex min-h-[40px] items-center whitespace-nowrap rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
                    >
                      Snooze 15m
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDismissAlert(alert.alertKey)}
                      className="inline-flex min-h-[40px] items-center whitespace-nowrap rounded-[8px] px-2.5 py-1.5 text-[13px] font-semibold text-[var(--rc-body-muted)] hover:bg-[var(--rc-canvas)]"
                    >
                      Dismiss
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2.5 text-[14px] text-[var(--rc-body)]">
              Preview alert active: scheduled doses appear here automatically when their time arrives, alongside a local browser notification when permitted.
            </p>
          )}
        </div>
      )}

      {/* Refill Reminder System Banner */}
      {refillAlerts.length > 0 && (
        <div
          role="region"
          aria-label="Prescription refill reminders"
          className="mt-4 rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Package
                className="h-4 w-4 shrink-0 text-[var(--rc-status-caution)]"
                aria-hidden="true"
              />
              <h3 className="text-[15px] font-semibold text-[var(--rc-ink)]">
                Refill Reminders ({refillAlerts.length})
              </h3>
            </div>
            <span className="text-[13px] text-[var(--rc-body-muted)]">
              Request renewal before supply runs out
            </span>
          </div>

          <ul className="mt-3 divide-y divide-[var(--rc-hairline)]">
            {refillAlerts.map(({ med, supply }) => (
              <li
                key={`refill-${med.id}`}
                className="flex flex-col justify-between gap-3 py-2.5 first:pt-1 last:pb-0 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[14px] font-semibold text-[var(--rc-ink)]">
                      {med.name} ·{' '}
                      <span className="tabular-nums-strict">{med.dose}</span>
                    </p>
                    <StatusIndicator
                      status={supply.status}
                      label={supply.statusLabel}
                    />
                  </div>
                  <p className="tabular-nums-strict text-[13px] text-[var(--rc-body-muted)]">
                    {supply.pillsRemaining}{' '}
                    {supply.pillsRemaining === 1 ? 'pill' : 'pills'} remaining ·{' '}
                    {supply.daysLeftLabel}
                    {med.pharmacyName ? ` · ${med.pharmacyName}` : ''}
                    {med.refillRequested && med.refillRequestedAt
                      ? ` · Requested ${med.refillRequestedAt}`
                      : ''}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {!med.refillRequested ? (
                    <button
                      type="button"
                      onClick={() => handleRequestRefill(med)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[8px] bg-[var(--rc-primary)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)]"
                    >
                      <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Request Pharmacy Refill</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleCompleteRefill(med)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[var(--rc-status-safe)] bg-[var(--rc-status-safe-bg)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-status-safe)] transition-colors hover:bg-[var(--rc-canvas)]"
                    >
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Mark Refill Received (+30)</span>
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {refillFeedback && (
            <p
              role="status"
              className="mt-2.5 border-t border-[var(--rc-hairline)] pt-2.5 text-[13px] font-semibold text-[var(--rc-status-info)]"
            >
              {refillFeedback}
            </p>
          )}
        </div>
      )}

      {/* Add Daily Medication Form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 space-y-4 border-t border-[var(--rc-divider-soft)] pt-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="med-name"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                Medication Name
              </label>
              <input
                id="med-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setFormError(null);
                }}
                placeholder="e.g., Sevelamer Carbonate"
                className="mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2 text-[15px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)]"
              />
            </div>

            <div>
              <label
                htmlFor="med-dose"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                Dose
              </label>
              <input
                id="med-dose"
                type="text"
                value={dose}
                onChange={(e) => {
                  setDose(e.target.value);
                  setFormError(null);
                }}
                placeholder="e.g., 800 mg or 1 tablet"
                className="mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2 text-[15px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="med-frequency"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                Recurring Schedule
              </label>
              <select
                id="med-frequency"
                value={frequency}
                onChange={(e) =>
                  handleFrequencyChange(
                    e.target.value as MedicationScheduleFrequency,
                  )
                }
                className="mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2 text-[15px] text-[var(--rc-ink)]"
              >
                {FREQUENCY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="med-times"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                Dose Times (comma-separated)
              </label>
              <input
                id="med-times"
                type="text"
                value={timesInput}
                onChange={(e) => setTimesInput(e.target.value)}
                placeholder="08:00 AM, 08:00 PM"
                className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2 text-[15px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="med-pills-remaining"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                Starting Pill Count
              </label>
              <input
                id="med-pills-remaining"
                type="number"
                min={0}
                max={500}
                value={initialPillsInput}
                onChange={(e) => setInitialPillsInput(e.target.value)}
                className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2 text-[15px] text-[var(--rc-ink)]"
              />
            </div>

            <div>
              <label
                htmlFor="med-refill-threshold"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                Refill Alert At (pills)
              </label>
              <input
                id="med-refill-threshold"
                type="number"
                min={1}
                max={90}
                value={refillThresholdInput}
                onChange={(e) => setRefillThresholdInput(e.target.value)}
                className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2 text-[15px] text-[var(--rc-ink)]"
              />
            </div>

            <div>
              <label
                htmlFor="med-pharmacy"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                Pharmacy Name (optional)
              </label>
              <input
                id="med-pharmacy"
                type="text"
                value={pharmacyInput}
                onChange={(e) => setPharmacyInput(e.target.value)}
                placeholder="e.g., Mercy Outpatient Pharmacy"
                className="mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2 text-[15px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="med-note"
              className="block text-[14px] font-semibold text-[var(--rc-ink)]"
            >
              Timing / Binder Note (optional)
            </label>
            <input
              id="med-note"
              type="text"
              value={clinicalNote}
              onChange={(e) => setClinicalNote(e.target.value)}
              placeholder="e.g., Take with meals or after dialysis session"
              className="mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2 text-[15px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[14px] font-semibold text-[var(--rc-ink)]">
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="h-4 w-4 accent-[var(--rc-primary)]"
              />
              <span>Enable recurring dosage reminders</span>
            </label>

            <button
              type="submit"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)]"
            >
              Save Medication
            </button>
          </div>

          {formError && (
            <p
              role="alert"
              className="text-[14px] font-semibold text-[var(--rc-status-alert)]"
            >
              {formError}
            </p>
          )}
        </form>
      )}

      {viewMode === 'calendar' ? (
        <div className="mt-5 border-t border-[var(--rc-divider-soft)] pt-5">
          <MedicationCalendar
            profile={activeProfile}
            medications={activeProfileMedications}
            onToggleDoseToday={toggleMedicationDose}
          />
        </div>
      ) : (
        <>
          {/* Upcoming Recurring Reminders Strip */}
          {summary.upcomingReminders.length > 0 && (
        <div
          aria-label="Upcoming recurring dosage reminders"
          className="mt-4 rounded-[12px] bg-[var(--rc-status-info-bg)] p-3.5"
        >
          <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--rc-status-info)]">
            <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Upcoming Recurring Reminders ({summary.upcomingReminders.length})
            </span>
          </div>

          <ul className="mt-2 divide-y divide-[var(--rc-hairline)]">
            {summary.upcomingReminders.map((rem) => (
              <li
                key={`${rem.medId}-${rem.timeLabel}`}
                className="flex flex-wrap items-center justify-between gap-3 py-2 first:pt-1 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-[var(--rc-ink)]">
                    {rem.medName} ·{' '}
                    <span className="tabular-nums-strict">{rem.dose}</span>
                  </p>
                  <p className="tabular-nums-strict text-[13px] text-[var(--rc-body-muted)]">
                    Due {rem.timeLabel} · {rem.frequency}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleMedicationDose(rem.medId, rem.timeLabel)}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] bg-[var(--rc-canvas)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-primary)] transition-colors hover:bg-[var(--rc-primary-tint)]"
                >
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Mark Taken</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Scheduled Medication List */}
      {activeProfileMedications.length === 0 ? (
        <p className="mt-4 border-t border-[var(--rc-divider-soft)] pt-4 text-[16px] text-[var(--rc-body-muted)]">
          No medications recorded for this sample profile yet. Use Add Medication above to input a daily dose.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-[var(--rc-divider-soft)] border-t border-[var(--rc-divider-soft)]">
          {activeProfileMedications.map((med) => {
            const takenCount = med.takenTimesToday.length;
            const totalCount = med.scheduledTimes.length;
            const allDone = totalCount > 0 && takenCount === totalCount;
            const supply = evaluateSupplyStatus(med);
            const isEditingSupply = editingSupplyId === med.id;
            const isBinder = isPhosphateBinderMed(med.name, med.frequency);

            return (
              <li key={med.id} className="space-y-3 py-4 first:pt-4 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[16px] font-semibold text-[var(--rc-ink)]">
                        {med.name}
                      </h3>
                      <span className="tabular-nums-strict text-[14px] font-semibold text-[var(--rc-primary)]">
                        {med.dose}
                      </span>
                      {isBinder && (
                        <span className="rounded-[6px] border border-[var(--rc-border-strong)] bg-[var(--rc-surface-subtle)] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--rc-primary)]">
                          Binder
                        </span>
                      )}
                    </div>
                    <p className="text-[14px] text-[var(--rc-body-muted)]">
                      {med.frequency} ·{' '}
                      <span className="tabular-nums-strict">
                        {takenCount}/{totalCount} taken today
                      </span>
                    </p>
                    <p className="text-[14px] text-[var(--rc-text-subtle)]">
                      {med.clinicalNote}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleMedicationReminder(med.id)}
                      aria-pressed={med.reminderEnabled}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[8px] px-2.5 py-1.5 text-[13px] font-semibold transition-colors ${
                        med.reminderEnabled
                          ? 'bg-[var(--rc-secondary-teal-tint)] text-[var(--rc-secondary-teal)]'
                          : 'bg-[var(--rc-surface-subtle)] text-[var(--rc-body-muted)]'
                      }`}
                    >
                      {med.reminderEnabled ? (
                        <Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <BellOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{med.reminderEnabled ? 'Reminders On' : 'Muted'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => removeMedication(med.id)}
                      aria-label={`Remove ${med.name}`}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[8px] text-[var(--rc-body-muted)] transition-colors hover:bg-[var(--rc-status-alert-bg)] hover:text-[var(--rc-status-alert)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Dose Check Slot Buttons */}
                <div
                  role="group"
                  aria-label={`Scheduled doses for ${med.name}`}
                  className="flex flex-wrap items-center gap-2"
                >
                  {med.scheduledTimes.map((timeSlot) => {
                    const taken = med.takenTimesToday.includes(timeSlot);
                    return (
                      <button
                        key={timeSlot}
                        type="button"
                        onClick={() => toggleMedicationDose(med.id, timeSlot)}
                        aria-pressed={taken}
                        className={`tabular-nums-strict inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[8px] border px-3 py-1.5 text-[14px] font-semibold transition-colors ${
                          taken
                            ? 'border-[var(--rc-status-safe)] bg-[var(--rc-status-safe-bg)] text-[var(--rc-status-safe)]'
                            : 'border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]'
                        }`}
                      >
                        {taken && (
                          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>{timeSlot}</span>
                      </button>
                    );
                  })}
                  {allDone && (
                    <span className="text-[13px] font-semibold text-[var(--rc-status-safe)]">
                      Completed for today
                    </span>
                  )}
                </div>

                {/* Pill Supply & Refill Reminder Row */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--rc-divider-soft)] pt-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-[13px]">
                    <span className="tabular-nums-strict font-semibold text-[var(--rc-ink)]">
                      {supply.pillsRemaining}{' '}
                      {supply.pillsRemaining === 1 ? 'pill' : 'pills'} left
                    </span>
                    <span aria-hidden="true" className="text-[var(--rc-text-subtle)]">
                      ·
                    </span>
                    <span className="tabular-nums-strict text-[var(--rc-body-muted)]">
                      {supply.daysLeftLabel}
                    </span>
                    {med.pharmacyName && (
                      <>
                        <span aria-hidden="true" className="text-[var(--rc-text-subtle)]">
                          ·
                        </span>
                        <span className="text-[var(--rc-body-muted)]">
                          {med.pharmacyName}
                        </span>
                      </>
                    )}
                    {supply.needsAction && (
                      <StatusIndicator
                        status={supply.status}
                        label={supply.statusLabel}
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateMedicationSupply(med.id, {
                          pillsRemaining: Math.max(0, supply.pillsRemaining - 1),
                        })
                      }
                      aria-label={`Decrease pill count for ${med.name}`}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateMedicationSupply(med.id, {
                          pillsRemaining: supply.pillsRemaining + 1,
                        })
                      }
                      aria-label={`Increase pill count for ${med.name}`}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        isEditingSupply
                          ? setEditingSupplyId(null)
                          : openSupplyEditor(med)
                      }
                      className="inline-flex min-h-[40px] items-center whitespace-nowrap rounded-[8px] px-2.5 py-1.5 text-[13px] font-semibold text-[var(--rc-body-muted)] hover:bg-[var(--rc-surface-subtle)] hover:text-[var(--rc-ink)]"
                    >
                      {isEditingSupply ? 'Cancel' : 'Edit Supply'}
                    </button>

                    {(supply.isLow || supply.isOut) && !med.refillRequested && (
                      <button
                        type="button"
                        onClick={() => handleRequestRefill(med)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[8px] bg-[var(--rc-primary-tint)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-primary)] hover:bg-[var(--rc-primary)] hover:text-[var(--rc-on-primary)]"
                      >
                        <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Request Refill</span>
                      </button>
                    )}

                    {med.refillRequested && (
                      <button
                        type="button"
                        onClick={() => handleCompleteRefill(med)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[8px] bg-[var(--rc-status-safe-bg)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-status-safe)] hover:bg-[var(--rc-canvas)]"
                      >
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Received (+30)</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Supply & Pharmacy Editor */}
                {isEditingSupply && (
                  <div className="grid grid-cols-1 gap-2.5 rounded-[12px] bg-[var(--rc-surface-subtle)] p-3 sm:grid-cols-4 sm:items-end">
                    <div>
                      <label
                        htmlFor={`supply-count-${med.id}`}
                        className="block text-[12px] font-semibold text-[var(--rc-ink)]"
                      >
                        Pills Left
                      </label>
                      <input
                        id={`supply-count-${med.id}`}
                        type="number"
                        min={0}
                        max={500}
                        value={editPillsValue}
                        onChange={(e) => setEditPillsValue(e.target.value)}
                        className="tabular-nums-strict mt-1 min-h-[40px] w-full rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-2.5 py-1.5 text-[14px] text-[var(--rc-ink)]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`supply-threshold-${med.id}`}
                        className="block text-[12px] font-semibold text-[var(--rc-ink)]"
                      >
                        Alert Threshold
                      </label>
                      <input
                        id={`supply-threshold-${med.id}`}
                        type="number"
                        min={1}
                        max={90}
                        value={editThresholdValue}
                        onChange={(e) => setEditThresholdValue(e.target.value)}
                        className="tabular-nums-strict mt-1 min-h-[40px] w-full rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-2.5 py-1.5 text-[14px] text-[var(--rc-ink)]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`supply-pharmacy-${med.id}`}
                        className="block text-[12px] font-semibold text-[var(--rc-ink)]"
                      >
                        Pharmacy
                      </label>
                      <input
                        id={`supply-pharmacy-${med.id}`}
                        type="text"
                        value={editPharmacyValue}
                        onChange={(e) => setEditPharmacyValue(e.target.value)}
                        placeholder="Pharmacy name"
                        className="mt-1 min-h-[40px] w-full rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-2.5 py-1.5 text-[14px] text-[var(--rc-ink)]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => saveSupplyEditor(med.id)}
                      className="inline-flex min-h-[40px] items-center justify-center whitespace-nowrap rounded-[8px] bg-[var(--rc-primary)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-on-primary)] hover:bg-[var(--rc-primary-hover)]"
                    >
                      Save Supply
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
        </>
      )}
    </section>
  );
};
