import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import type { Request } from 'express';

const tmpDir = path.resolve(process.cwd(), 'tests/.tmp');
fs.mkdirSync(tmpDir, { recursive: true });
const testDbFile = path.join(tmpDir, `unit-fcm-session-${process.pid}-${Date.now()}.db`);
process.env.DB_PATH = path.relative(process.cwd(), testDbFile);
process.env.SESSION_SECRET = 'test-session-secret-only';

const { SESSION_SECRET } = await import('../../server/config/env.ts');
const { signSessionToken, verifySessionToken } = await import(
  '../../server/modules/auth/session.service.ts'
);
const { isPhosphateBinderMed } = await import(
  '../../server/modules/notifications/fcm.service.ts'
);
const { extractRequestLoginMeta } = await import(
  '../../server/modules/notifications/email.service.ts'
);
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

describe('session token signing and verification', () => {
  it('signs and verifies valid HMAC session tokens', () => {
    const token = signSessionToken({ id: 'acc-123', email: 'patient@example.com' });
    const payload = verifySessionToken(token);
    assert.ok(payload);
    assert.equal(payload.sub, 'acc-123');
    assert.equal(payload.email, 'patient@example.com');
    assert.ok(payload.exp > Date.now());
  });

  it('rejects tampered, malformed, or expired session tokens', () => {
    const token = signSessionToken({ id: 'acc-123', email: 'patient@example.com' });
    const [body, sig] = token.split('.');
    const flippedSig = `${sig.slice(0, -1)}${sig.endsWith('a') ? 'b' : 'a'}`;

    assert.equal(verifySessionToken(`${body}.${flippedSig}`), null);
    assert.equal(verifySessionToken('invalid-token'), null);

    const expiredBody = Buffer.from(
      JSON.stringify({ sub: 'acc-123', email: 'patient@example.com', exp: Date.now() - 10_000 }),
      'utf8',
    ).toString('base64url');
    const expiredSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(expiredBody)
      .digest('base64url');
    assert.equal(verifySessionToken(`${expiredBody}.${expiredSig}`), null);
  });
});

describe('phosphate binder classification', () => {
  it('detects phosphate binders by frequency, medication brand, or clinical note', () => {
    assert.equal(isPhosphateBinderMed('Sevelamer Carbonate', '', 'Daily'), true);
    assert.equal(isPhosphateBinderMed('Renvela', '', ''), true);
    assert.equal(isPhosphateBinderMed('Custom Pill', 'Take with meals', 'With Every Meal'), true);
    assert.equal(isPhosphateBinderMed('Chélateur de phosphore', '', ''), true);
    assert.equal(isPhosphateBinderMed('Velphoro', 'Sucroferric oxyhydroxide', ''), true);
  });

  it('does not misclassify antihypertensives or ESA meds as phosphate binders', () => {
    assert.equal(isPhosphateBinderMed('Lisinopril', 'Blood pressure control', 'Once Daily'), false);
    assert.equal(isPhosphateBinderMed('Epoetin Alfa', 'During HD session', '3x Weekly'), false);
  });
});

describe('login metadata extraction', () => {
  it('parses browser/OS from User-Agent and masks IPv4 and IPv6 addresses', () => {
    const fakeReq = {
      headers: {
        'user-agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/128.0.0.0 Safari/537.36',
        'x-forwarded-for': '203.0.113.42, 10.0.0.1',
      },
      ip: '127.0.0.1',
    } as unknown as Request;

    const meta = extractRequestLoginMeta(fakeReq);
    assert.equal(meta.deviceLabel, 'Google Chrome on macOS');
    assert.equal(meta.maskedIp, '203.0.113.***');

    const ipv6Req = {
      headers: {
        'user-agent': 'okhttp/4.12.0 Expo',
        'x-forwarded-for': '2001:0db8:85a3:0000:0000:8a2e:0370:7334',
      },
    } as unknown as Request;
    const mobileMeta = extractRequestLoginMeta(ipv6Req);
    assert.equal(mobileMeta.deviceLabel, 'RenalCare Mobile App');
    assert.equal(mobileMeta.maskedIp, '2001:0db8::***');
  });
});
