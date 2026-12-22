import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

type SafeLogFields = Record<string, string | number | boolean | null | undefined>;

function writeLog(level: 'info' | 'warn' | 'error', event: string, fields: SafeLogFields = {}) {
  process.stdout.write(`${JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    event,
    ...fields,
  })}\n`);
}

export const logger = {
  info: (event: string, fields?: SafeLogFields) => writeLog('info', event, fields),
  warn: (event: string, fields?: SafeLogFields) => writeLog('warn', event, fields),
  error: (event: string, fields?: SafeLogFields) => writeLog('error', event, fields),
};

export function requestLoggingMiddleware(req: Request, res: Response, next: NextFunction) {
  const startedAt = process.hrtime.bigint();
  const requestId = randomUUID();
  req.requestId = requestId;
  res.setHeader('x-request-id', requestId);

  res.on('finish', () => {
    const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    const routePath = req.route?.path
      ? `${req.baseUrl}${String(req.route.path)}`
      : req.path.startsWith('/api') ? '/api/unmatched' : req.path;
    logger.info('http_request', {
      requestId: req.requestId,
      method: req.method,
      route: routePath,
      statusCode: res.statusCode,
      durationMs: Math.round(elapsedMs * 100) / 100,
    });
  });
  next();
}
