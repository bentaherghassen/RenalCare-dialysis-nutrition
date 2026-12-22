/* eslint-disable no-restricted-globals */
// RenalCare Web Push / FCM Service Worker
// Receives Web Push notifications dispatched by Firebase Cloud Messaging HTTP v1
// (hemodialysis session reminders, phosphate binder meal alerts, and daily medications)
// without embedding any Firebase credentials in static public files.

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = {
      notification: {
        title: 'RenalCare Care Reminder',
        body: event.data.text(),
      },
    };
  }

  const notification = payload.notification || {};
  const data = payload.data || {};
  const isHemodialysis =
    data.type === 'hemodialysis_reminder' || data.category === 'hemodialysis';
  const isBinder = data.category === 'binder';

  const title =
    notification.title ||
    (isHemodialysis
      ? `Hemodialysis Reminder (${data.sessionTime || 'Upcoming Session'})`
      : data.medName
        ? isBinder
          ? `Phosphate Binder Reminder: ${data.medName}`
          : `Medication Reminder: ${data.medName}`
        : 'RenalCare Care Reminder');

  const body =
    notification.body ||
    (isHemodialysis
      ? `${data.scheduleLabel || 'Dialysis'} session scheduled at ${data.sessionTime || 'today'}. Log morning weight & check access.`
      : data.dose && data.timeLabel
        ? isBinder
          ? `${data.dose} with your ${data.timeLabel} meal to bind dietary phosphorus.`
          : `${data.dose} scheduled at ${data.timeLabel}`
        : 'Open RenalCare to review your scheduled care task.');

  const tag =
    notification.tag ||
    (isHemodialysis
      ? `renalcare-hd-${data.profileId || 'default'}-${data.sessionTime || 'session'}`
      : data.medId && data.timeLabel
        ? `renalcare-med-${data.medId}-${data.timeLabel}`
        : 'renalcare-care-reminder');

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      renotify: true,
      requireInteraction: true,
      data,
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = '/';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            client.postMessage({
              type: 'RENALCARE_FCM_NOTIFICATION_CLICK',
              data: event.notification.data || {},
            });
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      }),
  );
});
