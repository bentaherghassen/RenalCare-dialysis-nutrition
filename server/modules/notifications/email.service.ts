import { logger } from '../../shared/logger.ts';
import crypto from 'crypto';
import type { Request } from 'express';
import { db, type DbEmailNotificationLogRow } from '../../db/sqlite.ts';
import { escapeHtml, sanitizeText } from '../../shared/sanitize.ts';

export type AccountEmailType = 'welcome' | 'login_alert' | 'password_reset' | 'security_change';

export interface EmailDeliveryOutcome {
  ok: boolean;
  configured: boolean;
  status: 'sent' | 'skipped' | 'failed';
  detail: string;
}

function getResendConfig() {
  const apiKey = process.env.RESEND_API_KEY?.trim() || '';
  const fromAddress =
    process.env.EMAIL_FROM?.trim() || 'RenalCare <onboarding@resend.dev>';
  const rawAppUrl = process.env.APP_URL?.trim() || '';
  const appUrl =
    rawAppUrl && rawAppUrl !== 'MY_APP_URL' && /^https?:\/\//i.test(rawAppUrl)
      ? rawAppUrl.replace(/\/$/, '')
      : 'http://localhost:3000';

  return {
    configured: Boolean(apiKey),
    apiKey,
    fromAddress,
    appUrl,
  };
}

function recordEmailNotificationLog(params: {
  accountId: string;
  emailType: AccountEmailType;
  recipientEmail: string;
  subject: string;
  status: 'sent' | 'skipped' | 'failed';
  detail: string;
}) {
  if (!params.accountId) return;
  try {
    db.prepare(
      `INSERT INTO email_notification_logs
       (id, account_id, email_type, recipient_email, subject, status, detail, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      `emlog-${crypto.randomUUID().slice(0, 12)}`,
      params.accountId,
      params.emailType,
      params.recipientEmail,
      params.subject.slice(0, 180),
      params.status,
      params.detail.slice(0, 300),
      new Date().toISOString(),
    );
  } catch (err) {
    logger.error('email_log_write_failed', { errorName: err instanceof Error ? err.name : 'UnknownError' });
  }
}

export function toPublicEmailNotificationLog(row: DbEmailNotificationLogRow) {
  return {
    id: row.id,
    emailType: row.email_type,
    recipientEmail: row.recipient_email,
    subject: row.subject,
    status: row.status,
    detail: row.detail,
    createdAt: row.created_at,
  };
}

export function listAccountEmailState(accountId: string) {
  const account = db
    .prepare('SELECT login_alerts_enabled FROM accounts WHERE id = ?')
    .get(accountId) as { login_alerts_enabled?: number } | undefined;

  const logs = db
    .prepare(
      `SELECT id, account_id, email_type, recipient_email, subject, status, detail, created_at
       FROM email_notification_logs
       WHERE account_id = ?
       ORDER BY created_at DESC
       LIMIT 20`,
    )
    .all(accountId) as unknown as DbEmailNotificationLogRow[];

  const cfg = getResendConfig();
  return {
    emailDeliveryConfigured: cfg.configured,
    fromAddress: cfg.fromAddress,
    loginAlertsEnabled: account?.login_alerts_enabled !== 0,
    recentEmails: logs.map(toPublicEmailNotificationLog),
  };
}

export function extractRequestLoginMeta(req: Request): {
  deviceLabel: string;
  maskedIp: string;
} {
  const rawUa = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';
  let browser = 'Web Browser';
  if (/Edg\//i.test(rawUa)) browser = 'Microsoft Edge';
  else if (/Chrome\//i.test(rawUa) && !/Chromium/i.test(rawUa)) browser = 'Google Chrome';
  else if (/Firefox\//i.test(rawUa)) browser = 'Firefox';
  else if (/Safari\//i.test(rawUa) && !/Chrome\//i.test(rawUa)) browser = 'Safari';
  else if (/Expo|okhttp|Darwin|CFNetwork/i.test(rawUa)) browser = 'RenalCare Mobile App';
  else if (/curl/i.test(rawUa)) browser = 'API Client (curl)';

  let os = '';
  if (/iPhone|iPad|iOS/i.test(rawUa)) os = 'iOS';
  else if (/Android/i.test(rawUa)) os = 'Android';
  else if (/Mac OS X|Macintosh/i.test(rawUa)) os = 'macOS';
  else if (/Windows/i.test(rawUa)) os = 'Windows';
  else if (/Linux/i.test(rawUa)) os = 'Linux';

  const deviceLabel = sanitizeText(os ? `${browser} on ${os}` : browser, 80) || 'Web Browser';

  const forwarded = req.headers['x-forwarded-for'];
  const rawIp =
    (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') ||
    req.ip ||
    req.socket?.remoteAddress ||
    '';

  const cleanIp = rawIp.replace(/^::ffff:/, '').trim();
  let maskedIp = 'Local / Private Network';
  if (cleanIp === '::1' || cleanIp === '127.0.0.1') {
    maskedIp = '127.0.0.1 (Localhost)';
  } else if (/^\d{1,3}(\.\d{1,3}){3}$/.test(cleanIp)) {
    const parts = cleanIp.split('.');
    maskedIp = `${parts[0]}.${parts[1]}.${parts[2]}.***`;
  } else if (cleanIp.includes(':')) {
    const segments = cleanIp.split(':').filter(Boolean);
    maskedIp = segments.length >= 2 ? `${segments[0]}:${segments[1]}::***` : 'IPv6 address';
  }

  return { deviceLabel, maskedIp };
}

async function dispatchResendEmail(params: {
  accountId?: string;
  emailType: AccountEmailType;
  toEmail: string;
  subject: string;
  text: string;
  html: string;
  throwOnProviderError?: boolean;
}): Promise<EmailDeliveryOutcome> {
  const cfg = getResendConfig();
  if (!cfg.configured) {
    const detail =
      'RESEND_API_KEY is not configured in .env; email notification skipped.';
    if (params.accountId) {
      recordEmailNotificationLog({
        accountId: params.accountId,
        emailType: params.emailType,
        recipientEmail: params.toEmail,
        subject: params.subject,
        status: 'skipped',
        detail,
      });
    }
    return { ok: false, configured: false, status: 'skipped', detail };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: cfg.fromAddress,
        to: [params.toEmail],
        subject: params.subject,
        text: params.text,
        html: params.html,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      const detail = `Resend delivery error (${response.status}): ${errText.slice(0, 180) || 'Unknown provider error'}`;
      logger.warn('resend_delivery_failed', { statusCode: response.status });
      if (params.accountId) {
        recordEmailNotificationLog({
          accountId: params.accountId,
          emailType: params.emailType,
          recipientEmail: params.toEmail,
          subject: params.subject,
          status: 'failed',
          detail,
        });
      }
      if (params.throwOnProviderError) {
        throw new Error('Could not send the verification email right now.');
      }
      return { ok: false, configured: true, status: 'failed', detail };
    }

    const detail = `Delivered via Resend (${cfg.fromAddress}) to ${params.toEmail}.`;
    if (params.accountId) {
      recordEmailNotificationLog({
        accountId: params.accountId,
        emailType: params.emailType,
        recipientEmail: params.toEmail,
        subject: params.subject,
        status: 'sent',
        detail,
      });
    }
    return { ok: true, configured: true, status: 'sent', detail };
  } catch (err: unknown) {
    if (params.throwOnProviderError && err instanceof Error && err.message.includes('verification email')) {
      throw err;
    }
    const detail =
      err instanceof Error
        ? `Email request error: ${err.message}`
        : 'Unable to contact Resend email API.';
    logger.error('resend_request_failed', { errorName: err instanceof Error ? err.name : 'UnknownError' });
    if (params.accountId) {
      recordEmailNotificationLog({
        accountId: params.accountId,
        emailType: params.emailType,
        recipientEmail: params.toEmail,
        subject: params.subject,
        status: 'failed',
        detail,
      });
    }
    if (params.throwOnProviderError) {
      throw new Error('Could not send the verification email right now.');
    }
    return { ok: false, configured: true, status: 'failed', detail };
  } finally {
    clearTimeout(timeout);
  }
}

export async function sendResetVerificationEmail(
  toEmail: string,
  fullName: string,
  code: string,
  accountId?: string,
): Promise<{ delivered: boolean; configured: boolean }> {
  const safeName = escapeHtml(fullName || 'Patient');
  const safeCode = escapeHtml(code);
  const subject = 'Your RenalCare password reset verification code';

  const result = await dispatchResendEmail({
    accountId,
    emailType: 'password_reset',
    toEmail,
    subject,
    text: `Hello ${fullName || 'Patient'},\n\nUse this 6-digit verification code to reset your RenalCare password: ${code}\n\nThis code expires in 15 minutes. If you did not request a password reset, you can safely ignore this email.`,
    html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#16191d;padding:24px;border:1px solid #d9e2ec;border-radius:12px;">
      <h2 style="font-size:20px;margin:0 0 12px;color:#0f172a;">Reset your RenalCare password</h2>
      <p style="font-size:15px;line-height:1.5;margin:0 0 12px;">Hello ${safeName},</p>
      <p style="font-size:15px;line-height:1.5;margin:0 0 16px;">Enter this 6-digit verification code to choose a new password:</p>
      <p style="font-size:28px;font-weight:700;letter-spacing:6px;padding:14px 18px;background:#eef5fc;border-radius:10px;display:inline-block;color:#005eb8;margin:0 0 16px;">${safeCode}</p>
      <p style="font-size:13px;color:#4f5866;margin:0;">This code expires in 15 minutes. If you did not request a password reset, you can safely ignore this message.</p>
    </div>`,
    throwOnProviderError: true,
  });

  return { delivered: result.ok, configured: result.configured };
}

export async function sendWelcomeEmail(params: {
  accountId: string;
  toEmail: string;
  fullName: string;
  authProvider: 'password' | 'google';
  profileSummary?: string;
}): Promise<EmailDeliveryOutcome> {
  const cfg = getResendConfig();
  const displayName = params.fullName.trim() || 'Patient';
  const methodLabel =
    params.authProvider === 'google' ? 'Google Sign-In' : 'Email & Password';
  const safeName = escapeHtml(displayName);
  const safeEmail = escapeHtml(params.toEmail);
  const safeMethod = escapeHtml(methodLabel);
  const safeAppUrl = escapeHtml(cfg.appUrl);
  const safeProfile = params.profileSummary
    ? escapeHtml(params.profileSummary)
    : 'Complete the 3-step setup inside RenalCare to configure your dialysis schedule, targets, and baseline labs.';

  const subject = 'Welcome to RenalCare — Your kidney care workspace is ready';
  const text = [
    `Hello ${displayName},`,
    '',
    'Welcome to RenalCare! Your private renal nutrition and dialysis care account has been created.',
    '',
    `Account Email: ${params.toEmail}`,
    `Sign-In Method: ${methodLabel}`,
    `Care Profile: ${params.profileSummary || 'Ready for 3-step onboarding setup'}`,
    '',
    'Next steps inside RenalCare:',
    '1. Complete or review your 3-step dialysis regimen & nutrient budgets.',
    '2. Upload a bloodwork bilan PDF/photo to auto-fill lab markers.',
    '3. Enable Firebase Cloud Messaging (FCM) push alerts for scheduled hemodialysis sessions and phosphate binder mealtime doses.',
    '',
    `Open RenalCare: ${cfg.appUrl}`,
    '',
    'For your privacy, RenalCare never stores passwords in plain text or sends credentials via email.',
  ].join('\n');

  const html = `<div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:#16191d;padding:24px;border:1px solid #d9e2ec;border-radius:14px;background:#ffffff;">
    <p style="font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#005eb8;margin:0 0 8px;">RenalCare Patient Workspace</p>
    <h1 style="font-size:22px;line-height:1.3;margin:0 0 12px;color:#0f172a;">Welcome to RenalCare, ${safeName}</h1>
    <p style="font-size:15px;line-height:1.6;margin:0 0 16px;color:#334155;">
      Your private renal nutrition, medication, and dialysis care account is now active. Your health records are isolated strictly under your account.
    </p>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;margin:0 0 18px;">
      <p style="font-size:13px;margin:0 0 6px;color:#475569;"><strong style="color:#0f172a;">Account Email:</strong> ${safeEmail}</p>
      <p style="font-size:13px;margin:0 0 6px;color:#475569;"><strong style="color:#0f172a;">Sign-In Method:</strong> ${safeMethod}</p>
      <p style="font-size:13px;margin:0;color:#475569;"><strong style="color:#0f172a;">Care Plan:</strong> ${safeProfile}</p>
    </div>
    <h2 style="font-size:15px;margin:0 0 8px;color:#0f172a;">Recommended First Steps</h2>
    <ul style="font-size:14px;line-height:1.6;color:#334155;padding-left:20px;margin:0 0 20px;">
      <li>Complete the 3-step onboarding modal or upload a bloodwork bilan PDF/photo for AI marker extraction.</li>
      <li>Turn on <strong>Mobile &amp; Web Push (FCM)</strong> for scheduled <strong>hemodialysis session</strong> and <strong>phosphate binder</strong> mealtime reminders.</li>
      <li>Optionally connect WhatsApp or Telegram workflows for automated lab threshold and fluid budget alerts.</li>
    </ul>
    <p style="margin:0 0 18px;">
      <a href="${safeAppUrl}" style="display:inline-block;background:#005eb8;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:11px 18px;border-radius:10px;">Open My RenalCare Workspace</a>
    </p>
    <p style="font-size:12px;color:#64748b;margin:0;border-top:1px solid #e2e8f0;padding-top:12px;">
      Security note: RenalCare never sends passwords or secret tokens over email.
    </p>
  </div>`;

  return dispatchResendEmail({
    accountId: params.accountId,
    emailType: 'welcome',
    toEmail: params.toEmail,
    subject,
    text,
    html,
  });
}

export async function sendLoginInfoEmail(params: {
  accountId: string;
  toEmail: string;
  fullName: string;
  authProvider: 'password' | 'google';
  loginAtIso: string;
  deviceLabel: string;
  maskedIp: string;
  loginAlertsEnabled: boolean;
}): Promise<EmailDeliveryOutcome> {
  const subject = 'New sign-in to your RenalCare account';
  if (!params.loginAlertsEnabled) {
    const detail = 'Login security alert emails are paused in account settings.';
    recordEmailNotificationLog({
      accountId: params.accountId,
      emailType: 'login_alert',
      recipientEmail: params.toEmail,
      subject,
      status: 'skipped',
      detail,
    });
    return {
      ok: false,
      configured: getResendConfig().configured,
      status: 'skipped',
      detail,
    };
  }

  const cfg = getResendConfig();
  const displayName = params.fullName.trim() || 'Patient';
  const methodLabel =
    params.authProvider === 'google' ? 'Google Sign-In' : 'Email & Password';
  const formattedTime = new Date(params.loginAtIso).toUTCString();

  const safeName = escapeHtml(displayName);
  const safeEmail = escapeHtml(params.toEmail);
  const safeMethod = escapeHtml(methodLabel);
  const safeTime = escapeHtml(formattedTime);
  const safeDevice = escapeHtml(params.deviceLabel);
  const safeIp = escapeHtml(params.maskedIp);
  const safeAppUrl = escapeHtml(cfg.appUrl);

  const text = [
    `Hello ${displayName},`,
    '',
    'We detected a sign-in to your RenalCare account.',
    '',
    `Account: ${params.toEmail}`,
    `Method: ${methodLabel}`,
    `Time (UTC): ${formattedTime}`,
    `Device / Client: ${params.deviceLabel}`,
    `Network IP: ${params.maskedIp}`,
    '',
    'If this was you, no action is needed.',
    `If you do not recognize this activity, open RenalCare (${cfg.appUrl}) and reset your password immediately.`,
  ].join('\n');

  const html = `<div style="font-family:sans-serif;max-width:540px;margin:0 auto;color:#16191d;padding:24px;border:1px solid #d9e2ec;border-radius:14px;background:#ffffff;">
    <p style="font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#005eb8;margin:0 0 8px;">RenalCare Security Notice</p>
    <h1 style="font-size:20px;line-height:1.3;margin:0 0 12px;color:#0f172a;">New sign-in to your account</h1>
    <p style="font-size:15px;line-height:1.5;margin:0 0 16px;color:#334155;">Hello ${safeName}, a new session was just started for your RenalCare workspace:</p>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;margin:0 0 18px;">
      <p style="font-size:13px;margin:0 0 6px;color:#475569;"><strong style="color:#0f172a;">Account Email:</strong> ${safeEmail}</p>
      <p style="font-size:13px;margin:0 0 6px;color:#475569;"><strong style="color:#0f172a;">Sign-In Method:</strong> ${safeMethod}</p>
      <p style="font-size:13px;margin:0 0 6px;color:#475569;"><strong style="color:#0f172a;">Time (UTC):</strong> ${safeTime}</p>
      <p style="font-size:13px;margin:0 0 6px;color:#475569;"><strong style="color:#0f172a;">Device / Client:</strong> ${safeDevice}</p>
      <p style="font-size:13px;margin:0;color:#475569;"><strong style="color:#0f172a;">Network IP:</strong> ${safeIp}</p>
    </div>
    <p style="font-size:14px;line-height:1.5;margin:0 0 16px;color:#334155;">
      If this was you, no action is needed. If you did not sign in, reset your password from the Sign In screen immediately or open <a href="${safeAppUrl}" style="color:#005eb8;">RenalCare</a>.
    </p>
    <p style="font-size:12px;color:#64748b;margin:0;border-top:1px solid #e2e8f0;padding-top:12px;">
      You can manage login security email alerts anytime under Care Profile → Email Notifications.
    </p>
  </div>`;

  return dispatchResendEmail({
    accountId: params.accountId,
    emailType: 'login_alert',
    toEmail: params.toEmail,
    subject,
    text,
    html,
  });
}

export async function sendSecurityChangeEmail(params: {
  accountId: string;
  toEmail: string;
  fullName: string;
  changeKind: 'email_changed' | 'password_changed' | 'profile_updated';
  previousEmail?: string;
  newEmail?: string;
}): Promise<EmailDeliveryOutcome> {
  const cfg = getResendConfig();
  const displayName = params.fullName.trim() || 'Patient';
  const safeName = escapeHtml(displayName);
  const safeAppUrl = escapeHtml(cfg.appUrl);

  const subject =
    params.changeKind === 'email_changed'
      ? 'Your RenalCare sign-in email was updated'
      : params.changeKind === 'password_changed'
        ? 'Your RenalCare password was updated'
        : 'Your RenalCare account details were updated';

  const summaryLine =
    params.changeKind === 'email_changed'
      ? `Your RenalCare account email was changed from ${params.previousEmail || 'your previous email'} to ${params.newEmail || params.toEmail}.`
      : params.changeKind === 'password_changed'
        ? 'Your RenalCare account password was changed from your signed-in account settings.'
        : 'Your RenalCare account profile details were updated.';

  const safeSummary = escapeHtml(summaryLine);
  const text = [
    `Hello ${displayName},`,
    '',
    summaryLine,
    '',
    `Time (UTC): ${new Date().toUTCString()}`,
    `If you did not make this change, open RenalCare (${cfg.appUrl}) immediately to secure your account.`,
  ].join('\n');

  const html = `<div style="font-family:sans-serif;max-width:540px;margin:0 auto;color:#16191d;padding:24px;border:1px solid #d9e2ec;border-radius:14px;background:#ffffff;">
    <p style="font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#005eb8;margin:0 0 8px;">RenalCare Security Alert</p>
    <h1 style="font-size:20px;line-height:1.3;margin:0 0 12px;color:#0f172a;">${escapeHtml(subject)}</h1>
    <p style="font-size:15px;line-height:1.5;margin:0 0 14px;color:#334155;">Hello ${safeName},</p>
    <p style="font-size:14px;line-height:1.6;margin:0 0 16px;color:#334155;">${safeSummary}</p>
    <p style="font-size:13px;line-height:1.5;margin:0;color:#64748b;border-top:1px solid #e2e8f0;padding-top:12px;">
      If you do not recognize this update, secure your account immediately via <a href="${safeAppUrl}" style="color:#005eb8;">RenalCare</a>.
    </p>
  </div>`;

  return dispatchResendEmail({
    accountId: params.accountId,
    emailType: 'security_change',
    toEmail: params.toEmail,
    subject,
    text,
    html,
  });
}
