import { logger } from '../../shared/logger.ts';
import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import { db, type DbFcmMedicationRow } from '../../db/sqlite.ts';
import {
  computeLocalClock,
  sanitizeText,
  } from '../../shared/sanitize.ts';
import { requireOwnedProfile } from '../users/profileAuthorization.ts';
import {
  dispatchFcmDialysisNotification,
  dispatchFcmMedicationNotification,
  ensureDialysisScheduleForProfile,
  listAccountFcmState,
  toPublicFcmDialysisSchedule,
  toPublicFcmMedication,
  upsertDialysisSchedule,
} from './fcm.service.ts';

export function registerFcmRoutes(app: Express) {
  app.get('/api/fcm/status', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const profileId = sanitizeText(req.query.profileId, 80) || undefined;
    res.json(listAccountFcmState(accountRow.id, profileId));
  });

  app.post('/api/fcm/register-token', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const body = (req.body ?? {}) as {
      token?: string;
      platform?: string;
      deviceLabel?: string;
      profileId?: string;
    };

    const rawToken = typeof body.token === 'string' ? body.token.trim() : '';
    if (rawToken.length < 16 || rawToken.length > 4096 || /\s/.test(rawToken)) {
      res.status(400).json({ error: 'Invalid FCM registration token.' });
      return;
    }

    const rawPlatform = typeof body.platform === 'string' ? body.platform.toLowerCase().trim() : '';
    const platform: 'android' | 'ios' | 'web' =
      rawPlatform === 'android' || rawPlatform === 'ios' || rawPlatform === 'web'
        ? rawPlatform
        : 'android';

    const deviceLabel =
      sanitizeText(body.deviceLabel, 80) ||
      (platform === 'ios'
        ? 'iOS Mobile Device'
        : platform === 'web'
          ? 'Web Browser (FCM)'
          : 'Android Mobile Device');

    const profileId = sanitizeText(body.profileId, 80);
    const ownedProfile = requireOwnedProfile(req, res, profileId);
    if (!ownedProfile) return;
    const nowIso = new Date().toISOString();
    const deviceId = `fcm-${crypto.randomUUID().slice(0, 12)}`;

    const existing = db
      .prepare('SELECT id FROM fcm_device_tokens WHERE account_id = ? AND token = ?')
      .get(accountRow.id, rawToken) as { id: string } | undefined;

    if (existing) {
      db.prepare(
        'UPDATE fcm_device_tokens SET profile_id = ?, platform = ?, device_label = ?, enabled = 1, last_seen_at = ? WHERE id = ?',
      ).run(profileId, platform, deviceLabel, nowIso, existing.id);
    } else {
      db.prepare(
        'INSERT INTO fcm_device_tokens (id, account_id, profile_id, token, platform, device_label, enabled, last_seen_at, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)',
      ).run(deviceId, accountRow.id, profileId, rawToken, platform, deviceLabel, nowIso, nowIso);
    }

    const state = listAccountFcmState(accountRow.id, profileId);
    const savedId = existing?.id ?? deviceId;
    const device = state.devices.find((d) => d.id === savedId) ?? null;

    res.status(existing ? 200 : 201).json({
      device,
      ...state,
    });
  });

  app.delete('/api/fcm/devices/:deviceId', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const deviceId = sanitizeText(req.params.deviceId, 80);
    if (!deviceId) {
      res.status(400).json({ error: 'Missing device identifier.' });
      return;
    }

    const result = db
      .prepare('DELETE FROM fcm_device_tokens WHERE id = ? AND account_id = ?')
      .run(deviceId, accountRow.id);

    if (result.changes === 0) {
      res.status(404).json({ error: 'Push device not found for this account.' });
      return;
    }

    const profileId = sanitizeText(req.query.profileId, 80) || undefined;
    res.json({
      deletedDeviceId: deviceId,
      ...listAccountFcmState(accountRow.id, profileId),
    });
  });

  app.get('/api/fcm/medications', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const profileId = sanitizeText(req.query.profileId, 80);
    const rows = profileId
      ? (db
          .prepare(
            'SELECT id, account_id, profile_id, med_id, med_name, dose, frequency, scheduled_times_json, taken_times_today_json, taken_date, timezone_offset_min, reminder_enabled, clinical_note, updated_at FROM fcm_medication_schedules WHERE account_id = ? AND profile_id = ? ORDER BY updated_at DESC',
          )
          .all(accountRow.id, profileId) as unknown as DbFcmMedicationRow[])
      : (db
          .prepare(
            'SELECT id, account_id, profile_id, med_id, med_name, dose, frequency, scheduled_times_json, taken_times_today_json, taken_date, timezone_offset_min, reminder_enabled, clinical_note, updated_at FROM fcm_medication_schedules WHERE account_id = ? ORDER BY updated_at DESC',
          )
          .all(accountRow.id) as unknown as DbFcmMedicationRow[]);

    res.json({
      medications: rows.map(toPublicFcmMedication),
    });
  });

  app.post('/api/fcm/medications/sync', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const body = (req.body ?? {}) as {
      profileId?: string;
      timezoneOffsetMin?: number;
      localDateKey?: string;
      medications?: Array<{
        id?: string;
        name?: string;
        dose?: string;
        frequency?: string;
        scheduledTimes?: string[];
        takenTimesToday?: string[];
        reminderEnabled?: boolean;
        clinicalNote?: string;
      }>;
    };

    const profileId = sanitizeText(body.profileId, 80);
    const ownedProfile = requireOwnedProfile(req, res, profileId);
    if (!ownedProfile) return;

    const timezoneOffsetMin = Math.max(
      -840,
      Math.min(840, Math.round(Number(body.timezoneOffsetMin) || 0)),
    );
    const fallbackClock = computeLocalClock(timezoneOffsetMin);
    const takenDate =
      typeof body.localDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.localDateKey.trim())
        ? body.localDateKey.trim()
        : fallbackClock.dateKey;

    const incomingMeds = Array.isArray(body.medications) ? body.medications.slice(0, 50) : [];
    const nowIso = new Date().toISOString();

    db.exec('BEGIN');
    try {
      db.prepare(
        'DELETE FROM fcm_medication_schedules WHERE account_id = ? AND profile_id = ?',
      ).run(accountRow.id, profileId);

      const insertStmt = db.prepare(
        `INSERT INTO fcm_medication_schedules
         (id, account_id, profile_id, med_id, med_name, dose, frequency, scheduled_times_json, taken_times_today_json, taken_date, timezone_offset_min, reminder_enabled, clinical_note, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );

      for (const item of incomingMeds) {
        const medId = sanitizeText(item.id, 80);
        const medName = sanitizeText(item.name, 100);
        if (!medId || !medName) continue;

        const dose = sanitizeText(item.dose, 60) || 'Prescribed dose';
        const frequency = sanitizeText(item.frequency, 40) || 'Once Daily';
        const scheduledTimes = Array.isArray(item.scheduledTimes)
          ? item.scheduledTimes.map((s) => sanitizeText(s, 24)).filter(Boolean).slice(0, 12)
          : [];
        const takenTimesToday = Array.isArray(item.takenTimesToday)
          ? item.takenTimesToday.map((s) => sanitizeText(s, 24)).filter(Boolean).slice(0, 12)
          : [];
        const reminderEnabled = item.reminderEnabled === false ? 0 : 1;
        const clinicalNote = sanitizeText(item.clinicalNote, 240);

        insertStmt.run(
          `fcmmed-${crypto.randomUUID().slice(0, 12)}`,
          accountRow.id,
          profileId,
          medId,
          medName,
          dose,
          frequency,
          JSON.stringify(scheduledTimes),
          JSON.stringify(takenTimesToday),
          takenDate,
          timezoneOffsetMin,
          reminderEnabled,
          clinicalNote,
          nowIso,
        );
      }

      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure
      }
      logger.error('fcm_medication_sync_failed', { requestId: req.requestId, errorName: err instanceof Error ? err.name : 'UnknownError' });
      res.status(500).json({ error: 'Unable to sync medication schedules right now.' });
      return;
    }

    ensureDialysisScheduleForProfile(accountRow.id, profileId, timezoneOffsetMin);

    res.json({
      ok: true,
      syncedCount: incomingMeds.length,
      ...listAccountFcmState(accountRow.id, profileId),
    });
  });

  app.post('/api/fcm/medications/toggle-dose', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const body = (req.body ?? {}) as {
      profileId?: string;
      medId?: string;
      timeLabel?: string;
      localDateKey?: string;
    };
    const profileId = sanitizeText(body.profileId, 80);
    const medId = sanitizeText(body.medId, 80);
    const timeLabel = sanitizeText(body.timeLabel, 24);
    const ownedProfile = requireOwnedProfile(req, res, profileId);
    if (!ownedProfile) return;
    if (!medId || !timeLabel) {
      res.status(400).json({ error: 'Missing medId or timeLabel.' });
      return;
    }

    const row = db
      .prepare(
        'SELECT id, account_id, profile_id, med_id, med_name, dose, frequency, scheduled_times_json, taken_times_today_json, taken_date, timezone_offset_min, reminder_enabled, clinical_note, updated_at FROM fcm_medication_schedules WHERE account_id = ? AND profile_id = ? AND med_id = ?',
      )
      .get(accountRow.id, profileId, medId) as unknown as DbFcmMedicationRow | undefined;

    if (!row) {
      res.status(404).json({ error: 'Medication schedule not found.' });
      return;
    }

    const clock = computeLocalClock(row.timezone_offset_min);
    const dateKey =
      typeof body.localDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.localDateKey.trim())
        ? body.localDateKey.trim()
        : clock.dateKey;

    let currentTaken: string[] = [];
    try {
      currentTaken =
        row.taken_date === dateKey
          ? (JSON.parse(row.taken_times_today_json) as string[])
          : [];
    } catch {
      currentTaken = [];
    }

    const nextTaken = currentTaken.includes(timeLabel)
      ? currentTaken.filter((t) => t !== timeLabel)
      : [...currentTaken, timeLabel];

    const nowIso = new Date().toISOString();
    db.prepare(
      'UPDATE fcm_medication_schedules SET taken_times_today_json = ?, taken_date = ?, updated_at = ? WHERE id = ?',
    ).run(JSON.stringify(nextTaken), dateKey, nowIso, row.id);

    const updated = db
      .prepare(
        'SELECT id, account_id, profile_id, med_id, med_name, dose, frequency, scheduled_times_json, taken_times_today_json, taken_date, timezone_offset_min, reminder_enabled, clinical_note, updated_at FROM fcm_medication_schedules WHERE id = ?',
      )
      .get(row.id) as unknown as DbFcmMedicationRow;

    res.json({
      medication: toPublicFcmMedication(updated),
    });
  });

  app.post('/api/fcm/trigger-medication', async (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const body = (req.body ?? {}) as {
      profileId?: string;
      medId?: string;
      medName?: string;
      dose?: string;
      frequency?: string;
      timeLabel?: string;
      clinicalNote?: string;
      targetScope?: 'mobile' | 'all';
    };

    const profileId = sanitizeText(body.profileId, 80);
    const ownedProfile = requireOwnedProfile(req, res, profileId);
    if (!ownedProfile) return;
    const medId = sanitizeText(body.medId, 80) || 'scheduled-dose';
    const medName = sanitizeText(body.medName, 100) || 'Scheduled Renal Medication';
    const dose = sanitizeText(body.dose, 60) || 'Prescribed dose';
    const frequency = sanitizeText(body.frequency, 40) || '';
    const timeLabel =
      sanitizeText(body.timeLabel, 24) ||
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const clinicalNote = sanitizeText(body.clinicalNote, 240);
    const targetScope = body.targetScope === 'mobile' ? 'mobile' : 'all';

    const result = await dispatchFcmMedicationNotification({
      accountId: accountRow.id,
      profileId,
      medId,
      medName,
      dose,
      frequency,
      timeLabel,
      clinicalNote,
      targetScope,
      dedupeKey: '',
    });

    res.json({
      ...result,
      ...listAccountFcmState(accountRow.id, profileId),
    });
  });

  app.get('/api/fcm/dialysis-schedule', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const profileId = sanitizeText(req.query.profileId, 80);
    const ownedProfile = requireOwnedProfile(req, res, profileId);
    if (!ownedProfile) return;

    const row = ensureDialysisScheduleForProfile(accountRow.id, profileId);
    res.json({
      dialysisSchedule: row ? toPublicFcmDialysisSchedule(row) : null,
    });
  });

  app.put('/api/fcm/dialysis-schedule', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const body = (req.body ?? {}) as {
      profileId?: string;
      enabled?: boolean;
      weekdays?: number[];
      sessionTime?: string;
      leadMinutes?: number;
      timezoneOffsetMin?: number;
    };

    const profileId = sanitizeText(body.profileId, 80);
    const ownedProfile = requireOwnedProfile(req, res, profileId);
    if (!ownedProfile) return;

    const updated = upsertDialysisSchedule(accountRow.id, profileId, body);
    if (!updated) {
      res.status(400).json({ error: 'Unable to update hemodialysis push schedule.' });
      return;
    }

    res.json({
      ...listAccountFcmState(accountRow.id, profileId),
      dialysisSchedule: toPublicFcmDialysisSchedule(updated),
    });
  });

  app.post('/api/fcm/trigger-dialysis', async (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const body = (req.body ?? {}) as {
      profileId?: string;
      targetScope?: 'mobile' | 'all';
    };

    const profileId = sanitizeText(body.profileId, 80);
    const ownedProfile = requireOwnedProfile(req, res, profileId);
    if (!ownedProfile) return;

    const sched = ensureDialysisScheduleForProfile(accountRow.id, profileId);
    const targetScope = body.targetScope === 'mobile' ? 'mobile' : 'all';

    const result = await dispatchFcmDialysisNotification({
      accountId: accountRow.id,
      profileId,
      scheduleLabel: sched?.schedule_label,
      sessionTime: sched?.session_time,
      leadMinutes: sched?.lead_minutes,
      dryWeightKg: sched?.dry_weight_kg,
      accessType: sched?.access_type,
      targetScope,
      dedupeKey: '',
    });

    res.json({
      ...result,
      ...listAccountFcmState(accountRow.id, profileId),
    });
  });
}
