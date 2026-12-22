import type { NextFunction, Request, Response } from 'express';
import type { DbAccountRow } from '../db/sqlite.ts';
import { getAuthenticatedAccount } from '../modules/auth/session.service.ts';
import { sendApiError } from './apiErrors.ts';

declare global {
  namespace Express {
    interface Request {
      authenticatedAccount?: DbAccountRow;
    }
  }
}

export function loadAuthenticatedAccount(req: Request, _res: Response, next: NextFunction) {
  const account = getAuthenticatedAccount(req);
  if (account) req.authenticatedAccount = account;
  next();
}

export function requireAuthentication(req: Request, res: Response, next: NextFunction) {
  if (!req.authenticatedAccount) {
    sendApiError(res, 401, 'Authentication required.', 'UNAUTHENTICATED', req.requestId);
    return;
  }
  next();
}
