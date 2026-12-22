import { logger } from '../../shared/logger.ts';
import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import {
  db,
  type DbAccountRow,
  type DbPasswordResetRow,
} from '../../db/sqlite.ts';
import { sanitizeText } from '../../shared/sanitize.ts';
import { seedAutomationsForProfile } from '../automations/automations.service.ts';
import {
  extractRequestLoginMeta,
  listAccountEmailState,
  sendLoginInfoEmail,
  sendSecurityChangeEmail,
  sendWelcomeEmail,
} from '../notifications/email.service.ts';
import { ensureDialysisScheduleForProfile } from '../notifications/fcm.service.ts';
import {
  buildHdCareProfile,
  type HdProfileInputBody,
  listAccountProfiles,
} from '../users/profiles.service.ts';
import { seedWorkspaceRecords } from '../workspace/workspace.service.ts';
import { fetchGoogleUserInfo } from './googleOAuth.service.ts';
import {
  hashPassword,
  sendResetVerificationEmail,
  verifyPassword,
} from './password.service.ts';
import {
  revokeSessionToken,
  signSessionToken,
  toPublicAccount,
} from './session.service.ts';

interface RegisterRequestBody {
  fullName?: string;
  email?: string;
  password?: string;
  createHdProfile?: boolean;
  hdProfile?: HdProfileInputBody;
}

interface LoginRequestBody {
  email?: string;
  password?: string;
}

export function registerAuthRoutes(app: Express) {
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    const token =
      authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    // The global authentication middleware has already validated this token.
    // Persist only its SHA-256 hash so this session is rejected immediately.
    if (!token || !revokeSessionToken(token)) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    res.status(204).end();
  });

  app.post('/api/auth/register', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as RegisterRequestBody;
    const fullName = sanitizeText(body.fullName, 80);
    const email = sanitizeText(body.email, 160).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const createHdProfile = body.createHdProfile !== false;

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    if (password.length < 8 || password.length > 128) {
      res.status(400).json({
        error: 'Password must be between 8 and 128 characters.',
      });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM accounts WHERE email = ?')
      .get(email) as { id: string } | undefined;
    if (existing) {
      res.status(409).json({
        error: 'An account with that email already exists. Try signing in instead.',
      });
      return;
    }

    const accountId = `acct-${crypto.randomUUID()}`;
    const createdAt = new Date().toISOString();
    const { hash, salt } = hashPassword(password);

    let createdProfile: Record<string, unknown> | null = null;
    try {
      db.exec('BEGIN');
      db.prepare(
        "INSERT INTO accounts (id, full_name, email, password_hash, password_salt, auth_provider, google_sub, login_alerts_enabled, created_at) VALUES (?, ?, ?, ?, ?, 'password', NULL, 1, ?)",
      ).run(accountId, fullName, email, hash, salt, createdAt);

      if (createHdProfile) {
        const inputProfile = body.hdProfile ?? {};
        const built = buildHdCareProfile(accountId, fullName, inputProfile);
        createdProfile = built.profile;
        db.prepare(
          'INSERT INTO care_profiles (id, account_id, profile_json, quick_contacts_json, created_at) VALUES (?, ?, ?, ?, ?)',
        ).run(
          built.profile.id,
          accountId,
          JSON.stringify(built.profile),
          JSON.stringify(built.quickContacts),
          createdAt,
        );
        seedWorkspaceRecords(accountId, built.profile.id, built.initialMonthlyLabs);
        seedAutomationsForProfile(accountId, built.profile.id, inputProfile);
        ensureDialysisScheduleForProfile(accountId, built.profile.id);
      }

      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure
      }
      logger.error('account_registration_failed', { requestId: req.requestId, errorName: err instanceof Error ? err.name : 'UnknownError' });
      res.status(500).json({ error: 'Could not create your account right now.' });
      return;
    }

    const accountRow: DbAccountRow = {
      id: accountId,
      full_name: fullName,
      email,
      password_hash: hash,
      password_salt: salt,
      auth_provider: 'password',
      google_sub: null,
      login_alerts_enabled: 1,
      created_at: createdAt,
    };

    const profileSummary =
      createdProfile && typeof createdProfile.modalityLabel === 'string'
        ? `${createdProfile.displayName || fullName} (${createdProfile.modalityLabel})`
        : undefined;
    const welcomeEmailStatus = await sendWelcomeEmail({
      accountId,
      toEmail: email,
      fullName,
      authProvider: 'password',
      profileSummary,
    });

    const token = signSessionToken({ id: accountId, email });
    const { profiles, quickContactsByProfileId } = listAccountProfiles(accountId);

    res.status(201).json({
      token,
      account: toPublicAccount(accountRow),
      profiles,
      quickContactsByProfileId,
      createdProfile,
      welcomeEmailStatus,
    });
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as LoginRequestBody;
    const email = sanitizeText(body.email, 160).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const accountRow = db
      .prepare(
        'SELECT id, full_name, email, password_hash, password_salt, auth_provider, google_sub, login_alerts_enabled, created_at FROM accounts WHERE email = ?',
      )
      .get(email) as DbAccountRow | undefined;

    if (accountRow && accountRow.auth_provider === 'google' && !accountRow.password_hash) {
      res.status(401).json({
        error: 'This account uses Google Sign-In. Please use the Sign in with Google button.',
      });
      return;
    }

    if (
      !accountRow ||
      !verifyPassword(password, accountRow.password_hash, accountRow.password_salt)
    ) {
      res.status(401).json({ error: 'Incorrect email or password.' });
      return;
    }

    const loginMeta = extractRequestLoginMeta(req);
    const loginEmailStatus = await sendLoginInfoEmail({
      accountId: accountRow.id,
      toEmail: accountRow.email,
      fullName: accountRow.full_name,
      authProvider: 'password',
      loginAtIso: new Date().toISOString(),
      deviceLabel: loginMeta.deviceLabel,
      maskedIp: loginMeta.maskedIp,
      loginAlertsEnabled: accountRow.login_alerts_enabled !== 0,
    });

    const token = signSessionToken({ id: accountRow.id, email: accountRow.email });
    const { profiles, quickContactsByProfileId } = listAccountProfiles(accountRow.id);

    res.json({
      token,
      account: toPublicAccount(accountRow),
      profiles,
      quickContactsByProfileId,
      loginEmailStatus,
    });
  });

  app.post('/api/auth/google', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Google OAuth Bearer token.' });
      return;
    }

    const googleAccessToken = authHeader.slice(7).trim();
    if (!googleAccessToken) {
      res.status(401).json({ error: 'Invalid Google OAuth Bearer token.' });
      return;
    }

    const verification = await fetchGoogleUserInfo(googleAccessToken);
    if (!verification.ok) {
      res.status(verification.status).json({ error: verification.error });
      return;
    }
    const googleProfile = verification.profile;

    const googleSub = sanitizeText(googleProfile.sub, 128);
    const email = sanitizeText(googleProfile.email, 160).toLowerCase();
    const fullName =
      sanitizeText(googleProfile.name, 80) ||
      (email.includes('@') ? email.split('@')[0] : 'RenalCare Patient');

    if (!googleSub || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(401).json({
        error: 'Google account did not provide a valid verified email address.',
      });
      return;
    }

    if (googleProfile.email_verified === false) {
      res.status(403).json({
        error: 'Please verify your Google Account email before signing in to RenalCare.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      createHdProfile?: boolean;
      hdProfile?: HdProfileInputBody;
    };

    const existing = db
      .prepare(
        'SELECT id, full_name, email, password_hash, password_salt, auth_provider, google_sub, login_alerts_enabled, created_at FROM accounts WHERE google_sub = ? OR email = ?',
      )
      .get(googleSub, email) as DbAccountRow | undefined;

    if (existing) {
      if (!existing.google_sub || existing.auth_provider === 'password') {
        const nextProvider =
          existing.auth_provider === 'password' ? 'password+google' : 'google';
        db.prepare(
          'UPDATE accounts SET google_sub = COALESCE(google_sub, ?), auth_provider = ? WHERE id = ?',
        ).run(googleSub, nextProvider, existing.id);
        existing.google_sub = existing.google_sub ?? googleSub;
        existing.auth_provider = nextProvider;
      }

      const loginMeta = extractRequestLoginMeta(req);
      const loginEmailStatus = await sendLoginInfoEmail({
        accountId: existing.id,
        toEmail: existing.email,
        fullName: existing.full_name,
        authProvider: 'google',
        loginAtIso: new Date().toISOString(),
        deviceLabel: loginMeta.deviceLabel,
        maskedIp: loginMeta.maskedIp,
        loginAlertsEnabled: existing.login_alerts_enabled !== 0,
      });

      const token = signSessionToken({ id: existing.id, email: existing.email });
      const { profiles, quickContactsByProfileId } = listAccountProfiles(existing.id);

      res.json({
        token,
        account: toPublicAccount(existing),
        profiles,
        quickContactsByProfileId,
        createdProfile: null,
        isNewAccount: false,
        loginEmailStatus,
      });
      return;
    }

    const accountId = `acct-${crypto.randomUUID()}`;
    const createdAt = new Date().toISOString();
    const createHdProfile = body.createHdProfile !== false;
    let createdProfile: Record<string, unknown> | null = null;

    try {
      db.exec('BEGIN');
      db.prepare(
        "INSERT INTO accounts (id, full_name, email, password_hash, password_salt, auth_provider, google_sub, login_alerts_enabled, created_at) VALUES (?, ?, ?, '', '', 'google', ?, 1, ?)",
      ).run(accountId, fullName, email, googleSub, createdAt);

      if (createHdProfile) {
        const inputProfile = body.hdProfile ?? {};
        const built = buildHdCareProfile(accountId, fullName, inputProfile);
        createdProfile = built.profile;
        db.prepare(
          'INSERT INTO care_profiles (id, account_id, profile_json, quick_contacts_json, created_at) VALUES (?, ?, ?, ?, ?)',
        ).run(
          built.profile.id,
          accountId,
          JSON.stringify(built.profile),
          JSON.stringify(built.quickContacts),
          createdAt,
        );
        seedWorkspaceRecords(accountId, built.profile.id, built.initialMonthlyLabs);
        seedAutomationsForProfile(accountId, built.profile.id, inputProfile);
        ensureDialysisScheduleForProfile(accountId, built.profile.id);
      }

      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure
      }
      logger.error('google_account_creation_failed', { requestId: req.requestId, errorName: err instanceof Error ? err.name : 'UnknownError' });
      res.status(500).json({ error: 'Could not create your Google-linked account right now.' });
      return;
    }

    const accountRow: DbAccountRow = {
      id: accountId,
      full_name: fullName,
      email,
      password_hash: '',
      password_salt: '',
      auth_provider: 'google',
      google_sub: googleSub,
      login_alerts_enabled: 1,
      created_at: createdAt,
    };

    const profileSummary =
      createdProfile && typeof createdProfile.modalityLabel === 'string'
        ? `${createdProfile.displayName || fullName} (${createdProfile.modalityLabel})`
        : undefined;
    const welcomeEmailStatus = await sendWelcomeEmail({
      accountId,
      toEmail: email,
      fullName,
      authProvider: 'google',
      profileSummary,
    });

    const token = signSessionToken({ id: accountId, email });
    const { profiles, quickContactsByProfileId } = listAccountProfiles(accountId);

    res.status(201).json({
      token,
      account: toPublicAccount(accountRow),
      profiles,
      quickContactsByProfileId,
      createdProfile,
      isNewAccount: true,
      welcomeEmailStatus,
    });
  });

  app.post('/api/auth/forgot-password', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { email?: string };
    const email = sanitizeText(body.email, 160).toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const emailDeliveryConfigured = Boolean(process.env.RESEND_API_KEY?.trim());
    const genericMessage = emailDeliveryConfigured
      ? 'If an account matches that email, a 6-digit verification code has been sent to your inbox.'
      : 'Verification request recorded. Configure RESEND_API_KEY in .env to deliver reset codes by email, or verify your email with Google Sign-In below.';

    const accountRow = db
      .prepare(
        'SELECT id, full_name, email, password_hash, password_salt, auth_provider, google_sub, login_alerts_enabled, created_at FROM accounts WHERE email = ?',
      )
      .get(email) as DbAccountRow | undefined;

    if (!accountRow) {
      res.json({
        ok: true,
        emailDeliveryConfigured,
        message: genericMessage,
      });
      return;
    }

    const code = crypto.randomInt(100000, 1000000).toString();
    const { hash: codeHash, salt: codeSalt } = hashPassword(code);
    const nowIso = new Date().toISOString();
    const expiresAt = Date.now() + 15 * 60 * 1000;
    const resetId = `rst-${crypto.randomUUID()}`;

    try {
      db.exec('BEGIN');
      db.prepare(
        'UPDATE password_reset_tokens SET used_at = ? WHERE account_id = ? AND used_at IS NULL',
      ).run(nowIso, accountRow.id);
      db.prepare(
        'INSERT INTO password_reset_tokens (id, account_id, email, code_hash, code_salt, attempts, expires_at, used_at, created_at) VALUES (?, ?, ?, ?, ?, 0, ?, NULL, ?)',
      ).run(resetId, accountRow.id, email, codeHash, codeSalt, expiresAt, nowIso);
      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback error
      }
      logger.error('password_reset_record_create_failed', { requestId: req.requestId, errorName: err instanceof Error ? err.name : 'UnknownError' });
      res.status(500).json({ error: 'Unable to initiate password reset right now.' });
      return;
    }

    if (emailDeliveryConfigured) {
      try {
        await sendResetVerificationEmail(
          accountRow.email,
          accountRow.full_name,
          code,
          accountRow.id,
        );
      } catch (err: unknown) {
        res.status(502).json({
          error:
            err instanceof Error
              ? err.message
              : 'Could not send the verification email right now.',
        });
        return;
      }
    }

    res.json({
      ok: true,
      emailDeliveryConfigured,
      message: genericMessage,
    });
  });

  app.post('/api/auth/reset-password', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      email?: string;
      code?: string;
      newPassword?: string;
    };

    const email = sanitizeText(body.email, 160).toLowerCase();
    const code = typeof body.code === 'string' ? body.code.trim() : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    if (!/^\d{6}$/.test(code)) {
      res.status(400).json({ error: 'Enter the 6-digit verification code from your email.' });
      return;
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({
        error: 'New password must be between 8 and 128 characters.',
      });
      return;
    }

    const resetRow = db
      .prepare(
        'SELECT id, account_id, email, code_hash, code_salt, attempts, expires_at, used_at, created_at FROM password_reset_tokens WHERE email = ? AND used_at IS NULL ORDER BY created_at DESC LIMIT 1',
      )
      .get(email) as DbPasswordResetRow | undefined;

    if (!resetRow || resetRow.expires_at <= Date.now()) {
      res.status(400).json({
        error: 'Verification code is invalid or expired. Please request a new code.',
      });
      return;
    }

    if (resetRow.attempts >= 5) {
      res.status(429).json({
        error: 'Too many incorrect verification attempts. Please request a new reset code.',
      });
      return;
    }

    db.prepare('UPDATE password_reset_tokens SET attempts = attempts + 1 WHERE id = ?').run(
      resetRow.id,
    );

    if (!verifyPassword(code, resetRow.code_hash, resetRow.code_salt)) {
      res.status(400).json({
        error: 'Verification code is incorrect. Please check your email and try again.',
      });
      return;
    }

    const { hash, salt } = hashPassword(newPassword);
    const nowIso = new Date().toISOString();

    try {
      db.exec('BEGIN');
      db.prepare(
        "UPDATE accounts SET password_hash = ?, password_salt = ?, auth_provider = CASE WHEN auth_provider = 'google' THEN 'password+google' ELSE auth_provider END WHERE id = ?",
      ).run(hash, salt, resetRow.account_id);
      db.prepare(
        'UPDATE password_reset_tokens SET used_at = ? WHERE account_id = ? AND used_at IS NULL',
      ).run(nowIso, resetRow.account_id);
      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure
      }
      logger.error('password_reset_update_failed', { requestId: req.requestId, errorName: err instanceof Error ? err.name : 'UnknownError' });
      res.status(500).json({ error: 'Unable to update your password right now.' });
      return;
    }

    res.json({
      ok: true,
      message: 'Your password has been updated. You can now sign in with your new password.',
    });
  });

  app.post('/api/auth/reset-password-google', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Google OAuth verification token.' });
      return;
    }

    const googleAccessToken = authHeader.slice(7).trim();
    const body = (req.body ?? {}) as { newPassword?: string };
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({
        error: 'New password must be between 8 and 128 characters.',
      });
      return;
    }

    const verification = await fetchGoogleUserInfo(googleAccessToken);
    if (!verification.ok) {
      res.status(verification.status).json({ error: verification.error });
      return;
    }
    const googleProfile = verification.profile;

    const googleSub = sanitizeText(googleProfile.sub, 128);
    const email = sanitizeText(googleProfile.email, 160).toLowerCase();
    if (!googleSub || !email || googleProfile.email_verified !== true) {
      res.status(403).json({
        error: 'A verified Google email address is required to reset credentials.',
      });
      return;
    }

    const accountRow = db
      .prepare(
        'SELECT id, full_name, email, password_hash, password_salt, auth_provider, google_sub, created_at FROM accounts WHERE google_sub = ? OR email = ?',
      )
      .get(googleSub, email) as DbAccountRow | undefined;

    if (!accountRow) {
      res.status(404).json({
        error: 'No existing account matches that Google email address. Use Create Account instead.',
      });
      return;
    }

    const { hash, salt } = hashPassword(newPassword);
    const nextProvider =
      accountRow.auth_provider === 'google' || accountRow.auth_provider === 'password'
        ? 'password+google'
        : accountRow.auth_provider;
    const nowIso = new Date().toISOString();

    db.exec('BEGIN');
    try {
      db.prepare(
        'UPDATE accounts SET password_hash = ?, password_salt = ?, google_sub = COALESCE(google_sub, ?), auth_provider = ? WHERE id = ?',
      ).run(hash, salt, googleSub, nextProvider, accountRow.id);
      db.prepare(
        'UPDATE password_reset_tokens SET used_at = ? WHERE account_id = ? AND used_at IS NULL',
      ).run(nowIso, accountRow.id);
      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback
      }
      logger.error('google_password_reset_failed', { requestId: req.requestId, errorName: err instanceof Error ? err.name : 'UnknownError' });
      res.status(500).json({ error: 'Could not reset password right now.' });
      return;
    }

    res.json({
      ok: true,
      email: accountRow.email,
      message: 'Your Google email was verified and your password has been updated.',
    });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const { profiles, quickContactsByProfileId } = listAccountProfiles(accountRow.id);
    res.json({
      account: toPublicAccount(accountRow),
      profiles,
      quickContactsByProfileId,
    });
  });

  app.get('/api/auth/email-notifications', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    res.json(listAccountEmailState(accountRow.id));
  });

  app.patch('/api/auth/email-notifications', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const body = (req.body ?? {}) as { loginAlertsEnabled?: boolean };
    if (typeof body.loginAlertsEnabled !== 'boolean') {
      res.status(400).json({ error: 'Provide loginAlertsEnabled as a boolean.' });
      return;
    }

    db.prepare('UPDATE accounts SET login_alerts_enabled = ? WHERE id = ?').run(
      body.loginAlertsEnabled ? 1 : 0,
      accountRow.id,
    );

    res.json(listAccountEmailState(accountRow.id));
  });

  app.patch('/api/auth/account', async (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const body = (req.body ?? {}) as {
      fullName?: string;
      email?: string;
      currentPassword?: string;
    };

    const nextFullName =
      body.fullName !== undefined
        ? sanitizeText(body.fullName, 80)
        : accountRow.full_name;
    const nextEmail =
      body.email !== undefined
        ? sanitizeText(body.email, 160).toLowerCase()
        : accountRow.email;

    if (nextFullName.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const emailChanged = nextEmail !== accountRow.email;
    const nameChanged = nextFullName !== accountRow.full_name;

    if (!emailChanged && !nameChanged) {
      const token = signSessionToken({ id: accountRow.id, email: accountRow.email });
      res.json({
        token,
        account: toPublicAccount(accountRow),
        emailChanged: false,
        message: 'Account details are already up to date.',
      });
      return;
    }

    if (emailChanged) {
      const hasPassword = Boolean(accountRow.password_hash && accountRow.password_salt);
      if (!hasPassword) {
        res.status(403).json({
          error:
            'Google Sign-In accounts must set a local password below before changing the sign-in email.',
        });
        return;
      }

      const currentPassword =
        typeof body.currentPassword === 'string' ? body.currentPassword : '';
      if (!currentPassword) {
        res.status(401).json({
          error: 'Enter your current password to confirm an email address change.',
        });
        return;
      }
      if (!verifyPassword(currentPassword, accountRow.password_hash, accountRow.password_salt)) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }

      const duplicate = db
        .prepare('SELECT id FROM accounts WHERE email = ? AND id != ?')
        .get(nextEmail, accountRow.id) as { id: string } | undefined;
      if (duplicate) {
        res.status(409).json({
          error: 'Another account already uses that email address.',
        });
        return;
      }
    }

    const previousEmail = accountRow.email;
    const nowIso = new Date().toISOString();

    db.exec('BEGIN');
    try {
      db.prepare('UPDATE accounts SET full_name = ?, email = ? WHERE id = ?').run(
        nextFullName,
        nextEmail,
        accountRow.id,
      );
      if (emailChanged) {
        db.prepare(
          'UPDATE password_reset_tokens SET used_at = ? WHERE account_id = ? AND used_at IS NULL',
        ).run(nowIso, accountRow.id);
      }
      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback error
      }
      logger.error('account_update_failed', { requestId: req.requestId, errorName: err instanceof Error ? err.name : 'UnknownError' });
      res.status(500).json({ error: 'Unable to update your account details right now.' });
      return;
    }

    const updatedAccountRow: DbAccountRow = {
      ...accountRow,
      full_name: nextFullName,
      email: nextEmail,
    };

    const emailNoticeStatus = emailChanged
      ? await sendSecurityChangeEmail({
          accountId: accountRow.id,
          toEmail: nextEmail,
          fullName: nextFullName,
          changeKind: 'email_changed',
          previousEmail,
          newEmail: nextEmail,
        })
      : undefined;

    if (emailChanged && previousEmail !== nextEmail) {
      void sendSecurityChangeEmail({
        accountId: accountRow.id,
        toEmail: previousEmail,
        fullName: nextFullName,
        changeKind: 'email_changed',
        previousEmail,
        newEmail: nextEmail,
      });
    }

    const token = signSessionToken({ id: accountRow.id, email: nextEmail });
    res.json({
      token,
      account: toPublicAccount(updatedAccountRow),
      emailChanged,
      emailNoticeStatus,
      message: emailChanged
        ? `Account updated and sign-in email changed to ${nextEmail}.`
        : 'Account display name updated.',
    });
  });

  app.post('/api/auth/change-password', async (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const body = (req.body ?? {}) as {
      currentPassword?: string;
      newPassword?: string;
    };

    const currentPassword =
      typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({
        error: 'New password must be between 8 and 128 characters.',
      });
      return;
    }

    const hasPassword = Boolean(accountRow.password_hash && accountRow.password_salt);
    if (hasPassword) {
      if (!currentPassword) {
        res.status(401).json({ error: 'Enter your current password.' });
        return;
      }
      if (!verifyPassword(currentPassword, accountRow.password_hash, accountRow.password_salt)) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
      if (currentPassword === newPassword) {
        res.status(400).json({
          error: 'Choose a new password that differs from your current password.',
        });
        return;
      }
    }

    const { hash, salt } = hashPassword(newPassword);
    const nextProvider =
      accountRow.auth_provider === 'google'
        ? 'password+google'
        : accountRow.auth_provider || 'password';
    const nowIso = new Date().toISOString();

    db.exec('BEGIN');
    try {
      db.prepare(
        'UPDATE accounts SET password_hash = ?, password_salt = ?, auth_provider = ? WHERE id = ?',
      ).run(hash, salt, nextProvider, accountRow.id);
      db.prepare(
        'UPDATE password_reset_tokens SET used_at = ? WHERE account_id = ? AND used_at IS NULL',
      ).run(nowIso, accountRow.id);
      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure
      }
      logger.error('password_change_failed', { requestId: req.requestId, errorName: err instanceof Error ? err.name : 'UnknownError' });
      res.status(500).json({ error: 'Unable to update your password right now.' });
      return;
    }

    const updatedAccountRow: DbAccountRow = {
      ...accountRow,
      password_hash: hash,
      password_salt: salt,
      auth_provider: nextProvider,
    };

    const emailNoticeStatus = await sendSecurityChangeEmail({
      accountId: accountRow.id,
      toEmail: accountRow.email,
      fullName: accountRow.full_name,
      changeKind: 'password_changed',
    });

    res.json({
      ok: true,
      account: toPublicAccount(updatedAccountRow),
      emailNoticeStatus,
      message: hasPassword
        ? 'Your password has been updated.'
        : 'A local password has been added to your account.',
    });
  });
}
