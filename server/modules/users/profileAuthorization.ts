import type { Request, Response } from 'express';
import { db, type DbCareProfileRow } from '../../db/sqlite.ts';
import { assertSafeEntityId } from '../../shared/sqlSecurity.ts';
import { sendApiError } from '../../middleware/apiErrors.ts';

export function findOwnedProfile(accountId: string, profileId: string): DbCareProfileRow | null {
  const row = db.prepare(
    'SELECT id, account_id, profile_json, quick_contacts_json, created_at FROM care_profiles WHERE id = ? AND account_id = ?',
  ).get(profileId, accountId) as DbCareProfileRow | undefined;
  return row ?? null;
}

export function requireOwnedProfile(
  req: Request,
  res: Response,
  rawProfileId: unknown,
): DbCareProfileRow | null {
  const profileId = assertSafeEntityId(rawProfileId, 80);
  if (!profileId) {
    sendApiError(res, 400, 'Invalid or missing care profile identifier.', 'INVALID_PROFILE_ID', req.requestId);
    return null;
  }
  const account = req.authenticatedAccount;
  if (!account) {
    sendApiError(res, 401, 'Authentication required.', 'UNAUTHENTICATED', req.requestId);
    return null;
  }
  const profile = findOwnedProfile(account.id, profileId);
  if (!profile) {
    sendApiError(res, 404, 'Care profile not found for this account.', 'PROFILE_NOT_FOUND', req.requestId);
    return null;
  }
  return profile;
}
