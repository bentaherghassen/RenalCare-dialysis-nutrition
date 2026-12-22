import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';

const tmpDir = path.resolve(process.cwd(), 'tests/.tmp');
fs.mkdirSync(tmpDir, { recursive: true });
const testDbFile = path.join(tmpDir, `unit-sanitize-${process.pid}-${Date.now()}.db`);
process.env.DB_PATH = path.relative(process.cwd(), testDbFile);

const {
  clampFloat,
  clampInt,
  computeInitials,
  computeLocalClock,
  escapeHtml,
  maskDestinationPreview,
  optPositiveFloat,
  parseSlotTimeToMinutes,
  sanitizeLabMarker,
  sanitizePhoneOrId,
  sanitizeText,
} = await import('../../server/shared/sanitize.ts');
const { db } = await import('../../server/db/sqlite.ts');

after(() => {
  try {
    db.close();
  } catch {
    // Ignore close errors
  }
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    fs.rmSync(`${testDbFile}${suffix}`, { force: true });
  }
});

describe('sanitize and clock helpers', () => {
  it('sanitizes whitespace and truncates text cleanly', () => {
    assert.equal(sanitizeText('   Maria   Elena   Rodriguez  ', 16), 'Maria Elena Rodr');
    assert.equal(sanitizeText(null, 20), '');
    assert.equal(sanitizeText(123, 20), '');
  });

  it('escapes HTML meta-characters to prevent XSS in email templates', () => {
    assert.equal(
      escapeHtml(`<script>alert("xss")</script> & 'quote'`),
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;quote&#39;',
    );
  });

  it('clamps integers, floats, and optional positive floats', () => {
    assert.equal(clampInt('125', 60, 0, 120), 120);
    assert.equal(clampInt('bad', 60, 0, 120), 60);
    assert.equal(clampFloat('72.36', 70, 30, 200), 72.4);
    assert.equal(optPositiveFloat('', 1, 200), undefined);
    assert.equal(optPositiveFloat(-5, 1, 200), undefined);
    assert.equal(optPositiveFloat('68.44', 1, 200), 68.4);
  });

  it('computes initials across single, multi-word, and empty names', () => {
    assert.equal(computeInitials('Marcus Thorne'), 'MT');
    assert.equal(computeInitials('Elena'), 'EL');
    assert.equal(computeInitials('   '), 'HD');
  });

  it('validates and masks phone numbers and Telegram chat IDs', () => {
    assert.equal(sanitizePhoneOrId('+1 (555) 234-5678'), '+15552345678');
    assert.equal(sanitizePhoneOrId('15552345678'), '+15552345678');
    assert.equal(sanitizePhoneOrId('abc'), '');
    assert.equal(maskDestinationPreview('whatsapp', '+15552345678'), '+155••••678');
    assert.equal(maskDestinationPreview('telegram', '987654321'), 'Chat ••4321');
    assert.equal(maskDestinationPreview('telegram', ''), 'Awaiting Telegram /link');
  });

  it('parses slot times into minutes since midnight', () => {
    assert.equal(parseSlotTimeToMinutes('12:00 AM'), 0);
    assert.equal(parseSlotTimeToMinutes('07:30 AM'), 450);
    assert.equal(parseSlotTimeToMinutes('12:00 PM'), 720);
    assert.equal(parseSlotTimeToMinutes('07:45 PM'), 1185);
    assert.equal(parseSlotTimeToMinutes('23:59'), 1439);
    assert.equal(parseSlotTimeToMinutes('25:00'), null);
    assert.equal(parseSlotTimeToMinutes('not-a-time'), null);
  });

  it('validates lab markers and computes local clock within bounds', () => {
    assert.equal(sanitizeLabMarker(4.855, 15), 4.86);
    assert.equal(sanitizeLabMarker(-1, 15), null);
    assert.equal(sanitizeLabMarker(99999, 100), null);

    const clock = computeLocalClock(0);
    assert.match(clock.dateKey, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(clock.minutesSinceMidnight >= 0 && clock.minutesSinceMidnight <= 1439);
    assert.ok(clock.weekday >= 0 && clock.weekday <= 6);
  });
});
