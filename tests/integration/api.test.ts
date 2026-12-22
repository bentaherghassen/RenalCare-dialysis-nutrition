import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { Server } from 'node:http';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

const tmpDir = path.resolve(process.cwd(), 'tests/.tmp');
fs.mkdirSync(tmpDir, { recursive: true });
const testDbFile = path.join(tmpDir, `integration-api-${process.pid}-${Date.now()}.db`);

process.env.DB_PATH = path.relative(process.cwd(), testDbFile);
process.env.NODE_ENV = 'production';
process.env.SESSION_SECRET = 'integration-test-session-secret-1';
delete process.env.RESEND_API_KEY;
delete process.env.GEMINI_API_KEY;
delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
delete process.env.FIREBASE_PROJECT_ID;
delete process.env.FIREBASE_CLIENT_EMAIL;
delete process.env.FIREBASE_PRIVATE_KEY;

const { createApp } = await import('../../server/app.ts');
const { db } = await import('../../server/db/sqlite.ts');

let server: Server;
let baseUrl = '';

async function apiJson<T = Record<string, unknown>>(
  pathname: string,
  options: RequestInit = {},
): Promise<{ status: number; body: T }> {
  const response = await fetch(`${baseUrl}${pathname}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const body = (await response.json()) as T;
  return { status: response.status, body };
}

before(async () => {
  const app = await createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  try {
    db.close();
  } catch {
    // Ignore close errors
  }
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    fs.rmSync(`${testDbFile}${suffix}`, { force: true });
  }
});

describe('RenalCare HTTP API integration', () => {
  it('reports healthy database status', async () => {
    const res = await apiJson<{ ok: boolean; database: string }>('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.database, 'sqlite');
  });

  it('serves robots.txt, sitemap.xml, and manifest.xml with dynamic canonical origin', async () => {
    process.env.APP_URL = 'https://care.renalcare.example';

    const robotsRes = await fetch(`${baseUrl}/robots.txt`);
    assert.equal(robotsRes.status, 200);
    assert.ok(robotsRes.headers.get('content-type')?.includes('text/plain'));
    const robotsTxt = await robotsRes.text();
    assert.ok(robotsTxt.includes('User-agent: *'));
    assert.ok(robotsTxt.includes('Disallow: /api/'));
    assert.ok(robotsTxt.includes('Sitemap: https://care.renalcare.example/sitemap.xml'));

    const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
    assert.equal(sitemapRes.status, 200);
    assert.ok(sitemapRes.headers.get('content-type')?.includes('application/xml'));
    const sitemapXml = await sitemapRes.text();
    assert.ok(sitemapXml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
    assert.ok(sitemapXml.includes('<loc>https://care.renalcare.example/about</loc>'));
    assert.ok(sitemapXml.includes('<loc>https://care.renalcare.example/medical-notes</loc>'));

    const manifestRes = await fetch(`${baseUrl}/manifest.xml`);
    assert.equal(manifestRes.status, 200);
    assert.ok(manifestRes.headers.get('content-type')?.includes('application/xml'));
    const manifestXml = await manifestRes.text();
    assert.ok(manifestXml.includes('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
    assert.ok(manifestXml.includes('<loc>https://care.renalcare.example/sitemap.xml</loc>'));

    delete process.env.APP_URL;
  });

  it('rejects unauthenticated requests across protected routes', async () => {
    for (const protectedPath of [
      '/api/auth/me',
      '/api/auth/email-notifications',
      '/api/fcm/status',
      '/api/fcm/dialysis-schedule?profileId=p-1',
      '/api/workspace/p-1',
      '/api/automations/state?profileId=p-1',
    ]) {
      const res = await apiJson(protectedPath);
      assert.equal(res.status, 401, `Expected 401 for ${protectedPath}`);
    }

    for (const postProtectedPath of [
      '/api/nutrition-scan',
      '/api/chat',
      '/api/billing/pay',
      '/api/labs/extract-bilan',
    ]) {
      const res = await apiJson(postProtectedPath, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      assert.equal(res.status, 401, `Expected 401 for POST ${postProtectedPath}`);
    }
  });

  it('revokes only the logged-out session token', async () => {
    const signup = await apiJson<{ token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Logout Test',
        email: 'logout-test@example.com',
        password: 'StrongPassword!2026',
        createHdProfile: false,
      }),
    });
    assert.equal(signup.status, 201);
    const token = signup.body.token;
    const headers = { Authorization: `Bearer ${token}` };

    const unauthenticatedLogout = await apiJson('/api/auth/logout', { method: 'POST' });
    assert.equal(unauthenticatedLogout.status, 401);

    const logout = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers,
    });
    assert.equal(logout.status, 204);

    const rejectedOldSession = await apiJson('/api/auth/me', { headers });
    assert.equal(rejectedOldSession.status, 401);

    const login = await apiJson<{ token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'logout-test@example.com',
        password: 'StrongPassword!2026',
      }),
    });
    assert.equal(login.status, 200);
    const newSession = await apiJson('/api/auth/me', {
      headers: { Authorization: `Bearer ${login.body.token}` },
    });
    assert.equal(newSession.status, 200);
  });

  it('returns a stable structured error envelope with a request identifier', async () => {
    const res = await apiJson<{ error: { code: string; message: string }; requestId: string }>('/api/chat', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, 'UNAUTHENTICATED');
    assert.ok(res.body.error.message);
    assert.ok(res.body.requestId);
  });

  it('rejects chat requests for profiles not owned by the authenticated account', async () => {
    const owner = await apiJson<{ token: string; profiles: Array<{ id: string }> }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ fullName: 'Chat Owner', email: 'chat-owner@example.com', password: 'StrongPassword!2026' }),
    });
    const other = await apiJson<{ token: string; profiles: Array<{ id: string }> }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ fullName: 'Other Patient', email: 'chat-other@example.com', password: 'StrongPassword!2026' }),
    });
    assert.equal(owner.status, 201);
    assert.equal(other.status, 201);
    const denied = await apiJson<{ error: { code: string; message: string } }>('/api/chat', {
      method: 'POST',
      headers: { Authorization: `Bearer ${other.body.token}` },
      body: JSON.stringify({
        profileId: owner.body.profiles[0].id,
        cadence: 'dialysis_day',
        messages: [{ role: 'user', text: 'Summarize my records.' }],
        patientContext: { displayName: 'Forged patient context' },
      }),
    });
    assert.equal(denied.status, 404);
    assert.equal(denied.body.error.code, 'PROFILE_NOT_FOUND');
  });

  it('enforces defensive HTTP security headers, blocks rogue CORS origins, and rejects unsafe webhook challenges', async () => {
    const healthRaw = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRaw.headers.get('x-powered-by'), null);
    assert.equal(healthRaw.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRaw.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.ok(healthRaw.headers.get('content-security-policy')?.includes("object-src 'none'"));
    assert.ok(healthRaw.headers.get('cache-control')?.includes('no-store'));

    const rogueCors = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        Origin: 'https://evil-attacker.example',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: 'x@example.com', password: 'password123' }),
    });
    assert.equal(rogueCors.status, 403);

    const lanExpoPreflight = await fetch(`${baseUrl}/api/health`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://192.168.1.42:8081',
      },
    });
    assert.equal(lanExpoPreflight.status, 204);
    assert.equal(
      lanExpoPreflight.headers.get('access-control-allow-origin'),
      'http://192.168.1.42:8081',
    );

    process.env.EXPO_WEB_URL = 'https://mobile-web.renalcare.example';
    const configuredOriginRes = await fetch(`${baseUrl}/api/health`, {
      method: 'GET',
      headers: {
        Origin: 'https://mobile-web.renalcare.example',
      },
    });
    assert.equal(configuredOriginRes.status, 200);
    assert.equal(
      configuredOriginRes.headers.get('access-control-allow-origin'),
      'https://mobile-web.renalcare.example',
    );
    delete process.env.EXPO_WEB_URL;

    process.env.WHATSAPP_VERIFY_TOKEN = 'test-verify-token';
    const xssChallenge = await fetch(
      `${baseUrl}/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=test-verify-token&hub.challenge=${encodeURIComponent('<script>alert(1)</script>')}`,
    );
    assert.equal(xssChallenge.status, 400);
    delete process.env.WHATSAPP_VERIFY_TOKEN;
  });

  it('handles signup, welcome/login email logs, strict user isolation, and HD/binder FCM flows', async () => {
    // 1. Register User A
    const signupA = await apiJson<{
      token: string;
      account: { id: string; email: string; loginAlertsEnabled: boolean; password_hash?: string };
      profiles: Array<{ id: string }>;
      welcomeEmailStatus: { status: string };
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Alice Nephro',
        email: 'alice.test@example.com',
        password: 'StrongPassword!2026',
        profileName: 'Alice HD Profile',
        modality: 'HD',
        dryWeightKg: 64.5,
      }),
    });
    assert.equal(signupA.status, 201);
    assert.ok(signupA.body.token);
    assert.equal(signupA.body.account.password_hash, undefined);
    assert.equal(signupA.body.account.loginAlertsEnabled, true);
    assert.equal(signupA.body.profiles.length, 1);
    assert.equal(signupA.body.welcomeEmailStatus.status, 'skipped');

    const tokenA = signupA.body.token;
    const profileA = signupA.body.profiles[0].id;
    const authHeadersA = { Authorization: `Bearer ${tokenA}` };

    // 2. Duplicate registration returns 409
    const dupSignup = await apiJson('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Alice Clone',
        email: 'alice.test@example.com',
        password: 'StrongPassword!2026',
      }),
    });
    assert.equal(dupSignup.status, 409);

    // 3. Login User A -> creates login_alert audit entry
    const loginA = await apiJson<{
      token: string;
      loginEmailStatus: { status: string };
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'alice.test@example.com',
        password: 'StrongPassword!2026',
      }),
    });
    assert.equal(loginA.status, 200);
    assert.equal(loginA.body.loginEmailStatus.status, 'skipped');

    // 4. Toggle login alerts off and verify state
    const toggleRes = await apiJson<{ loginAlertsEnabled: boolean }>(
      '/api/auth/email-notifications',
      {
        method: 'PATCH',
        headers: authHeadersA,
        body: JSON.stringify({ loginAlertsEnabled: false }),
      },
    );
    assert.equal(toggleRes.status, 200);
    assert.equal(toggleRes.body.loginAlertsEnabled, false);

    const emailAudit = await apiJson<{
      loginAlertsEnabled: boolean;
      recentEmails: Array<{ emailType: string }>;
    }>('/api/auth/email-notifications', { headers: authHeadersA });
    assert.equal(emailAudit.status, 200);
    assert.equal(emailAudit.body.loginAlertsEnabled, false);
    assert.ok(emailAudit.body.recentEmails.some((e) => e.emailType === 'welcome'));
    assert.ok(emailAudit.body.recentEmails.some((e) => e.emailType === 'login_alert'));

    // 5. Register FCM device, save HD schedule, trigger HD + Binder + Med pushes
    const regDevice = await apiJson('/api/fcm/register-token', {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        profileId: profileA,
        token: 'fcm_test_token_device_1234567890',
        platform: 'android',
        deviceLabel: 'Pixel Test Device',
      }),
    });
    assert.equal(regDevice.status, 201);

    const saveHd = await apiJson<{
      dialysisSchedule: { weekdays: number[]; sessionTime: string; leadMinutes: number };
    }>('/api/fcm/dialysis-schedule', {
      method: 'PUT',
      headers: authHeadersA,
      body: JSON.stringify({
        profileId: profileA,
        enabled: true,
        modality: 'HD',
        scheduleLabel: 'Tue / Thu / Sat',
        weekdays: [2, 4, 6],
        sessionTime: '08:00 AM',
        leadMinutes: 45,
        timezoneOffsetMin: 0,
        dryWeightKg: 64.5,
        accessType: 'AV Fistula',
      }),
    });
    assert.equal(saveHd.status, 200);
    assert.deepEqual(saveHd.body.dialysisSchedule.weekdays, [2, 4, 6]);
    assert.equal(saveHd.body.dialysisSchedule.leadMinutes, 45);

    const hdPush = await apiJson<{
      logEntry: { status: string; category: string };
    }>('/api/fcm/trigger-dialysis', {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({ profileId: profileA }),
    });
    assert.equal(hdPush.status, 200);
    assert.equal(hdPush.body.logEntry.status, 'skipped');
    assert.equal(hdPush.body.logEntry.category, 'hemodialysis');

    const binderPush = await apiJson('/api/fcm/trigger-medication', {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        profileId: profileA,
        medName: 'Sevelamer Carbonate',
        dose: '800 mg',
        frequency: 'With Every Meal',
        timeLabel: '12:30 PM',
      }),
    });
    assert.equal(binderPush.status, 200);

    const fcmStatus = await apiJson<{
      recentDispatches: Array<{ category: string; medName: string }>;
    }>(`/api/fcm/status?profileId=${encodeURIComponent(profileA)}`, {
      headers: authHeadersA,
    });
    assert.equal(fcmStatus.status, 200);
    assert.ok(fcmStatus.body.recentDispatches.some((log) => log.category === 'hemodialysis'));
    assert.ok(
      fcmStatus.body.recentDispatches.some(
        (log) => log.category === 'binder' && log.medName.includes('Sevelamer'),
      ),
    );

    // 6. Reject SVG upload on nutrition scan (blocks SVG XSS uploads)
    const svgReject = await apiJson('/api/nutrition-scan', {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        imageBase64: Buffer.from('<svg onload="alert(1)"></svg>').toString('base64'),
        mimeType: 'image/svg+xml',
      }),
    });
    assert.ok(svgReject.status === 400 || svgReject.status === 500);

    // 7. Strict multi-user data isolation: Register User B and attempt to access User A's profile & billing
    const signupB = await apiJson<{ token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Bob Isolation',
        email: 'bob.test@example.com',
        password: 'AnotherStrongPassword!2026',
      }),
    });
    assert.equal(signupB.status, 201);
    const crossAccess = await apiJson(`/api/workspace/${encodeURIComponent(profileA)}`, {
      headers: { Authorization: `Bearer ${signupB.body.token}` },
    });
    assert.ok(crossAccess.status === 403 || crossAccess.status === 404);

    const crossBilling = await apiJson('/api/billing/pay', {
      method: 'POST',
      headers: { Authorization: `Bearer ${signupB.body.token}` },
      body: JSON.stringify({
        patientId: profileA,
        invoiceId: 'inv-1',
        amount: 25,
        remainingBalance: 50,
        methodLabel: 'Visa •••• 4242',
      }),
    });
    assert.equal(crossBilling.status, 404);

    // 8. SQL injection attempts on login and profile routes do not bypass auth or drop tables
    const sqliLogin = await apiJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: "alice.test@example.com' OR '1'='1",
        password: "' OR '1'='1",
      }),
    });
    assert.equal(sqliLogin.status, 401);

    const sqliProfilePatch = await apiJson(
      `/api/auth/profiles/${encodeURIComponent("p-1' OR '1'='1")}`,
      {
        method: 'PATCH',
        headers: authHeadersA,
        body: JSON.stringify({ displayName: 'Injected' }),
      },
    );
    assert.equal(sqliProfilePatch.status, 400);

    // 9. User management: Edit account display name, email, password, and care profile
    const updateName = await apiJson<{
      token: string;
      account: { fullName: string; email: string };
      emailChanged: boolean;
    }>('/api/auth/account', {
      method: 'PATCH',
      headers: authHeadersA,
      body: JSON.stringify({ fullName: 'Alice Nephro Updated' }),
    });
    assert.equal(updateName.status, 200);
    assert.equal(updateName.body.account.fullName, 'Alice Nephro Updated');
    assert.equal(updateName.body.emailChanged, false);

    // Email change requires valid currentPassword and rejects duplicates
    const emailNoPw = await apiJson('/api/auth/account', {
      method: 'PATCH',
      headers: authHeadersA,
      body: JSON.stringify({
        fullName: 'Alice Nephro Updated',
        email: 'alice.new@example.com',
      }),
    });
    assert.equal(emailNoPw.status, 401);

    const emailDuplicate = await apiJson('/api/auth/account', {
      method: 'PATCH',
      headers: authHeadersA,
      body: JSON.stringify({
        email: 'bob.test@example.com',
        currentPassword: 'StrongPassword!2026',
      }),
    });
    assert.equal(emailDuplicate.status, 409);

    const emailChangeOk = await apiJson<{
      token: string;
      account: { email: string; fullName: string };
      emailChanged: boolean;
    }>('/api/auth/account', {
      method: 'PATCH',
      headers: authHeadersA,
      body: JSON.stringify({
        fullName: 'Alice Nephro Care',
        email: 'alice.new@example.com',
        currentPassword: 'StrongPassword!2026',
      }),
    });
    assert.equal(emailChangeOk.status, 200);
    assert.equal(emailChangeOk.body.emailChanged, true);
    assert.equal(emailChangeOk.body.account.email, 'alice.new@example.com');
    const updatedAuthHeadersA = { Authorization: `Bearer ${emailChangeOk.body.token}` };

    const meUpdated = await apiJson<{ account: { email: string; hasPassword: boolean } }>(
      '/api/auth/me',
      { headers: updatedAuthHeadersA },
    );
    assert.equal(meUpdated.status, 200);
    assert.equal(meUpdated.body.account.email, 'alice.new@example.com');
    assert.equal(meUpdated.body.account.hasPassword, true);

    // Password change validates current password and updates login credential
    const badPwChange = await apiJson('/api/auth/change-password', {
      method: 'POST',
      headers: updatedAuthHeadersA,
      body: JSON.stringify({
        currentPassword: 'WrongPassword!',
        newPassword: 'UpdatedPassword!2027',
      }),
    });
    assert.equal(badPwChange.status, 401);

    const pwChangeOk = await apiJson<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      headers: updatedAuthHeadersA,
      body: JSON.stringify({
        currentPassword: 'StrongPassword!2026',
        newPassword: 'UpdatedPassword!2027',
      }),
    });
    assert.equal(pwChangeOk.status, 200);
    assert.equal(pwChangeOk.body.ok, true);

    const oldPwLogin = await apiJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'alice.new@example.com',
        password: 'StrongPassword!2026',
      }),
    });
    assert.equal(oldPwLogin.status, 401);

    const newPwLogin = await apiJson<{ token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'alice.new@example.com',
        password: 'UpdatedPassword!2027',
      }),
    });
    assert.equal(newPwLogin.status, 200);

    // Care profile editing updates profile and blocks cross-account edits
    const crossEditProfile = await apiJson(`/api/auth/profiles/${encodeURIComponent(profileA)}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${signupB.body.token}` },
      body: JSON.stringify({ displayName: 'Hijacked Profile' }),
    });
    assert.equal(crossEditProfile.status, 404);

    const editProfileOk = await apiJson<{
      profile: { id: string; displayName: string; dryWeightKg: number };
    }>(`/api/auth/profiles/${encodeURIComponent(profileA)}`, {
      method: 'PATCH',
      headers: updatedAuthHeadersA,
      body: JSON.stringify({
        displayName: 'Alice Custom HD',
        dryWeightKg: 66.2,
        potassiumMg: 2100,
      }),
    });
    assert.equal(editProfileOk.status, 200);
    assert.equal(editProfileOk.body.profile.displayName, 'Alice Custom HD');
    assert.equal(editProfileOk.body.profile.dryWeightKg, 66.2);
  });
});
