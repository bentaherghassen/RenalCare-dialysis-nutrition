import { logger } from '../../shared/logger.ts';
import type { Express, Request, Response } from 'express';
import { db } from '../../db/sqlite.ts';
import { assertSafeEntityId } from '../../shared/sanitize.ts';
import { seedAutomationsForProfile } from '../automations/automations.service.ts';
import { ensureDialysisScheduleForProfile } from '../notifications/fcm.service.ts';
import { seedWorkspaceRecords } from '../workspace/workspace.service.ts';
import {
  buildHdCareProfile,
  type HdProfileInputBody,
  listAccountProfiles,
  updateHdCareProfile,
} from './profiles.service.ts';

export function registerProfileRoutes(app: Express) {
  app.post('/api/auth/profiles', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const input = (req.body ?? {}) as HdProfileInputBody;
    const built = buildHdCareProfile(accountRow.id, accountRow.full_name, input);
    const createdAt = new Date().toISOString();

    db.exec('BEGIN');
    try {
      db.prepare(
        'INSERT INTO care_profiles (id, account_id, profile_json, quick_contacts_json, created_at) VALUES (?, ?, ?, ?, ?)',
      ).run(
        built.profile.id,
        accountRow.id,
        JSON.stringify(built.profile),
        JSON.stringify(built.quickContacts),
        createdAt,
      );
      seedWorkspaceRecords(accountRow.id, built.profile.id, built.initialMonthlyLabs);
      seedAutomationsForProfile(accountRow.id, built.profile.id, input);
      ensureDialysisScheduleForProfile(accountRow.id, built.profile.id);
      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure
      }
      logger.error('care_profile_create_failed', { requestId: req.requestId, errorName: err instanceof Error ? err.name : 'UnknownError' });
      res.status(500).json({ error: 'Unable to create your care profile right now.' });
      return;
    }

    const { profiles, quickContactsByProfileId } = listAccountProfiles(accountRow.id);
    res.status(201).json({
      profile: built.profile,
      quickContacts: built.quickContacts,
      profiles,
      quickContactsByProfileId,
    });
  });

  app.patch('/api/auth/profiles/:profileId', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const profileId = assertSafeEntityId(req.params.profileId, 80);
    if (!profileId) {
      res.status(400).json({ error: 'Invalid or missing care profile identifier.' });
      return;
    }

    try {
      const updated = updateHdCareProfile(
        accountRow.id,
        profileId,
        (req.body ?? {}) as HdProfileInputBody,
      );
      if (!updated) {
        res.status(404).json({ error: 'Care profile not found for this account.' });
        return;
      }

      const { profiles, quickContactsByProfileId } = listAccountProfiles(accountRow.id);
      res.json({
        profile: updated.profile,
        quickContacts: updated.quickContacts,
        profiles,
        quickContactsByProfileId,
      });
    } catch (err) {
      logger.error('care_profile_update_failed', { requestId: req.requestId, errorName: err instanceof Error ? err.name : 'UnknownError' });
      res.status(500).json({ error: 'Unable to update care profile right now.' });
    }
  });

  app.delete('/api/auth/profiles/:profileId', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const profileId = assertSafeEntityId(req.params.profileId, 80);
    if (!profileId) {
      res.status(400).json({ error: 'Invalid or missing care profile identifier.' });
      return;
    }

    let changes = 0;
    db.exec('BEGIN');
    try {
      const result = db
        .prepare('DELETE FROM care_profiles WHERE id = ? AND account_id = ?')
        .run(profileId, accountRow.id);
      changes = Number(result.changes);
      if (changes > 0) {
        db.prepare('DELETE FROM patient_workspace_records WHERE account_id = ? AND profile_id = ?').run(
          accountRow.id,
          profileId,
        );
        db.prepare('DELETE FROM messaging_connections WHERE account_id = ? AND profile_id = ?').run(
          accountRow.id,
          profileId,
        );
        db.prepare('DELETE FROM automation_rules WHERE account_id = ? AND profile_id = ?').run(
          accountRow.id,
          profileId,
        );
        db.prepare('DELETE FROM automation_execution_logs WHERE account_id = ? AND profile_id = ?').run(
          accountRow.id,
          profileId,
        );
        db.prepare('DELETE FROM fcm_medication_schedules WHERE account_id = ? AND profile_id = ?').run(
          accountRow.id,
          profileId,
        );
        db.prepare('DELETE FROM fcm_dialysis_schedules WHERE account_id = ? AND profile_id = ?').run(
          accountRow.id,
          profileId,
        );
      }
      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback
      }
      logger.error('care_profile_delete_failed', { requestId: req.requestId, errorName: err instanceof Error ? err.name : 'UnknownError' });
      res.status(500).json({ error: 'Unable to delete care profile right now.' });
      return;
    }

    if (changes === 0) {
      res.status(404).json({ error: 'Care profile not found for this account.' });
      return;
    }

    const { profiles, quickContactsByProfileId } = listAccountProfiles(accountRow.id);
    res.json({
      deletedProfileId: profileId,
      profiles,
      quickContactsByProfileId,
    });
  });
}
