import type { NextFunction, Request, Response } from 'express';

function parseConfiguredOrigins(): string[] {
  const rawList = [
    process.env.APP_URL,
    process.env.EXPO_WEB_URL,
    process.env.CORS_ALLOWED_ORIGINS,
  ]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .join(',');

  const results: string[] = [];
  for (const entry of rawList.split(',')) {
    const trimmed = entry.trim();
    if (!trimmed || trimmed === 'MY_APP_URL') continue;
    if (!/^https?:\/\//i.test(trimmed)) continue;
    try {
      results.push(new URL(trimmed).origin);
    } catch {
      // Ignore malformed origin entries
    }
  }
  return results;
}

function isLocalOrLanDevOrigin(origin: string): boolean {
  return (
    /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(origin) ||
    /^https?:\/\/(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/i.test(
      origin,
    ) ||
    /^exp:\/\/.+$/i.test(origin)
  );
}

function buildAllowedOrigins(req: Request): Set<string> {
  const origins = new Set<string>();

  const forwardedHost = req.headers['x-forwarded-host'];
  const host =
    (typeof forwardedHost === 'string' ? forwardedHost.split(',')[0].trim() : '') ||
    (typeof req.headers.host === 'string' ? req.headers.host.trim() : '');

  if (host) {
    origins.add(`https://${host}`);
    origins.add(`http://${host}`);
  }

  for (const configured of parseConfiguredOrigins()) {
    origins.add(configured);
  }

  return origins;
}

export function buildContentSecurityPolicy(isProduction: boolean): string {
  const scriptSrc = isProduction
    ? "script-src 'self' https://apis.google.com https://accounts.google.com https://www.gstatic.com"
    : "script-src 'self' 'unsafe-inline' https://apis.google.com https://accounts.google.com https://www.gstatic.com";

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://*.googleapis.com https://accounts.google.com https://fcm.googleapis.com https://fcmregistrations.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com wss:",
    "frame-src 'self' https://accounts.google.com https://*.firebaseapp.com",
    "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.googleusercontent.com https://*.usercontent.goog",
    "worker-src 'self' blob:",
  ].join('; ');
}

export function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction): void {
  const isProduction = process.env.NODE_ENV === 'production';

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader(
    'Permissions-Policy',
    'camera=(self), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  );
  res.setHeader('Content-Security-Policy', buildContentSecurityPolicy(isProduction));

  const forwardedProto = req.headers['x-forwarded-proto'];
  if (req.secure || (typeof forwardedProto === 'string' && forwardedProto.includes('https'))) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  const isApiRoute = req.path.startsWith('/api/');
  const isWebhookRoute = req.path.startsWith('/api/webhooks/');

  if (isApiRoute) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');

    const originHeader = req.headers.origin;
    if (typeof originHeader === 'string' && originHeader.trim()) {
      const allowedOrigins = buildAllowedOrigins(req);
      const normalizedOrigin = originHeader.trim();
      const isAllowed =
        allowedOrigins.has(normalizedOrigin) || isLocalOrLanDevOrigin(normalizedOrigin);

      if (!isAllowed && !isWebhookRoute) {
        if (req.method === 'OPTIONS' || ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
          res.status(403).json({ error: 'Cross-origin request blocked by security policy.' });
          return;
        }
      } else if (isAllowed) {
        res.setHeader('Access-Control-Allow-Origin', normalizedOrigin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      }
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
  }

  next();
}
