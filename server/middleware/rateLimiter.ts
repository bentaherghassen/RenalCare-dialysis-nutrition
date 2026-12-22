import type { NextFunction, Request, Response } from 'express';

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  message: string;
  keyGenerator?: (req: Request) => string;
  skip?: (req: Request) => boolean;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const activeBuckets = new Map<string, RateBucket>();
const MAX_BUCKETS = 10_000;

export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp =
    (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') ||
    req.ip ||
    req.socket?.remoteAddress ||
    'unknown';
  return rawIp.replace(/^::ffff:/, '').trim() || 'unknown';
}

function pruneExpiredBuckets(now: number): void {
  for (const [key, bucket] of activeBuckets.entries()) {
    if (bucket.resetAt <= now) {
      activeBuckets.delete(key);
    }
  }
  if (activeBuckets.size > MAX_BUCKETS) {
    const overflow = activeBuckets.size - MAX_BUCKETS;
    let removed = 0;
    for (const key of activeBuckets.keys()) {
      activeBuckets.delete(key);
      removed += 1;
      if (removed >= overflow) break;
    }
  }
}

const cleanupTimer = setInterval(() => {
  pruneExpiredBuckets(Date.now());
}, 60_000);
cleanupTimer.unref?.();

export function resetRateLimitBuckets(): void {
  activeBuckets.clear();
}

export function createRateLimiter(options: RateLimitOptions) {
  const windowMs = Math.max(1000, options.windowMs);
  const maxRequests = Math.max(1, options.maxRequests);

  return (req: Request, res: Response, next: NextFunction): void => {
    if (options.skip?.(req)) {
      next();
      return;
    }

    const now = Date.now();
    if (activeBuckets.size >= MAX_BUCKETS) {
      pruneExpiredBuckets(now);
    }

    const bucketKey = options.keyGenerator ? options.keyGenerator(req) : `ip:${getClientIp(req)}`;
    let bucket = activeBuckets.get(bucketKey);

    if (!bucket || bucket.resetAt <= now) {
      bucket = {
        count: 0,
        resetAt: now + windowMs,
      };
    }

    bucket.count += 1;
    activeBuckets.set(bucketKey, bucket);

    const remaining = Math.max(0, maxRequests - bucket.count);
    const resetSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

    res.setHeader('RateLimit-Limit', String(maxRequests));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(resetSeconds));

    if (bucket.count > maxRequests) {
      res.setHeader('Retry-After', String(resetSeconds));
      res.status(429).json({
        error: options.message,
        retryAfterSeconds: resetSeconds,
      });
      return;
    }

    next();
  };
}

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 25,
  message: 'Too many authentication attempts. Please wait a few minutes and try again.',
  keyGenerator: (req) => {
    const ip = getClientIp(req);
    const body = (req.body ?? {}) as { email?: unknown };
    const emailPart =
      typeof body.email === 'string' && body.email.trim()
        ? body.email.trim().toLowerCase().slice(0, 160)
        : '';
    return `auth:${req.path}:${ip}:${emailPart}`;
  },
});

export const aiRateLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 30,
  message: 'AI assistant & scanner rate limit reached. Please pause briefly and try again.',
  keyGenerator: (req) => `ai:${req.path}:${getClientIp(req)}`,
});

export const webhookRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 120,
  message: 'Webhook rate limit exceeded.',
  keyGenerator: (req) => `webhook:${req.path}:${getClientIp(req)}`,
});

export const apiRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxRequests: 300,
  message: 'Too many API requests from this client. Please try again shortly.',
  keyGenerator: (req) => `api:${getClientIp(req)}`,
  skip: (req) => req.path === '/api/health',
});
