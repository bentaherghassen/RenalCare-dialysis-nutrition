import type { Express, Request, Response } from 'express';
import { requireOwnedProfile } from '../users/profileAuthorization.ts';
import { readWorkspaceRecords, saveWorkspaceRecords } from './workspace.service.ts';

export function registerWorkspaceRoutes(app: Express) {
  app.get('/api/workspace/:profileId', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const ownedProfile = requireOwnedProfile(req, res, req.params.profileId);
    if (!ownedProfile) return;
    const profileId = ownedProfile.id;

    res.json(readWorkspaceRecords(accountRow.id, profileId));
  });

  app.put('/api/workspace/:profileId', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const ownedProfile = requireOwnedProfile(req, res, req.params.profileId);
    if (!ownedProfile) return;
    const profileId = ownedProfile.id;

    const body = (req.body ?? {}) as Record<string, unknown>;
    const normalized = saveWorkspaceRecords(accountRow.id, profileId, body);
    res.json(normalized);
  });
}
