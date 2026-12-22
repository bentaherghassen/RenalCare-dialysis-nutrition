import crypto from 'crypto';
import type { Request } from 'express';
import { SESSION_SECRET, TOKEN_TTL_MS } from '../../config/env.ts';
import { db, type DbAccountRow } from '../../db/sqlite.ts';

export interface TokenPayload {
  sub: string;
  email: string;
  exp: number;
}

export function signSessionToken(account: { id: string; email: string }): string {
  const payload: TokenPayload = {
    sub: account.id,
    email: account.email,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as TokenPayload;
    if (!parsed.sub || !parsed.email || typeof parsed.exp !== 'number') {
      return null;
    }
    if (parsed.exp <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

export function isSessionTokenRevoked(token: string): boolean {
  const tokenHash = hashSessionToken(token);
  const row = db
    .prepare(
      'SELECT 1 AS revoked FROM revoked_session_tokens WHERE token_hash = ? AND expires_at > ?',
    )
    .get(tokenHash, Date.now()) as { revoked: number } | undefined;
  return Boolean(row);
}

export function revokeSessionToken(token: string): boolean {
  const payload = verifySessionToken(token);
  if (!payload) return false;

  db.prepare(
    'INSERT OR IGNORE INTO revoked_session_tokens (token_hash, expires_at) VALUES (?, ?)',
  ).run(hashSessionToken(token), payload.exp);
  db.prepare('DELETE FROM revoked_session_tokens WHERE expires_at <= ?').run(Date.now());
  return true;
}

export function getAuthenticatedAccount(req: Request): DbAccountRow | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifySessionToken(token);
  if (!payload || isSessionTokenRevoked(token)) return null;

  const stmt = db.prepare(
    'SELECT id, full_name, email, password_hash, password_salt, auth_provider, google_sub, login_alerts_enabled, created_at FROM accounts WHERE id = ?',
  );
  const row = stmt.get(payload.sub) as DbAccountRow | undefined;
  return row ?? null;
}

export function toPublicAccount(row: DbAccountRow) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    authProvider: row.auth_provider || 'password',
    hasPassword: Boolean(row.password_hash && row.password_salt),
    loginAlertsEnabled: row.login_alerts_enabled !== 0,
    createdAt: row.created_at,
  };
}
