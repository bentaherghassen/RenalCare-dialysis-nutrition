import { getTelegramEnvConfig, getWhatsAppEnvConfig } from '../../config/env.ts';

export async function sendWhatsAppMessage(
  toPhone: string,
  text: string,
): Promise<{ ok: boolean; status: 'sent' | 'skipped' | 'failed'; detail: string }> {
  const cfg = getWhatsAppEnvConfig();
  const cleanedPhone = toPhone.replace(/[^\d+]/g, '');
  if (!cleanedPhone) {
    return { ok: false, status: 'skipped', detail: 'Invalid WhatsApp recipient phone number.' };
  }
  if (!cfg.configured) {
    return {
      ok: false,
      status: 'skipped',
      detail:
        'Configure WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in .env to deliver live WhatsApp messages.',
    };
  }

  try {
    const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.phoneNumberId)}/messages`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: cleanedPhone.replace(/^\+/, ''),
        type: 'text',
        text: {
          preview_url: false,
          body: text.slice(0, 1500),
        },
      }),
    });

    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      return {
        ok: false,
        status: 'failed',
        detail: errBody.error?.message || `WhatsApp Cloud API HTTP ${res.status}`,
      };
    }

    return { ok: true, status: 'sent', detail: 'Delivered via Meta WhatsApp Cloud API.' };
  } catch (err: unknown) {
    return {
      ok: false,
      status: 'failed',
      detail: err instanceof Error ? err.message : 'Network error calling WhatsApp Cloud API.',
    };
  }
}

export async function sendTelegramMessage(
  chatId: string,
  text: string,
): Promise<{ ok: boolean; status: 'sent' | 'skipped' | 'failed'; detail: string }> {
  const cfg = getTelegramEnvConfig();
  const trimmedChat = chatId.trim();
  if (!trimmedChat) {
    return { ok: false, status: 'skipped', detail: 'Missing Telegram chat ID. Pair via /link first.' };
  }
  if (!cfg.configured) {
    return {
      ok: false,
      status: 'skipped',
      detail: 'Configure TELEGRAM_BOT_TOKEN in .env to deliver live Telegram messages.',
    };
  }

  try {
    const endpoint = `https://api.telegram.org/bot${cfg.botToken}/sendMessage`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: trimmedChat,
        text: text.slice(0, 3500),
      }),
    });

    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { description?: string };
      return {
        ok: false,
        status: 'failed',
        detail: errBody.description || `Telegram Bot API HTTP ${res.status}`,
      };
    }

    return { ok: true, status: 'sent', detail: 'Delivered via Telegram Bot API.' };
  } catch (err: unknown) {
    return {
      ok: false,
      status: 'failed',
      detail: err instanceof Error ? err.message : 'Network error calling Telegram Bot API.',
    };
  }
}
