import type { NextFunction, Request, Response } from 'express';
import { logger } from '../shared/logger.ts';

function codeForStatus(status: number): string {
  if (status === 400) return 'BAD_REQUEST';
  if (status === 401) return 'UNAUTHENTICATED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 409) return 'CONFLICT';
  if (status === 413) return 'PAYLOAD_TOO_LARGE';
  if (status === 429) return 'RATE_LIMITED';
  return status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_FAILED';
}

export function sendApiError(
  res: Response,
  status: number,
  message: string,
  code = codeForStatus(status),
  requestId?: string,
) {
  return res.status(status).json({
    error: { code, message },
    ...(requestId ? { requestId } : {}),
  });
}

export function normalizeApiErrorResponses(req: Request, res: Response, next: NextFunction) {
  const originalJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    if (body && typeof body === 'object' && !Array.isArray(body)) {
      const record = body as Record<string, unknown>;
      if (typeof record.error === 'string') {
        body = {
          error: { code: codeForStatus(res.statusCode), message: record.error },
          requestId: req.requestId,
        };
      } else if (record.error && typeof record.error === 'object' && !record.requestId && req.requestId) {
        body = { ...record, requestId: req.requestId };
      }
    }
    return originalJson(body);
  }) as Response['json'];
  next();
}

export function apiErrorHandler(
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (res.headersSent) return next(error);
  const errorName = error instanceof Error ? error.name : 'UnknownError';
  logger.error('http_unhandled_error', { requestId: req.requestId, errorName });
  return sendApiError(
    res,
    500,
    'An unexpected server error occurred.',
    'INTERNAL_ERROR',
    req.requestId,
  );
}
