import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import {
  FcmDialysisSchedule,
  FcmMedicationSchedule,
  FcmPlatform,
} from '../types/renal';

const DEFAULT_CHANNEL_ID =
  process.env.EXPO_PUBLIC_FCM_DEFAULT_CHANNEL_ID?.trim() ||
  'medication_reminders';

const DIALYSIS_CHANNEL_ID =
  process.env.EXPO_PUBLIC_FCM_DIALYSIS_CHANNEL_ID?.trim() ||
  'dialysis_reminders';

const BINDER_KEYWORD_REGEX =
  /\b(sevelamer|renvela|renagel|calcium acetate|phoslo|phoslyra|lanthanum|fosrenol|sucroferric|velphoro|ferric citrate|auryxia|tenapanor|xphozah|binder|phosphate|phosphorus|chélateur)\b/i;

export function isPhosphateBinderMed(medName: string, frequency?: string): boolean {
  if (frequency === 'With Every Meal') return true;
  return BINDER_KEYWORD_REGEX.test(medName);
}

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export interface FcmRegistrationOutcome {
  ok: boolean;
  token?: string;
  platform?: FcmPlatform;
  deviceLabel?: string;
  reason?: string;
}

export async function ensureAndroidMedicationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(DEFAULT_CHANNEL_ID, {
    name: 'Medication & Binder Reminders',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#005eb8',
    sound: 'default',
  });
  await Notifications.setNotificationChannelAsync(DIALYSIS_CHANNEL_ID, {
    name: 'Hemodialysis Session Reminders',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 300, 200, 300],
    lightColor: '#007f80',
    sound: 'default',
  });
}

export async function registerDeviceForFcmPush(): Promise<FcmRegistrationOutcome> {
  if (Platform.OS === 'web') {
    return {
      ok: false,
      reason: 'Use the web application to register browser FCM push notifications.',
    };
  }

  await ensureAndroidMedicationChannel();

  const existingPerms = await Notifications.getPermissionsAsync();
  let status = existingPerms.status;

  if (status !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
      },
    });
    status = requested.status;
  }

  if (status !== 'granted') {
    return {
      ok: false,
      reason: 'Notification permission was denied in system settings.',
    };
  }

  if (!Device.isDevice) {
    return {
      ok: false,
      reason:
        'Remote FCM tokens require a physical Android or iOS device. On-device scheduled medication reminders remain active.',
    };
  }

  try {
    const tokenResult = await Notifications.getDevicePushTokenAsync();
    const rawToken =
      typeof tokenResult.data === 'string'
        ? tokenResult.data.trim()
        : String(tokenResult.data ?? '').trim();

    if (!rawToken || rawToken.length < 16) {
      return {
        ok: false,
        reason: 'Device returned an empty or invalid push token.',
      };
    }

    const platform: FcmPlatform = Platform.OS === 'ios' ? 'ios' : 'android';
    const deviceName = Device.deviceName || Device.modelName || 'Mobile Device';
    const deviceLabel = `${deviceName} (${platform === 'ios' ? 'iOS' : 'Android'})`;

    return {
      ok: true,
      token: rawToken,
      platform,
      deviceLabel,
    };
  } catch (err) {
    return {
      ok: false,
      reason:
        err instanceof Error
          ? err.message
          : 'Unable to retrieve native FCM device token.',
    };
  }
}

function parseTimeLabelToHourMinute(
  label: string,
): { hour: number; minute: number } | null {
  const match = label.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem = match[3]?.toUpperCase();

  if (Number.isNaN(hour) || Number.isNaN(minute) || minute < 0 || minute > 59) {
    return null;
  }
  if (meridiem === 'AM') {
    if (hour === 12) hour = 0;
  } else if (meridiem === 'PM') {
    if (hour < 12) hour += 12;
  }
  if (hour < 0 || hour > 23) return null;
  return { hour, minute };
}

export async function syncLocalMedicationReminders(
  medications: FcmMedicationSchedule[],
  dialysisSchedule?: FcmDialysisSchedule | null,
): Promise<number> {
  if (Platform.OS === 'web') return 0;

  try {
    const perms = await Notifications.getPermissionsAsync();
    if (perms.status !== 'granted') return 0;

    await ensureAndroidMedicationChannel();
    await Notifications.cancelAllScheduledNotificationsAsync();

    let scheduledCount = 0;
    for (const med of medications) {
      if (!med.reminderEnabled) continue;
      const isBinder = isPhosphateBinderMed(med.medName, med.frequency);
      for (const timeLabel of med.scheduledTimes) {
        const parsed = parseTimeLabelToHourMinute(timeLabel);
        if (!parsed) continue;

        const title = isBinder
          ? `Phosphate Binder Reminder: ${med.medName}`
          : `Medication Reminder: ${med.medName}`;
        const body = isBinder
          ? `With your meal: take ${med.dose} (${timeLabel}).${med.clinicalNote ? ` ${med.clinicalNote}` : ''}`
          : `${med.dose} scheduled for ${timeLabel}.${med.clinicalNote ? ` ${med.clinicalNote}` : ''}`;

        await Notifications.scheduleNotificationAsync({
          content: {
            title,
            body,
            sound: 'default',
            data: {
              type: 'medication_reminder',
              category: isBinder ? 'binder' : 'medication',
              medId: med.medId,
              profileId: med.profileId,
              timeLabel,
            },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: parsed.hour,
            minute: parsed.minute,
            channelId: Platform.OS === 'android' ? DEFAULT_CHANNEL_ID : undefined,
          },
        });
        scheduledCount += 1;
      }
    }

    if (dialysisSchedule && dialysisSchedule.enabled) {
      const parsedSession = parseTimeLabelToHourMinute(dialysisSchedule.sessionTime);
      if (parsedSession) {
        const sessionMinutes = parsedSession.hour * 60 + parsedSession.minute;
        const leadMinutes = Math.max(0, Math.min(360, dialysisSchedule.leadMinutes || 0));
        let targetMinutes = sessionMinutes - leadMinutes;
        let dayShift = 0;
        while (targetMinutes < 0) {
          targetMinutes += 1440;
          dayShift -= 1;
        }
        const reminderHour = Math.floor(targetMinutes / 60);
        const reminderMinute = targetMinutes % 60;
        const leadPhrase =
          leadMinutes > 0
            ? `Starts in ${leadMinutes} min (${dialysisSchedule.sessionTime})`
            : `Scheduled at ${dialysisSchedule.sessionTime}`;

        for (const weekday of dialysisSchedule.weekdays) {
          if (weekday < 0 || weekday > 6) continue;
          const shiftedJsWeekday = (weekday + dayShift + 7) % 7;
          // Expo WEEKLY trigger uses 1 = Sunday .. 7 = Saturday
          const expoWeekday = shiftedJsWeekday + 1;

          await Notifications.scheduleNotificationAsync({
            content: {
              title: `Hemodialysis Session Reminder (${dialysisSchedule.sessionTime})`,
              body: `${leadPhrase}. Access: ${dialysisSchedule.accessType || 'AV Fistula'}.`,
              sound: 'default',
              data: {
                type: 'hemodialysis_reminder',
                category: 'hemodialysis',
                profileId: dialysisSchedule.profileId,
                timeLabel: dialysisSchedule.sessionTime,
              },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
              weekday: expoWeekday,
              hour: reminderHour,
              minute: reminderMinute,
              channelId: Platform.OS === 'android' ? DIALYSIS_CHANNEL_ID : undefined,
            },
          });
          scheduledCount += 1;
        }
      }
    }

    return scheduledCount;
  } catch {
    return 0;
  }
}

export interface MedicationNotificationTapPayload {
  medId?: string;
  profileId?: string;
  timeLabel?: string;
}

export function addNotificationListeners(
  onMedicationTap: (payload: MedicationNotificationTapPayload) => void,
): () => void {
  if (Platform.OS === 'web') {
    return () => {};
  }

  const responseSub = Notifications.addNotificationResponseReceivedListener(
    (response) => {
      const rawData = (response.notification.request.content.data ?? {}) as Record<
        string,
        unknown
      >;
      onMedicationTap({
        medId: typeof rawData.medId === 'string' ? rawData.medId : undefined,
        profileId:
          typeof rawData.profileId === 'string' ? rawData.profileId : undefined,
        timeLabel:
          typeof rawData.timeLabel === 'string' ? rawData.timeLabel : undefined,
      });
    },
  );

  return () => {
    responseSub.remove();
  };
}
