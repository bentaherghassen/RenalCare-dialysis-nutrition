import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import {
  MessagePayload,
  getMessaging,
  getToken,
  isSupported,
  onMessage,
} from 'firebase/messaging';

interface FirebaseWebEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId: string;
  appId: string;
}

function getFirebaseMessagingEnvConfig(): FirebaseWebEnvConfig | null {
  const apiKey = (
    import.meta.env.VITE_FIREBASE_API_KEY as string | undefined
  )?.trim();
  const authDomain = (
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined
  )?.trim();
  const projectId = (
    import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined
  )?.trim();
  const storageBucket = (
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined
  )?.trim();
  const messagingSenderId = (
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined
  )?.trim();
  const appId = (
    import.meta.env.VITE_FIREBASE_APP_ID as string | undefined
  )?.trim();

  if (!apiKey || !authDomain || !projectId || !messagingSenderId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    ...(storageBucket ? { storageBucket } : {}),
    messagingSenderId,
    appId,
  };
}

function getVapidKey(): string {
  return (
    (import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined)?.trim() || ''
  );
}

function getOrInitFirebaseApp(): FirebaseApp | null {
  const config = getFirebaseMessagingEnvConfig();
  if (!config) return null;
  return getApps().length > 0 ? getApp() : initializeApp(config);
}

export function isWebFcmConfigured(): boolean {
  return Boolean(getFirebaseMessagingEnvConfig() && getVapidKey());
}

export async function registerWebFcmToken(): Promise<string> {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator)
  ) {
    throw new Error('Web push notifications are not supported in this browser.');
  }

  const supported = await isSupported().catch(() => false);
  if (!supported) {
    throw new Error('Firebase Cloud Messaging is unavailable in this browser context.');
  }

  const app = getOrInitFirebaseApp();
  const vapidKey = getVapidKey();
  if (!app || !vapidKey) {
    throw new Error(
      'Web FCM credentials are not configured. Set VITE_FIREBASE_* and VITE_FIREBASE_VAPID_KEY in .env.',
    );
  }

  const permission = await window.Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Browser notification permission was not granted.');
  }

  const swRegistration = await navigator.serviceWorker.register(
    '/firebase-messaging-sw.js',
  );
  const messaging = getMessaging(app);
  const fcmToken = await getToken(messaging, {
    vapidKey,
    serviceWorkerRegistration: swRegistration,
  });

  if (!fcmToken) {
    throw new Error('Firebase did not issue a Web Push registration token.');
  }

  return fcmToken;
}

export function subscribeForegroundFcmMessages(
  onPayload: (payload: {
    title: string;
    body: string;
    data: Record<string, string>;
  }) => void,
): () => void {
  let active = true;
  let unsubscribeFn: (() => void) | null = null;

  void isSupported()
    .then((supported) => {
      if (!active || !supported) return;
      const app = getOrInitFirebaseApp();
      if (!app) return;
      const messaging = getMessaging(app);
      unsubscribeFn = onMessage(messaging, (msg: MessagePayload) => {
        const data = (msg.data ?? {}) as Record<string, string>;
        const isHd =
          data.type === 'hemodialysis_reminder' || data.category === 'hemodialysis';
        const isBinder = data.category === 'binder';
        const title =
          msg.notification?.title ||
          (isHd
            ? `Hemodialysis Reminder (${data.sessionTime || 'Upcoming'})`
            : data.medName
              ? isBinder
                ? `Phosphate Binder: ${data.medName}`
                : `Medication Reminder: ${data.medName}`
              : 'RenalCare Care Reminder');
        const body =
          msg.notification?.body ||
          (isHd
            ? `${data.scheduleLabel || 'Hemodialysis'} session at ${data.sessionTime || 'scheduled time'}.`
            : data.dose && data.timeLabel
              ? `${data.dose} scheduled at ${data.timeLabel}`
              : 'Scheduled reminder received.');
        onPayload({
          title,
          body,
          data,
        });
      });
    })
    .catch(() => {
      // Ignore unsupported foreground listener cleanly
    });

  return () => {
    active = false;
    unsubscribeFn?.();
  };
}
