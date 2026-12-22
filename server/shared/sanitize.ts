import { db } from '../db/sqlite.ts';

export const ALLOWED_BINARY_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
]);

export const ALLOWED_BILAN_MIMES = new Set([
  'application/pdf',
  ...ALLOWED_BINARY_IMAGE_MIMES,
]);

const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export { assertSafeEntityId, assertSafeSqlIdentifier } from './sqlSecurity.ts';

export function stripUnsafeTextVectors(value: string, maxLen = 4000): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<\s*\/?\s*(?:script|iframe|object|embed|svg|style)[^>]*>/gi, '')
    .replace(/\b(?:javascript|vbscript)\s*:/gi, '')
    .replace(/\bdata\s*:\s*text\/html\b/gi, '')
    .replace(/\bon(?:load|error|click|mouseover|focus|submit|input)\s*=/gi, '')
    .slice(0, maxLen);
}

export function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return stripUnsafeTextVectors(value, maxLen * 2)
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, maxLen);
}

export function sanitizeStructuredValue(
  value: unknown,
  maxDepth = 6,
  currentDepth = 0,
): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    return stripUnsafeTextVectors(value, 4000);
  }
  if (currentDepth >= maxDepth) {
    return null;
  }
  if (Array.isArray(value)) {
    return value
      .slice(0, 200)
      .map((item) => sanitizeStructuredValue(item, maxDepth, currentDepth + 1));
  }
  if (typeof value === 'object') {
    const cleanObj: Record<string, unknown> = {};
    const entries = Object.entries(value as Record<string, unknown>).slice(0, 64);
    for (const [key, val] of entries) {
      if (FORBIDDEN_OBJECT_KEYS.has(key)) continue;
      const safeKey = stripUnsafeTextVectors(key, 80).trim();
      if (!safeKey || FORBIDDEN_OBJECT_KEYS.has(safeKey)) continue;
      cleanObj[safeKey] = sanitizeStructuredValue(val, maxDepth, currentDepth + 1);
    }
    return cleanObj;
  }
  return null;
}

export function sanitizeRecordArray(
  raw: unknown,
  maxItems: number,
): Array<Record<string, unknown>> {
  if (!Array.isArray(raw)) return [];
  const results: Array<Record<string, unknown>> = [];
  for (const item of raw.slice(0, maxItems)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const cleaned = sanitizeStructuredValue(item, 6, 0);
    if (cleaned && typeof cleaned === 'object' && !Array.isArray(cleaned)) {
      results.push(cleaned as Record<string, unknown>);
    }
  }
  return results;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

export function clampFloat(value: unknown, fallback: number, min: number, max: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.round(Math.min(max, Math.max(min, num)) * 10) / 10;
}

export function optPositiveFloat(value: unknown, min: number, max: number): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) return undefined;
  return Math.round(num * 10) / 10;
}

export function computeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'HD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function sanitizePhoneOrId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().replace(/[\s\-()]/g, '');
  if (!/^\+?\d{7,16}$/.test(cleaned)) return '';
  return cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
}

export function maskDestinationPreview(
  channel: 'whatsapp' | 'telegram',
  destination: string,
): string {
  if (!destination) return 'Awaiting Telegram /link';
  if (channel === 'whatsapp') {
    if (destination.length <= 6) return destination;
    return `${destination.slice(0, 4)}••••${destination.slice(-3)}`;
  }
  if (destination.length <= 5) return destination;
  return `Chat ••${destination.slice(-4)}`;
}

export function sanitizeLabMarker(val: unknown, maxVal = 10000): number | null {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0 || num > maxVal) return null;
  return Math.round(num * 100) / 100;
}

export function parseSlotTimeToMinutes(label: string): number | null {
  const match = label.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toUpperCase();
  if (Number.isNaN(hours) || Number.isNaN(minutes) || minutes < 0 || minutes > 59) {
    return null;
  }
  if (meridiem === 'AM') {
    if (hours === 12) hours = 0;
  } else if (meridiem === 'PM') {
    if (hours < 12) hours += 12;
  }
  if (hours < 0 || hours > 23) return null;
  return hours * 60 + minutes;
}

export function computeLocalClock(timezoneOffsetMin: number): {
  dateKey: string;
  minutesSinceMidnight: number;
  weekday: number;
} {
  const clampedOffset = Math.max(-840, Math.min(840, Math.round(timezoneOffsetMin || 0)));
  const localMs = Date.now() - clampedOffset * 60 * 1000;
  const local = new Date(localMs);
  const year = local.getUTCFullYear();
  const month = String(local.getUTCMonth() + 1).padStart(2, '0');
  const day = String(local.getUTCDate()).padStart(2, '0');
  return {
    dateKey: `${year}-${month}-${day}`,
    minutesSinceMidnight: local.getUTCHours() * 60 + local.getUTCMinutes(),
    weekday: local.getUTCDay(),
  };
}

export function verifyProfileOwnership(accountId: string, profileId: string): boolean {
  const row = db
    .prepare('SELECT id FROM care_profiles WHERE id = ? AND account_id = ?')
    .get(profileId, accountId) as { id: string } | undefined;
  return Boolean(row);
}

export function getProfileDialysisWeekdays(accountId: string, profileId: string): Set<number> {
  const row = db
    .prepare('SELECT profile_json FROM care_profiles WHERE id = ? AND account_id = ?')
    .get(profileId, accountId) as { profile_json: string } | undefined;

  const days = new Set<number>();
  if (row) {
    try {
      const parsed = JSON.parse(row.profile_json) as { modalityLabel?: string };
      const label = parsed.modalityLabel || '';
      if (/\bSun\b/i.test(label)) days.add(0);
      if (/\bMon\b/i.test(label)) days.add(1);
      if (/\bTue\b/i.test(label)) days.add(2);
      if (/\bWed\b/i.test(label)) days.add(3);
      if (/\bThu\b/i.test(label)) days.add(4);
      if (/\bFri\b/i.test(label)) days.add(5);
      if (/\bSat\b/i.test(label)) days.add(6);
    } catch {
      // Ignore parse failure
    }
  }
  if (days.size === 0) {
    days.add(1);
    days.add(3);
    days.add(5);
  }
  return days;
}
