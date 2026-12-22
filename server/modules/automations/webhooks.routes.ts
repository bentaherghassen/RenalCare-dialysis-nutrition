import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import { getTelegramEnvConfig, getWhatsAppEnvConfig } from '../../config/env.ts';
import { db } from '../../db/sqlite.ts';
import { sanitizePhoneOrId, sanitizeText } from '../../shared/sanitize.ts';
import { handleInboundChatCommand } from './automations.service.ts';
import { sendTelegramMessage, sendWhatsAppMessage } from './messaging.service.ts';

export function registerWebhookRoutes(app: Express) {
  app.get('/api/webhooks/whatsapp', (req: Request, res: Response) => {
    const cfg = getWhatsAppEnvConfig();
    const mode = typeof req.query['hub.mode'] === 'string' ? req.query['hub.mode'] : '';
    const token = typeof req.query['hub.verify_token'] === 'string' ? req.query['hub.verify_token'] : '';
    const challenge = typeof req.query['hub.challenge'] === 'string' ? req.query['hub.challenge'] : '';

    if (mode !== 'subscribe' || !cfg.verifyToken) {
      res.status(403).send('Forbidden');
      return;
    }

    const a = Buffer.from(token, 'utf8');
    const b = Buffer.from(cfg.verifyToken, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(403).send('Invalid verify token');
      return;
    }

    if (!/^[a-zA-Z0-9._-]{1,128}$/.test(challenge)) {
      res.status(400).type('text/plain').send('Invalid challenge format');
      return;
    }

    res.type('text/plain').status(200).send(challenge);
  });

  app.post('/api/webhooks/whatsapp', async (req: Request, res: Response) => {
    const cfg = getWhatsAppEnvConfig();
    if (cfg.appSecret) {
      const sigHeader = req.headers['x-hub-signature-256'];
      const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
      if (typeof sigHeader !== 'string' || !sigHeader.startsWith('sha256=') || !rawBody) {
        res.status(401).json({ error: 'Missing WhatsApp webhook signature.' });
        return;
      }
      const expected =
        'sha256=' + crypto.createHmac('sha256', cfg.appSecret).update(rawBody).digest('hex');
      const a = Buffer.from(sigHeader, 'utf8');
      const b = Buffer.from(expected, 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Invalid WhatsApp webhook signature.' });
        return;
      }
    }

    const payload = (req.body ?? {}) as {
      entry?: Array<{
        changes?: Array<{
          value?: {
            messages?: Array<{ from?: string; text?: { body?: string } }>;
          };
        }>;
      }>;
    };

    const messages = payload.entry?.[0]?.changes?.[0]?.value?.messages ?? [];
    for (const msg of messages) {
      const fromPhone = sanitizePhoneOrId(msg.from || '');
      const textBody = sanitizeText(msg.text?.body, 300);
      if (!fromPhone || !textBody) continue;

      const conn = db
        .prepare(
          "SELECT id, account_id, profile_id, destination FROM messaging_connections WHERE channel = 'whatsapp' AND (destination = ? OR destination = ?) AND enabled = 1 ORDER BY created_at DESC LIMIT 1",
        )
        .get(fromPhone, fromPhone.replace(/^\+/, '')) as
        | { id: string; account_id: string; profile_id: string; destination: string }
        | undefined;

      if (!conn) continue;

      db.prepare('UPDATE messaging_connections SET last_inbound_at = ?, updated_at = ? WHERE id = ?').run(
        new Date().toISOString(),
        new Date().toISOString(),
        conn.id,
      );

      const replyText = await handleInboundChatCommand(conn.account_id, conn.profile_id, textBody);
      await sendWhatsAppMessage(conn.destination, replyText);
    }

    res.json({ ok: true });
  });

  app.post('/api/webhooks/telegram', async (req: Request, res: Response) => {
    const cfg = getTelegramEnvConfig();
    if (cfg.webhookSecret) {
      const headerToken = req.headers['x-telegram-bot-api-secret-token'];
      if (typeof headerToken !== 'string') {
        res.status(401).json({ error: 'Missing Telegram webhook secret header.' });
        return;
      }
      const a = Buffer.from(headerToken, 'utf8');
      const b = Buffer.from(cfg.webhookSecret, 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Invalid Telegram webhook secret.' });
        return;
      }
    }

    const update = (req.body ?? {}) as {
      message?: {
        chat?: { id?: number | string };
        text?: string;
      };
    };

    const chatIdRaw = update.message?.chat?.id;
    const chatId = chatIdRaw !== undefined && chatIdRaw !== null ? String(chatIdRaw).trim() : '';
    const text = sanitizeText(update.message?.text, 300);

    if (!chatId || !text) {
      res.json({ ok: true });
      return;
    }

    const linkMatch = text.match(/^\/link\s+([A-Za-z0-9]{4,12})$/i);
    if (linkMatch) {
      const code = linkMatch[1].toUpperCase();
      const pending = db
        .prepare(
          "SELECT id, account_id, profile_id, display_label FROM messaging_connections WHERE channel = 'telegram' AND link_code = ?",
        )
        .get(code) as
        | { id: string; account_id: string; profile_id: string; display_label: string }
        | undefined;

      if (!pending) {
        await sendTelegramMessage(
          chatId,
          'That RenalCare link code was not found or has expired. Generate a fresh code on the Automations page.',
        );
        res.json({ ok: true });
        return;
      }

      const nowIso = new Date().toISOString();
      db.prepare(
        'UPDATE messaging_connections SET destination = ?, verified = 1, link_code = NULL, enabled = 1, last_inbound_at = ?, updated_at = ? WHERE id = ?',
      ).run(chatId, nowIso, nowIso, pending.id);

      await sendTelegramMessage(
        chatId,
        `RenalCare paired! (${pending.display_label})\nYou will now receive care automations here. Try /status, /taken, /fluid 250, or /weight 70.5.`,
      );
      res.json({ ok: true, linked: true });
      return;
    }

    const conn = db
      .prepare(
        "SELECT id, account_id, profile_id FROM messaging_connections WHERE channel = 'telegram' AND destination = ? AND enabled = 1 ORDER BY updated_at DESC LIMIT 1",
      )
      .get(chatId) as { id: string; account_id: string; profile_id: string } | undefined;

    if (!conn) {
      await sendTelegramMessage(
        chatId,
        'Welcome to RenalCare Bot! Open your RenalCare Automations page to generate a pairing code, then send /link YOURCODE here.',
      );
      res.json({ ok: true });
      return;
    }

    db.prepare('UPDATE messaging_connections SET last_inbound_at = ?, updated_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      new Date().toISOString(),
      conn.id,
    );

    const reply = await handleInboundChatCommand(conn.account_id, conn.profile_id, text);
    await sendTelegramMessage(chatId, reply);
    res.json({ ok: true });
  });
}
