import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import type { NextFunction, Request, Response } from 'express';

const tmpDir = path.resolve(process.cwd(), 'tests/.tmp');
fs.mkdirSync(tmpDir, { recursive: true });
const testDbFile = path.join(tmpDir, `unit-security-${process.pid}-${Date.now()}.db`);
process.env.DB_PATH = path.relative(process.cwd(), testDbFile);

const { db } = await import('../../server/db/sqlite.ts');
const {
  ALLOWED_BILAN_MIMES,
  ALLOWED_BINARY_IMAGE_MIMES,
  assertSafeEntityId,
  assertSafeSqlIdentifier,
  sanitizeRecordArray,
  sanitizeStructuredValue,
  stripUnsafeTextVectors,
} = await import('../../server/shared/sanitize.ts');
const { createRateLimiter, resetRateLimitBuckets } = await import(
  '../../server/middleware/rateLimiter.ts'
);
const { buildContentSecurityPolicy } = await import(
  '../../server/middleware/securityHeaders.ts'
);
const {
  sanitizeMailtoHref,
  sanitizeSafeHref,
  sanitizeSafeImageSrc,
  sanitizeTelHref,
} = await import('../../frontend/src/shared/utils/safeUrl.ts');

after(() => {
  resetRateLimitBuckets();
  try {
    db.close();
  } catch {
    // Ignore close errors
  }
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    fs.rmSync(`${testDbFile}${suffix}`, { force: true });
  }
});

describe('XSS, script injection, and prototype pollution sanitization', () => {
  it('strips embedded script/iframe/svg tags, javascript: URIs, and inline event handlers', () => {
    const dirty =
      'Patient note <script>alert(1)</script> <img onerror=alert(1) src=x> javascript:alert(2) <iframe src="x"></iframe>';
    const cleaned = stripUnsafeTextVectors(dirty);
    assert.equal(cleaned.toLowerCase().includes('<script'), false);
    assert.equal(cleaned.toLowerCase().includes('<iframe'), false);
    assert.equal(cleaned.toLowerCase().includes('javascript:'), false);
    assert.equal(cleaned.toLowerCase().includes('onerror='), false);
    assert.ok(cleaned.includes('Patient note'));
  });

  it('drops prototype-pollution keys and caps nested JSON depth cleanly', () => {
    const parsedAttack = JSON.parse(
      '{"id":"note-1","__proto__":{"isAdmin":true},"constructor":{"polluted":1},"content":"Check phosphorus <script>bad()</script>"}',
    ) as unknown;

    const sanitized = sanitizeStructuredValue(parsedAttack) as Record<string, unknown>;
    assert.equal(Object.prototype.hasOwnProperty.call(sanitized, '__proto__'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(sanitized, 'constructor'), false);
    assert.equal(sanitized.id, 'note-1');
    assert.equal((sanitized.content as string).includes('<script'), false);

    const records = sanitizeRecordArray([parsedAttack, 'invalid-non-object', [1, 2]], 10);
    assert.equal(records.length, 1);
  });

  it('rejects SVG XML from binary image MIME allowlists', () => {
    assert.equal(ALLOWED_BINARY_IMAGE_MIMES.has('image/svg+xml'), false);
    assert.equal(ALLOWED_BILAN_MIMES.has('image/svg+xml'), false);
    assert.equal(ALLOWED_BINARY_IMAGE_MIMES.has('image/png'), true);
    assert.equal(ALLOWED_BILAN_MIMES.has('application/pdf'), true);
  });
});

describe('frontend URL and image source guards', () => {
  it('blocks javascript:, vbscript:, and data:text/html hrefs while allowing safe https/tel/mailto', () => {
    assert.equal(sanitizeSafeHref('javascript:alert(1)'), null);
    assert.equal(sanitizeSafeHref('vbscript:msgbox(1)'), null);
    assert.equal(sanitizeSafeHref('data:text/html,<script>alert(1)</script>'), null);
    assert.equal(sanitizeSafeHref('https://apps.apple.com/app/renalcare'), 'https://apps.apple.com/app/renalcare');
    assert.equal(sanitizeTelHref('+1 (555) 234-5678'), 'tel:+15552345678');
    assert.equal(sanitizeMailtoHref('support@renalcare.app'), 'mailto:support@renalcare.app');
    assert.equal(sanitizeMailtoHref('javascript:alert(1)'), null);
  });

  it('allows safe raster data URLs and blob URLs while blocking SVG data URLs', () => {
    assert.equal(
      sanitizeSafeImageSrc('data:image/jpeg;base64,/9j/4AAQSkZJRg=='),
      'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    );
    assert.equal(sanitizeSafeImageSrc('blob:https://example.com/1234'), 'blob:https://example.com/1234');
    assert.equal(sanitizeSafeImageSrc('data:image/svg+xml;base64,PHN2Zz4='), null);
    assert.equal(sanitizeSafeImageSrc('javascript:alert(1)'), null);
  });
});

describe('rate limiter and CSP policy', () => {
  it('blocks requests above maxRequests with 429 and RateLimit headers', () => {
    resetRateLimitBuckets();
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 2,
      message: 'Rate limit triggered',
      keyGenerator: () => 'unit-test-key',
    });

    const invoke = () => {
      const headers: Record<string, string> = {};
      let statusCode = 200;
      let payload: unknown = null;
      let nextCalled = false;

      const req = { path: '/api/auth/login', headers: {}, ip: '127.0.0.1' } as unknown as Request;
      const res = {
        setHeader(k: string, v: string) {
          headers[k] = v;
        },
        status(code: number) {
          statusCode = code;
          return this;
        },
        json(body: unknown) {
          payload = body;
          return this;
        },
      } as unknown as Response;

      limiter(req, res, (() => {
        nextCalled = true;
      }) as NextFunction);

      return { headers, statusCode, payload, nextCalled };
    };

    const first = invoke();
    assert.equal(first.nextCalled, true);
    assert.equal(first.headers['RateLimit-Remaining'], '1');

    const second = invoke();
    assert.equal(second.nextCalled, true);
    assert.equal(second.headers['RateLimit-Remaining'], '0');

    const third = invoke();
    assert.equal(third.nextCalled, false);
    assert.equal(third.statusCode, 429);
    assert.equal((third.payload as { error: string }).error, 'Rate limit triggered');
    assert.ok(third.headers['Retry-After']);
  });

  it('disallows unsafe-eval and plugin objects in Content-Security-Policy', () => {
    const prodCsp = buildContentSecurityPolicy(true);
    assert.equal(prodCsp.includes('unsafe-eval'), false);
    assert.equal(prodCsp.includes("object-src 'none'"), true);
    assert.equal(prodCsp.includes("base-uri 'self'"), true);
    assert.equal(prodCsp.includes("unsafe-inline"), true); // allowed in style-src, not script-src
    assert.equal(
      prodCsp.includes("script-src 'self' https://apis.google.com https://accounts.google.com https://www.gstatic.com;"),
      true,
    );
  });
});

describe('SQL injection identifier and parameter guards', () => {
  it('blocks SQL meta-characters and non-allowlisted identifiers in SQL identifier guard', () => {
    const allowedTables = new Set(['accounts', 'care_profiles']);
    assert.equal(assertSafeSqlIdentifier('accounts', allowedTables), 'accounts');
    assert.throws(() => assertSafeSqlIdentifier('accounts; DROP TABLE accounts;--', allowedTables));
    assert.throws(() => assertSafeSqlIdentifier("accounts' OR '1'='1", allowedTables));
    assert.throws(() => assertSafeSqlIdentifier('unknown_table', allowedTables));
    assert.throws(() => assertSafeSqlIdentifier('123invalid', allowedTables));
  });

  it('rejects SQL injection attempts in entity ID parameters while allowing safe IDs', () => {
    assert.equal(assertSafeEntityId('hd-a1b2c3d4'), 'hd-a1b2c3d4');
    assert.equal(assertSafeEntityId('acct_123.profile'), 'acct_123.profile');
    assert.equal(assertSafeEntityId("p-1' OR '1'='1"), '');
    assert.equal(assertSafeEntityId('p-1; DROP TABLE care_profiles;--'), '');
    assert.equal(assertSafeEntityId('p-1 UNION SELECT * FROM accounts'), '');
  });
});
