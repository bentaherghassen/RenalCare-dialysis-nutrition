import { logger } from '../../shared/logger.ts';
import crypto from 'crypto';
import {
  type FcmServiceAccountConfig,
  getFcmServiceAccountConfig,
} from '../../config/env.ts';
import {
  db,
  type DbFcmDeviceRow,
  type DbFcmDialysisScheduleRow,
  type DbFcmDispatchLogRow,
  type DbFcmMedicationRow,
} from '../../db/sqlite.ts';
import {
  computeLocalClock,
  getProfileDialysisWeekdays,
  parseSlotTimeToMinutes,
  sanitizeText,
  verifyProfileOwnership,
} from '../../shared/sanitize.ts';

let fcmAccessTokenCache: {
  token: string;
  expiresAt: number;
  cacheKey: string;
} | null = null;

export function isPhosphateBinderMed(
  medName: string,
  clinicalNote: string = '',
  frequency: string = '',
): boolean {
  if (frequency.trim().toLowerCase() === 'with every meal') return true;
  const hay = `${medName} ${clinicalNote} ${frequency}`.toLowerCase();
  return /\b(sevelamer|renvela|renagel|calcium acetate|phoslo|phoslyra|lanthanum|fosrenol|sucroferric|velphoro|ferric citrate|auryxia|tenapanor|xphozah|binder|phosphate|phosphorus|ch[eé]lateur)\b/i.test(
    hay,
  );
}

export async function getFcmAccessToken(cfg: FcmServiceAccountConfig): Promise<string> {
  const cacheKey = `${cfg.projectId}:${cfg.clientEmail}`;
  if (
    fcmAccessTokenCache &&
    fcmAccessTokenCache.cacheKey === cacheKey &&
    fcmAccessTokenCache.expiresAt > Date.now()
  ) {
    return fcmAccessTokenCache.token;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const header = Buffer.from(
    JSON.stringify({ alg: 'RS256', typ: 'JWT' }),
    'utf8',
  ).toString('base64url');
  const claims = Buffer.from(
    JSON.stringify({
      iss: cfg.clientEmail,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSec,
      exp: nowSec + 3600,
    }),
    'utf8',
  ).toString('base64url');

  const unsignedJwt = `${header}.${claims}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsignedJwt);
  signer.end();
  const signature = signer.sign(cfg.privateKey).toString('base64url');
  const assertion = `${unsignedJwt}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => '');
    throw new Error(
      `Google OAuth token exchange for FCM failed (${tokenRes.status}): ${errText.slice(0, 200)}`,
    );
  }

  const tokenData = (await tokenRes.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!tokenData.access_token) {
    throw new Error('Google OAuth token exchange did not return an access_token.');
  }

  const ttlMs = Math.max(60, (tokenData.expires_in ?? 3600) - 120) * 1000;
  fcmAccessTokenCache = {
    token: tokenData.access_token,
    expiresAt: Date.now() + ttlMs,
    cacheKey,
  };
  return tokenData.access_token;
}

export function toPublicFcmDevice(row: DbFcmDeviceRow) {
  const token = row.token || '';
  const tokenPreview =
    token.length > 18
      ? `${token.slice(0, 10)}...${token.slice(-6)}`
      : `${token.slice(0, 4)}...`;
  return {
    id: row.id,
    profileId: row.profile_id,
    platform: row.platform,
    deviceLabel: row.device_label,
    tokenPreview,
    enabled: Boolean(row.enabled),
    lastSeenAt: row.last_seen_at,
    createdAt: row.created_at,
  };
}

export function toPublicFcmDispatchLog(row: DbFcmDispatchLogRow) {
  return {
    id: row.id,
    profileId: row.profile_id,
    medId: row.med_id,
    medName: row.med_name,
    timeLabel: row.time_label,
    status: row.status,
    sentCount: row.sent_count,
    targetCount: row.target_count,
    detail: row.detail,
    category: row.category || 'medication',
    createdAt: row.created_at,
  };
}

export function toPublicFcmMedication(row: DbFcmMedicationRow) {
  let scheduledTimes: string[] = [];
  let takenTimesToday: string[] = [];
  try {
    scheduledTimes = JSON.parse(row.scheduled_times_json) as string[];
  } catch {
    scheduledTimes = [];
  }
  try {
    takenTimesToday = JSON.parse(row.taken_times_today_json) as string[];
  } catch {
    takenTimesToday = [];
  }
  return {
    id: row.id,
    profileId: row.profile_id,
    medId: row.med_id,
    medName: row.med_name,
    dose: row.dose,
    frequency: row.frequency,
    scheduledTimes: Array.isArray(scheduledTimes) ? scheduledTimes : [],
    takenTimesToday: Array.isArray(takenTimesToday) ? takenTimesToday : [],
    takenDate: row.taken_date,
    timezoneOffsetMin: row.timezone_offset_min,
    reminderEnabled: Boolean(row.reminder_enabled),
    clinicalNote: row.clinical_note,
    isBinder: isPhosphateBinderMed(row.med_name, row.clinical_note, row.frequency),
    updatedAt: row.updated_at,
  };
}

export function toPublicFcmDialysisSchedule(row: DbFcmDialysisScheduleRow) {
  let weekdays: number[] = [1, 3, 5];
  try {
    const parsed = JSON.parse(row.weekdays_json) as unknown[];
    if (Array.isArray(parsed)) {
      weekdays = parsed
        .map((n) => Number(n))
        .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
    }
  } catch {
    weekdays = [1, 3, 5];
  }
  return {
    id: row.id,
    profileId: row.profile_id,
    enabled: Boolean(row.enabled),
    modality: row.modality,
    scheduleLabel: row.schedule_label,
    weekdays,
    sessionTime: row.session_time,
    leadMinutes: row.lead_minutes,
    timezoneOffsetMin: row.timezone_offset_min,
    dryWeightKg: row.dry_weight_kg,
    accessType: row.access_type,
    updatedAt: row.updated_at,
  };
}

function readProfileDialysisMetadata(accountId: string, profileId: string) {
  const profileRow = db
    .prepare('SELECT profile_json FROM care_profiles WHERE id = ? AND account_id = ?')
    .get(profileId, accountId) as { profile_json: string } | undefined;

  let modality = 'HD';
  let scheduleLabel = 'Mon / Wed / Fri';
  let dryWeightKg: number | null = null;
  let accessType = 'AV Fistula';
  let sessionTime = '07:30 AM';

  if (profileRow) {
    try {
      const parsed = JSON.parse(profileRow.profile_json) as {
        modality?: string;
        modalityLabel?: string;
        dryWeightKg?: number | null;
        demographics?: { vascularAccess?: string };
      };
      modality = parsed.modality || 'HD';
      const label = parsed.modalityLabel || '';
      if (/Tue\s*\/\s*Thu\s*\/\s*Sat/i.test(label)) {
        scheduleLabel = 'Tue / Thu / Sat';
      } else if (/Nocturnal/i.test(label)) {
        scheduleLabel = 'Nocturnal HD · 3x/wk';
        sessionTime = '09:00 PM';
      } else if (/Home HD/i.test(label)) {
        scheduleLabel = 'Home HD · 4-5x/wk';
      } else if (/APD|CAPD/i.test(label)) {
        scheduleLabel = 'Daily APD / CAPD';
        sessionTime = '09:30 PM';
      }
      dryWeightKg = typeof parsed.dryWeightKg === 'number' ? parsed.dryWeightKg : null;
      accessType = parsed.demographics?.vascularAccess || accessType;
    } catch {
      // Ignore profile parse error
    }
  }

  let weekdays = Array.from(getProfileDialysisWeekdays(accountId, profileId)).sort(
    (a, b) => a - b,
  );
  if (/Home HD/i.test(scheduleLabel)) {
    weekdays = [1, 2, 4, 5];
  } else if (/APD|CAPD/i.test(scheduleLabel)) {
    weekdays = [0, 1, 2, 3, 4, 5, 6];
  }

  return {
    modality,
    scheduleLabel,
    weekdays,
    sessionTime,
    dryWeightKg,
    accessType,
  };
}

export function ensureDialysisScheduleForProfile(
  accountId: string,
  profileId: string,
  timezoneOffsetMin: number = 0,
): DbFcmDialysisScheduleRow | null {
  if (!profileId || profileId === '__no_profile__' || profileId === 'default') {
    return null;
  }

  const existing = db
    .prepare(
      `SELECT id, account_id, profile_id, enabled, modality, schedule_label, weekdays_json, session_time, lead_minutes, timezone_offset_min, dry_weight_kg, access_type, updated_at
       FROM fcm_dialysis_schedules
       WHERE account_id = ? AND profile_id = ?`,
    )
    .get(accountId, profileId) as unknown as DbFcmDialysisScheduleRow | undefined;

  if (existing) {
    return existing;
  }

  if (!verifyProfileOwnership(accountId, profileId)) {
    return null;
  }

  const meta = readProfileDialysisMetadata(accountId, profileId);
  const nowIso = new Date().toISOString();
  const id = `fcmhd-${crypto.randomUUID().slice(0, 10)}`;
  const enabled = meta.modality === 'HD' || meta.modality === 'PD' ? 1 : 0;

  db.prepare(
    `INSERT OR IGNORE INTO fcm_dialysis_schedules
     (id, account_id, profile_id, enabled, modality, schedule_label, weekdays_json, session_time, lead_minutes, timezone_offset_min, dry_weight_kg, access_type, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 60, ?, ?, ?, ?)`,
  ).run(
    id,
    accountId,
    profileId,
    enabled,
    meta.modality,
    meta.scheduleLabel,
    JSON.stringify(meta.weekdays),
    meta.sessionTime,
    Math.max(-840, Math.min(840, Math.round(timezoneOffsetMin || 0))),
    meta.dryWeightKg,
    meta.accessType,
    nowIso,
  );

  return (
    (db
      .prepare(
        `SELECT id, account_id, profile_id, enabled, modality, schedule_label, weekdays_json, session_time, lead_minutes, timezone_offset_min, dry_weight_kg, access_type, updated_at
         FROM fcm_dialysis_schedules
         WHERE account_id = ? AND profile_id = ?`,
      )
      .get(accountId, profileId) as unknown as DbFcmDialysisScheduleRow | undefined) ?? null
  );
}

export function upsertDialysisSchedule(
  accountId: string,
  profileId: string,
  payload: {
    enabled?: boolean;
    weekdays?: number[];
    sessionTime?: string;
    leadMinutes?: number;
    timezoneOffsetMin?: number;
  },
): DbFcmDialysisScheduleRow | null {
  if (!verifyProfileOwnership(accountId, profileId)) {
    return null;
  }
  const existing = ensureDialysisScheduleForProfile(
    accountId,
    profileId,
    payload.timezoneOffsetMin ?? 0,
  );
  if (!existing) return null;

  const enabled = payload.enabled !== undefined ? (payload.enabled ? 1 : 0) : existing.enabled;
  const sessionTimeInput = sanitizeText(payload.sessionTime, 24);
  const sessionTime =
    sessionTimeInput && parseSlotTimeToMinutes(sessionTimeInput) !== null
      ? sessionTimeInput
      : existing.session_time;

  let weekdaysJson = existing.weekdays_json;
  if (Array.isArray(payload.weekdays)) {
    const cleaned = Array.from(
      new Set(
        payload.weekdays
          .map((d) => Number(d))
          .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6),
      ),
    ).sort((a, b) => a - b);
    weekdaysJson = JSON.stringify(cleaned);
  }

  const leadMinutes =
    payload.leadMinutes !== undefined
      ? Math.max(0, Math.min(240, Math.round(Number(payload.leadMinutes) || 0)))
      : existing.lead_minutes;

  const timezoneOffsetMin =
    payload.timezoneOffsetMin !== undefined
      ? Math.max(-840, Math.min(840, Math.round(Number(payload.timezoneOffsetMin) || 0)))
      : existing.timezone_offset_min;

  const meta = readProfileDialysisMetadata(accountId, profileId);
  const nowIso = new Date().toISOString();

  db.prepare(
    `UPDATE fcm_dialysis_schedules
     SET enabled = ?, modality = ?, schedule_label = ?, weekdays_json = ?, session_time = ?,
         lead_minutes = ?, timezone_offset_min = ?, dry_weight_kg = ?, access_type = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    enabled,
    meta.modality,
    meta.scheduleLabel,
    weekdaysJson,
    sessionTime,
    leadMinutes,
    timezoneOffsetMin,
    meta.dryWeightKg,
    meta.accessType,
    nowIso,
    existing.id,
  );

  return (
    (db
      .prepare(
        `SELECT id, account_id, profile_id, enabled, modality, schedule_label, weekdays_json, session_time, lead_minutes, timezone_offset_min, dry_weight_kg, access_type, updated_at
         FROM fcm_dialysis_schedules
         WHERE id = ?`,
      )
      .get(existing.id) as unknown as DbFcmDialysisScheduleRow | undefined) ?? null
  );
}

export function listAccountFcmState(accountId: string, profileId?: string) {
  const deviceRows = db
    .prepare(
      'SELECT id, account_id, profile_id, token, platform, device_label, enabled, last_seen_at, created_at FROM fcm_device_tokens WHERE account_id = ? AND enabled = 1 ORDER BY last_seen_at DESC',
    )
    .all(accountId) as unknown as DbFcmDeviceRow[];

  const logRows = db
    .prepare(
      'SELECT id, account_id, profile_id, med_id, med_name, time_label, dedupe_key, status, sent_count, target_count, detail, category, created_at FROM fcm_dispatch_logs WHERE account_id = ? ORDER BY created_at DESC LIMIT 15',
    )
    .all(accountId) as unknown as DbFcmDispatchLogRow[];

  const medRows = db
    .prepare(
      'SELECT id, account_id, profile_id, med_id, med_name, dose, frequency, scheduled_times_json, taken_times_today_json, taken_date, timezone_offset_min, reminder_enabled, clinical_note, updated_at FROM fcm_medication_schedules WHERE account_id = ? ORDER BY updated_at DESC',
    )
    .all(accountId) as unknown as DbFcmMedicationRow[];

  let dialysisRow: DbFcmDialysisScheduleRow | null = null;
  if (profileId && profileId !== '__no_profile__' && profileId !== 'default') {
    dialysisRow = ensureDialysisScheduleForProfile(accountId, profileId);
  }
  if (!dialysisRow) {
    dialysisRow =
      (db
        .prepare(
          `SELECT id, account_id, profile_id, enabled, modality, schedule_label, weekdays_json, session_time, lead_minutes, timezone_offset_min, dry_weight_kg, access_type, updated_at
           FROM fcm_dialysis_schedules
           WHERE account_id = ?
           ORDER BY updated_at DESC
           LIMIT 1`,
        )
        .get(accountId) as unknown as DbFcmDialysisScheduleRow | undefined) ?? null;
  }

  const fcmCfg = getFcmServiceAccountConfig();
  const projectIdConfigured = Boolean(
    (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '').trim(),
  );

  return {
    fcmConfigured: Boolean(fcmCfg),
    projectIdConfigured,
    devices: deviceRows.map(toPublicFcmDevice),
    recentDispatches: logRows.map(toPublicFcmDispatchLog),
    medications: medRows.map(toPublicFcmMedication),
    dialysisSchedule: dialysisRow ? toPublicFcmDialysisSchedule(dialysisRow) : null,
  };
}

async function deliverFcmMessageBatch(params: {
  accountId: string;
  profileId: string;
  medId: string;
  medName: string;
  timeLabel: string;
  category: 'medication' | 'binder' | 'hemodialysis';
  dedupeKey?: string;
  targetScope?: 'mobile' | 'all';
  title: string;
  body: string;
  channelId: 'medication_reminders' | 'dialysis_reminders';
  webTag: string;
  dataFields: Record<string, string>;
}): Promise<{
  ok: boolean;
  fcmConfigured: boolean;
  sentCount: number;
  targetCount: number;
  logEntry: ReturnType<typeof toPublicFcmDispatchLog>;
}> {
  const scope = params.targetScope === 'mobile' ? 'mobile' : 'all';
  const allDevices = db
    .prepare(
      'SELECT id, account_id, profile_id, token, platform, device_label, enabled, last_seen_at, created_at FROM fcm_device_tokens WHERE account_id = ? AND enabled = 1',
    )
    .all(params.accountId) as unknown as DbFcmDeviceRow[];

  const targets =
    scope === 'mobile'
      ? allDevices.filter((d) => d.platform === 'android' || d.platform === 'ios')
      : allDevices;

  const nowIso = new Date().toISOString();
  const dedupeKey = (params.dedupeKey || '').trim();
  const logId = `fcmlog-${crypto.randomUUID().slice(0, 12)}`;
  const cfg = getFcmServiceAccountConfig();

  const insertLog = (
    status: DbFcmDispatchLogRow['status'],
    sentCount: number,
    targetCount: number,
    detail: string,
  ): DbFcmDispatchLogRow => {
    const row: DbFcmDispatchLogRow = {
      id: logId,
      account_id: params.accountId,
      profile_id: params.profileId,
      med_id: params.medId,
      med_name: params.medName,
      time_label: params.timeLabel,
      dedupe_key: dedupeKey,
      status,
      sent_count: sentCount,
      target_count: targetCount,
      detail,
      category: params.category,
      created_at: nowIso,
    };
    db.prepare(
      `INSERT INTO fcm_dispatch_logs
       (id, account_id, profile_id, med_id, med_name, time_label, dedupe_key, status, sent_count, target_count, detail, category, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      row.id,
      row.account_id,
      row.profile_id,
      row.med_id,
      row.med_name,
      row.time_label,
      row.dedupe_key,
      row.status,
      row.sent_count,
      row.target_count,
      row.detail,
      params.category,
      row.created_at,
    );
    return row;
  };

  if (targets.length === 0) {
    const row = insertLog(
      'skipped',
      0,
      0,
      'No enabled mobile or web FCM device tokens registered for this account yet.',
    );
    return {
      ok: false,
      fcmConfigured: Boolean(cfg),
      sentCount: 0,
      targetCount: 0,
      logEntry: toPublicFcmDispatchLog(row),
    };
  }

  if (!cfg) {
    const row = insertLog(
      'skipped',
      0,
      targets.length,
      `Queued for ${targets.length} registered device(s); configure FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY in .env to deliver live FCM pushes.`,
    );
    return {
      ok: false,
      fcmConfigured: false,
      sentCount: 0,
      targetCount: targets.length,
      logEntry: toPublicFcmDispatchLog(row),
    };
  }

  let accessToken: string;
  try {
    accessToken = await getFcmAccessToken(cfg);
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : 'Unable to authenticate with FCM.';
    const row = insertLog('failed', 0, targets.length, errMsg);
    return {
      ok: false,
      fcmConfigured: true,
      sentCount: 0,
      targetCount: targets.length,
      logEntry: toPublicFcmDispatchLog(row),
    };
  }

  let sentCount = 0;
  const errors: string[] = [];

  for (const device of targets) {
    const endpoint = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/messages:send`;
    const fcmPayload = {
      message: {
        token: device.token,
        notification: {
          title: params.title,
          body: params.body.slice(0, 240),
        },
        data: params.dataFields,
        android: {
          priority: 'HIGH',
          notification: {
            channel_id: params.channelId,
            sound: 'default',
          },
        },
        apns: {
          headers: {
            'apns-priority': '10',
          },
          payload: {
            aps: {
              sound: 'default',
              badge: 1,
            },
          },
        },
        webpush: {
          headers: {
            Urgency: 'high',
          },
          notification: {
            title: params.title,
            body: params.body.slice(0, 240),
            tag: params.webTag,
            requireInteraction: true,
          },
        },
      },
    };

    try {
      const fcmRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(fcmPayload),
      });

      if (fcmRes.ok) {
        sentCount += 1;
      } else {
        const errBody = (await fcmRes.json().catch(() => ({}))) as {
          error?: { message?: string; status?: string };
        };
        const statusCode = errBody.error?.status || String(fcmRes.status);
        const msg = errBody.error?.message || `HTTP ${fcmRes.status}`;
        errors.push(`${device.device_label} (${device.platform}): ${msg}`);

        if (fcmRes.status === 404 || statusCode === 'UNREGISTERED' || statusCode === 'NOT_FOUND') {
          db.prepare('UPDATE fcm_device_tokens SET enabled = 0 WHERE id = ?').run(device.id);
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Network error';
      errors.push(`${device.device_label} (${device.platform}): ${msg}`);
    }
  }

  const finalStatus: DbFcmDispatchLogRow['status'] =
    sentCount === targets.length
      ? 'sent'
      : sentCount > 0
        ? 'partial'
        : 'failed';
  const detail =
    sentCount === targets.length
      ? `Delivered FCM push to ${sentCount} device(s).`
      : `Delivered to ${sentCount}/${targets.length} device(s). ${errors.join(' | ')}`.slice(0, 320);

  const row = insertLog(finalStatus, sentCount, targets.length, detail);
  return {
    ok: sentCount > 0,
    fcmConfigured: true,
    sentCount,
    targetCount: targets.length,
    logEntry: toPublicFcmDispatchLog(row),
  };
}

export async function dispatchFcmMedicationNotification(params: {
  accountId: string;
  profileId: string;
  medId: string;
  medName: string;
  dose: string;
  timeLabel: string;
  clinicalNote: string;
  frequency?: string;
  targetScope?: 'mobile' | 'all';
  dedupeKey?: string;
}) {
  const isBinder = isPhosphateBinderMed(
    params.medName,
    params.clinicalNote,
    params.frequency || '',
  );
  const category: 'binder' | 'medication' = isBinder ? 'binder' : 'medication';
  const title = isBinder
    ? `Phosphate Binder Reminder: ${params.medName}`
    : `Medication Reminder: ${params.medName}`;
  const body = isBinder
    ? params.clinicalNote
      ? `${params.dose} with your ${params.timeLabel} meal — ${params.clinicalNote}`
      : `Take ${params.dose} with food at ${params.timeLabel} to bind dietary phosphorus.`
    : params.clinicalNote
      ? `${params.dose} at ${params.timeLabel} — ${params.clinicalNote}`
      : `${params.dose} scheduled for ${params.timeLabel}. Open RenalCare to mark taken.`;

  return deliverFcmMessageBatch({
    accountId: params.accountId,
    profileId: params.profileId,
    medId: params.medId,
    medName: params.medName,
    timeLabel: params.timeLabel,
    category,
    dedupeKey: params.dedupeKey,
    targetScope: params.targetScope,
    title,
    body,
    channelId: 'medication_reminders',
    webTag: `renalcare-med-${params.medId}-${params.timeLabel}`,
    dataFields: {
      type: 'medication_reminder',
      category,
      profileId: params.profileId,
      medId: params.medId,
      medName: params.medName,
      dose: params.dose,
      timeLabel: params.timeLabel,
      clinicalNote: params.clinicalNote.slice(0, 240),
    },
  });
}

export async function dispatchFcmDialysisNotification(params: {
  accountId: string;
  profileId: string;
  scheduleLabel?: string;
  sessionTime?: string;
  leadMinutes?: number;
  dryWeightKg?: number | null;
  accessType?: string;
  targetScope?: 'mobile' | 'all';
  dedupeKey?: string;
}) {
  const meta = readProfileDialysisMetadata(params.accountId, params.profileId);
  const scheduleLabel = params.scheduleLabel || meta.scheduleLabel;
  const sessionTime = params.sessionTime || meta.sessionTime;
  const leadMinutes = params.leadMinutes ?? 60;
  const dryWeight =
    params.dryWeightKg !== undefined ? params.dryWeightKg : meta.dryWeightKg;
  const accessType = params.accessType || meta.accessType;

  const isPd = meta.modality === 'PD';
  const title = isPd
    ? `Peritoneal Dialysis Reminder (${sessionTime})`
    : leadMinutes > 0
      ? `Hemodialysis Prep (${leadMinutes}m before ${sessionTime})`
      : `Hemodialysis Session (${sessionTime})`;

  const weightNote = dryWeight ? `Target dry weight ${dryWeight.toFixed(1)} kg. ` : '';
  const body = isPd
    ? `${scheduleLabel} exchange/cycler session at ${sessionTime}. ${weightNote}Verify supplies and wash hands thoroughly.`
    : `${scheduleLabel} session at ${sessionTime}. ${weightNote}Log morning weight and check ${accessType} access site before treatment.`;

  return deliverFcmMessageBatch({
    accountId: params.accountId,
    profileId: params.profileId,
    medId: `hd-session-${params.profileId}`,
    medName: isPd ? 'Peritoneal Dialysis Session' : 'Hemodialysis Session',
    timeLabel: sessionTime,
    category: 'hemodialysis',
    dedupeKey: params.dedupeKey,
    targetScope: params.targetScope,
    title,
    body,
    channelId: 'dialysis_reminders',
    webTag: `renalcare-hd-${params.profileId}-${sessionTime}`,
    dataFields: {
      type: 'hemodialysis_reminder',
      category: 'hemodialysis',
      profileId: params.profileId,
      sessionTime,
      leadMinutes: String(leadMinutes),
      scheduleLabel,
      dryWeightKg: dryWeight ? String(dryWeight) : '',
      accessType,
    },
  });
}

let schedulerRunning = false;
export async function runScheduledFcmMedicationSweep() {
  if (schedulerRunning) return;
  schedulerRunning = true;
  try {
    const activeSchedules = db
      .prepare(
        `SELECT s.id, s.account_id, s.profile_id, s.med_id, s.med_name, s.dose, s.frequency,
                s.scheduled_times_json, s.taken_times_today_json, s.taken_date,
                s.timezone_offset_min, s.reminder_enabled, s.clinical_note, s.updated_at
         FROM fcm_medication_schedules s
         WHERE s.reminder_enabled = 1
           AND EXISTS (
             SELECT 1 FROM fcm_device_tokens d
             WHERE d.account_id = s.account_id AND d.enabled = 1
           )`,
      )
      .all() as unknown as DbFcmMedicationRow[];

    for (const sched of activeSchedules) {
      const clock = computeLocalClock(sched.timezone_offset_min);
      if (sched.frequency === 'Weekly' && clock.weekday !== 0) {
        continue;
      }
      if (sched.frequency === 'Dialysis Days Only') {
        const hdDays = getProfileDialysisWeekdays(sched.account_id, sched.profile_id);
        if (!hdDays.has(clock.weekday)) {
          continue;
        }
      }

      let scheduledTimes: string[] = [];
      let takenTimes: string[] = [];
      try {
        scheduledTimes = JSON.parse(sched.scheduled_times_json) as string[];
      } catch {
        scheduledTimes = [];
      }
      try {
        takenTimes = JSON.parse(sched.taken_times_today_json) as string[];
      } catch {
        takenTimes = [];
      }

      const takenTodaySet =
        sched.taken_date === clock.dateKey ? new Set(takenTimes) : new Set<string>();

      for (const slot of scheduledTimes) {
        if (takenTodaySet.has(slot)) continue;
        const slotMin = parseSlotTimeToMinutes(slot);
        if (slotMin === null) continue;

        if (clock.minutesSinceMidnight < slotMin || clock.minutesSinceMidnight > slotMin + 1) {
          continue;
        }

        const dedupeKey = `${sched.account_id}::${sched.profile_id}::${sched.med_id}::${slot}::${clock.dateKey}`;
        const alreadyLogged = db
          .prepare('SELECT id FROM fcm_dispatch_logs WHERE dedupe_key = ?')
          .get(dedupeKey) as { id: string } | undefined;
        if (alreadyLogged) continue;

        await dispatchFcmMedicationNotification({
          accountId: sched.account_id,
          profileId: sched.profile_id,
          medId: sched.med_id,
          medName: sched.med_name,
          dose: sched.dose,
          timeLabel: slot,
          clinicalNote: sched.clinical_note,
          frequency: sched.frequency,
          targetScope: 'all',
          dedupeKey,
        });
      }
    }

    const activeDialysisSchedules = db
      .prepare(
        `SELECT s.id, s.account_id, s.profile_id, s.enabled, s.modality, s.schedule_label,
                s.weekdays_json, s.session_time, s.lead_minutes, s.timezone_offset_min,
                s.dry_weight_kg, s.access_type, s.updated_at
         FROM fcm_dialysis_schedules s
         WHERE s.enabled = 1
           AND EXISTS (
             SELECT 1 FROM fcm_device_tokens d
             WHERE d.account_id = s.account_id AND d.enabled = 1
           )`,
      )
      .all() as unknown as DbFcmDialysisScheduleRow[];

    for (const hd of activeDialysisSchedules) {
      const clock = computeLocalClock(hd.timezone_offset_min);
      let weekdays: number[] = [];
      try {
        weekdays = (JSON.parse(hd.weekdays_json) as unknown[])
          .map((n) => Number(n))
          .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
      } catch {
        weekdays = [];
      }
      if (!weekdays.includes(clock.weekday)) continue;

      const sessionMin = parseSlotTimeToMinutes(hd.session_time);
      if (sessionMin === null) continue;
      const lead = Math.max(0, Math.min(240, hd.lead_minutes || 0));
      const triggerMin = Math.max(0, sessionMin - lead);

      if (clock.minutesSinceMidnight < triggerMin || clock.minutesSinceMidnight > triggerMin + 1) {
        continue;
      }

      const dedupeKey = `${hd.account_id}::${hd.profile_id}::hd-session::${clock.dateKey}::${hd.session_time}::${lead}`;
      const alreadyLogged = db
        .prepare('SELECT id FROM fcm_dispatch_logs WHERE dedupe_key = ?')
        .get(dedupeKey) as { id: string } | undefined;
      if (alreadyLogged) continue;

      await dispatchFcmDialysisNotification({
        accountId: hd.account_id,
        profileId: hd.profile_id,
        scheduleLabel: hd.schedule_label,
        sessionTime: hd.session_time,
        leadMinutes: lead,
        dryWeightKg: hd.dry_weight_kg,
        accessType: hd.access_type,
        targetScope: 'all',
        dedupeKey,
      });
    }
  } catch (err) {
    logger.error('fcm_scheduler_sweep_failed', { errorName: err instanceof Error ? err.name : 'UnknownError' });
  } finally {
    schedulerRunning = false;
  }
}
