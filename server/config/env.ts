import 'dotenv/config';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import { logger } from '../shared/logger.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolve workspace root reliably whether started from project root or module directory
export const PROJECT_ROOT = path.resolve(__dirname, '../..');
export const FRONTEND_ROOT = path.resolve(PROJECT_ROOT, 'frontend');
export const DIST_DIR = path.resolve(PROJECT_ROOT, 'dist');

export const PORT = Number(process.env.PORT || 3000);

export const DEFAULT_DB_PATH = path.resolve(PROJECT_ROOT, 'data/renalcare.db');
const rawDbPath = process.env.DB_PATH?.trim() || 'data/renalcare.db';
export const DB_PATH = path.resolve(PROJECT_ROOT, rawDbPath);
export const LEGACY_DB_PATH = path.resolve(PROJECT_ROOT, 'renalcare.db');
if (
  DB_PATH !== path.resolve(PROJECT_ROOT, 'renalcare.db') &&
  !DB_PATH.startsWith(PROJECT_ROOT + path.sep)
) {
  throw new Error('DB_PATH must resolve inside the application directory.');
}

const configuredSessionSecret = process.env.SESSION_SECRET?.trim();
if (process.env.NODE_ENV === 'production' && (!configuredSessionSecret || configuredSessionSecret.length < 32)) {
  throw new Error('SESSION_SECRET must be configured with at least 32 characters in production.');
}
export const SESSION_SECRET = configuredSessionSecret || crypto.randomBytes(32).toString('hex');

export const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7;

export interface FcmServiceAccountConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

export function getFcmServiceAccountConfig(): FcmServiceAccountConfig | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      const projectId = (
        parsed.project_id ||
        process.env.FIREBASE_PROJECT_ID ||
        process.env.VITE_FIREBASE_PROJECT_ID ||
        ''
      ).trim();
      const clientEmail = (parsed.client_email || '').trim();
      const privateKey = (parsed.private_key || '').replace(/\\n/g, '\n').trim();
      if (projectId && clientEmail && privateKey) {
        return { projectId, clientEmail, privateKey };
      }
    } catch (err) {
      logger.warn('invalid_firebase_service_account_json', { errorName: err instanceof Error ? err.name : 'UnknownError' });
    }
  }

  const projectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    ''
  ).trim();
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || '').trim();
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '')
    .replace(/\\n/g, '\n')
    .trim();

  if (!projectId || !clientEmail || !privateKey) {
    return null;
  }

  return { projectId, clientEmail, privateKey };
}

export function getWhatsAppEnvConfig() {
  const accessToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const verifyToken = (process.env.WHATSAPP_VERIFY_TOKEN || '').trim();
  const appSecret = (process.env.WHATSAPP_APP_SECRET || '').trim();
  return {
    configured: Boolean(accessToken && phoneNumberId),
    accessToken,
    phoneNumberId,
    verifyToken,
    appSecret,
  };
}

export function getTelegramEnvConfig() {
  const botToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const botUsername = (process.env.TELEGRAM_BOT_USERNAME || '').trim().replace(/^@/, '') || null;
  const webhookSecret = (process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();
  return {
    configured: Boolean(botToken),
    botToken,
    botUsername,
    webhookSecret,
  };
}
