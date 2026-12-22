import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import {
  db,
  type DbAutomationRuleRow,
  type DbMessagingConnectionRow,
} from '../../db/sqlite.ts';
import {
  maskDestinationPreview,
  sanitizePhoneOrId,
  sanitizeText,
  } from '../../shared/sanitize.ts';
import { requireOwnedProfile } from '../users/profileAuthorization.ts';
import {
  executeAutomationRule,
  listAccountAutomationsState,
  recordAutomationExecutionLog,
} from './automations.service.ts';
import { sendTelegramMessage, sendWhatsAppMessage } from './messaging.service.ts';

export function registerAutomationRoutes(app: Express) {
  app.get('/api/automations/state', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const profileId = sanitizeText(req.query.profileId, 80);
    const ownedProfile = requireOwnedProfile(req, res, profileId);
    if (!ownedProfile) return;

    res.json(listAccountAutomationsState(accountRow.id, profileId));
  });

  app.post('/api/automations/connections', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const body = (req.body ?? {}) as {
      profileId?: string;
      channel?: 'whatsapp' | 'telegram';
      destination?: string;
      displayLabel?: string;
    };

    const profileId = sanitizeText(body.profileId, 80);
    const ownedProfile = requireOwnedProfile(req, res, profileId);
    if (!ownedProfile) return;

    const channel =
      body.channel === 'telegram' ? 'telegram' : body.channel === 'whatsapp' ? 'whatsapp' : null;
    if (!channel) {
      res.status(400).json({ error: 'Unsupported messaging channel.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const connId = `msg-${crypto.randomUUID().slice(0, 10)}`;

    if (channel === 'whatsapp') {
      const phone = sanitizePhoneOrId(body.destination);
      if (!phone) {
        res.status(400).json({
          error: 'Enter a valid WhatsApp phone number in international format (e.g. +15551234567).',
        });
        return;
      }
      const label = sanitizeText(body.displayLabel, 60) || 'WhatsApp Care Alerts';
      db.prepare(
        `INSERT INTO messaging_connections
         (id, account_id, profile_id, channel, destination, display_label, verified, link_code, enabled, last_inbound_at, created_at, updated_at)
         VALUES (?, ?, ?, 'whatsapp', ?, ?, 1, NULL, 1, NULL, ?, ?)`,
      ).run(connId, accountRow.id, profileId, phone, label, nowIso, nowIso);
    } else {
      const rawChatId = sanitizeText(body.destination, 40);
      const validDirectChat = /^-?\d{5,20}$/.test(rawChatId);
      const linkCode = validDirectChat ? null : crypto.randomBytes(3).toString('hex').toUpperCase();
      const label = sanitizeText(body.displayLabel, 60) || 'Telegram Bot Chat';
      db.prepare(
        `INSERT INTO messaging_connections
         (id, account_id, profile_id, channel, destination, display_label, verified, link_code, enabled, last_inbound_at, created_at, updated_at)
         VALUES (?, ?, ?, 'telegram', ?, ?, ?, ?, 1, NULL, ?, ?)`,
      ).run(
        connId,
        accountRow.id,
        profileId,
        validDirectChat ? rawChatId : '',
        label,
        validDirectChat ? 1 : 0,
        linkCode,
        nowIso,
        nowIso,
      );
    }

    res.status(201).json(listAccountAutomationsState(accountRow.id, profileId));
  });

  app.patch('/api/automations/connections/:connectionId', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const connectionId = sanitizeText(req.params.connectionId, 80);
    const existing = db
      .prepare('SELECT id, profile_id FROM messaging_connections WHERE id = ? AND account_id = ?')
      .get(connectionId, accountRow.id) as { id: string; profile_id: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Messaging connection not found.' });
      return;
    }

    const body = (req.body ?? {}) as { enabled?: boolean; displayLabel?: string };
    const nowIso = new Date().toISOString();
    if (typeof body.enabled === 'boolean') {
      db.prepare('UPDATE messaging_connections SET enabled = ?, updated_at = ? WHERE id = ?').run(
        body.enabled ? 1 : 0,
        nowIso,
        existing.id,
      );
    }
    if (typeof body.displayLabel === 'string' && body.displayLabel.trim()) {
      db.prepare('UPDATE messaging_connections SET display_label = ?, updated_at = ? WHERE id = ?').run(
        sanitizeText(body.displayLabel, 60),
        nowIso,
        existing.id,
      );
    }

    res.json(listAccountAutomationsState(accountRow.id, existing.profile_id));
  });

  app.delete('/api/automations/connections/:connectionId', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const connectionId = sanitizeText(req.params.connectionId, 80);
    const existing = db
      .prepare('SELECT id, profile_id FROM messaging_connections WHERE id = ? AND account_id = ?')
      .get(connectionId, accountRow.id) as { id: string; profile_id: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Messaging connection not found.' });
      return;
    }

    db.prepare('DELETE FROM messaging_connections WHERE id = ? AND account_id = ?').run(
      existing.id,
      accountRow.id,
    );

    res.json(listAccountAutomationsState(accountRow.id, existing.profile_id));
  });

  app.post('/api/automations/connections/:connectionId/test', async (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const connectionId = sanitizeText(req.params.connectionId, 80);
    const conn = db
      .prepare(
        'SELECT id, account_id, profile_id, channel, destination, display_label, verified, link_code, enabled, last_inbound_at, created_at, updated_at FROM messaging_connections WHERE id = ? AND account_id = ?',
      )
      .get(connectionId, accountRow.id) as unknown as DbMessagingConnectionRow | undefined;
    if (!conn) {
      res.status(404).json({ error: 'Messaging connection not found.' });
      return;
    }

    const testMessage = `RenalCare Test Alert: Your ${conn.channel === 'whatsapp' ? 'WhatsApp' : 'Telegram'} workflow (${conn.display_label}) is connected. Reply /status anytime.`;
    const delivery =
      conn.channel === 'whatsapp'
        ? await sendWhatsAppMessage(conn.destination, testMessage)
        : await sendTelegramMessage(conn.destination, testMessage);

    recordAutomationExecutionLog({
      accountId: accountRow.id,
      profileId: conn.profile_id,
      ruleId: 'manual-test',
      ruleType: 'connection_test',
      channel: conn.channel,
      recipientPreview: maskDestinationPreview(conn.channel, conn.destination),
      status: delivery.status,
      messagePreview: testMessage,
      detail: delivery.detail,
    });

    res.json({
      delivery,
      ...listAccountAutomationsState(accountRow.id, conn.profile_id),
    });
  });

  app.post('/api/automations/rules', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const body = (req.body ?? {}) as {
      profileId?: string;
      ruleId?: string;
      enabled?: boolean;
      scheduleTime?: string;
      channels?: string[];
      timezoneOffsetMin?: number;
    };

    const profileId = sanitizeText(body.profileId, 80);
    const ownedProfile = requireOwnedProfile(req, res, profileId);
    if (!ownedProfile) return;

    const ruleId = sanitizeText(body.ruleId, 80);
    const existing = db
      .prepare('SELECT id FROM automation_rules WHERE id = ? AND account_id = ? AND profile_id = ?')
      .get(ruleId, accountRow.id, profileId) as { id: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Automation rule not found.' });
      return;
    }

    const validChannels = Array.isArray(body.channels)
      ? body.channels.filter((c): c is 'whatsapp' | 'telegram' | 'fcm' =>
          c === 'whatsapp' || c === 'telegram' || c === 'fcm',
        )
      : undefined;
    const nowIso = new Date().toISOString();

    if (typeof body.enabled === 'boolean') {
      db.prepare('UPDATE automation_rules SET enabled = ?, updated_at = ? WHERE id = ?').run(
        body.enabled ? 1 : 0,
        nowIso,
        existing.id,
      );
    }
    if (typeof body.scheduleTime === 'string' && body.scheduleTime.trim()) {
      db.prepare('UPDATE automation_rules SET schedule_time = ?, updated_at = ? WHERE id = ?').run(
        sanitizeText(body.scheduleTime, 24),
        nowIso,
        existing.id,
      );
    }
    if (validChannels) {
      db.prepare('UPDATE automation_rules SET channels_json = ?, updated_at = ? WHERE id = ?').run(
        JSON.stringify(validChannels),
        nowIso,
        existing.id,
      );
    }
    if (typeof body.timezoneOffsetMin === 'number' && Number.isFinite(body.timezoneOffsetMin)) {
      const clampedTz = Math.max(-840, Math.min(840, Math.round(body.timezoneOffsetMin)));
      db.prepare('UPDATE automation_rules SET timezone_offset_min = ?, updated_at = ? WHERE id = ?').run(
        clampedTz,
        nowIso,
        existing.id,
      );
    }

    res.json(listAccountAutomationsState(accountRow.id, profileId));
  });

  app.post('/api/automations/rules/:ruleId/run', async (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const ruleId = sanitizeText(req.params.ruleId, 80);
    const rule = db
      .prepare(
        `SELECT id, account_id, profile_id, rule_type, title, description, enabled, schedule_time,
                channels_json, timezone_offset_min, last_triggered_at, created_at, updated_at
         FROM automation_rules WHERE id = ? AND account_id = ?`,
      )
      .get(ruleId, accountRow.id) as unknown as DbAutomationRuleRow | undefined;

    if (!rule) {
      res.status(404).json({ error: 'Automation rule not found.' });
      return;
    }

    const result = await executeAutomationRule(rule);
    res.json({
      deliveredAny: result.deliveredAny,
      ...listAccountAutomationsState(accountRow.id, rule.profile_id),
    });
  });

  app.post('/api/automations/events', async (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const body = (req.body ?? {}) as {
      profileId?: string;
      ruleType?: DbAutomationRuleRow['rule_type'];
      summary?: string;
      dedupeKey?: string;
    };

    const profileId = sanitizeText(body.profileId, 80);
    const ownedProfile = requireOwnedProfile(req, res, profileId);
    if (!ownedProfile) return;

    const ruleType = body.ruleType;
    if (!ruleType) {
      res.status(400).json({ error: 'Missing automation ruleType.' });
      return;
    }

    const rule = db
      .prepare(
        `SELECT id, account_id, profile_id, rule_type, title, description, enabled, schedule_time,
                channels_json, timezone_offset_min, last_triggered_at, created_at, updated_at
         FROM automation_rules WHERE account_id = ? AND profile_id = ? AND rule_type = ? AND enabled = 1`,
      )
      .get(accountRow.id, profileId, ruleType) as unknown as DbAutomationRuleRow | undefined;

    if (!rule) {
      res.json({
        triggered: false,
        ...listAccountAutomationsState(accountRow.id, profileId),
      });
      return;
    }

    const result = await executeAutomationRule(rule, {
      customSummary: sanitizeText(body.summary, 400),
      dedupeKey: sanitizeText(body.dedupeKey, 120) || undefined,
    });

    res.json({
      triggered: true,
      deliveredAny: result.deliveredAny,
      ...listAccountAutomationsState(accountRow.id, profileId),
    });
  });
}
