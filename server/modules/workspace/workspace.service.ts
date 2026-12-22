import { db } from '../../db/sqlite.ts';
import { sanitizeRecordArray, sanitizeText } from '../../shared/sanitize.ts';

export interface WorkspaceRecordsPayload {
  logs: Array<Record<string, unknown>>;
  medications: Array<Record<string, unknown>>;
  clinicalNotes: Array<Record<string, unknown>>;
  monthlyLabs: Array<Record<string, unknown>>;
  invoices: Array<Record<string, unknown>>;
  paymentMethods: Array<Record<string, unknown>>;
  receipts: Array<Record<string, unknown>>;
  favoriteRecipeIds: string[];
}

export function readWorkspaceRecords(
  accountId: string,
  profileId: string,
): WorkspaceRecordsPayload {
  const empty: WorkspaceRecordsPayload = {
    logs: [],
    medications: [],
    clinicalNotes: [],
    monthlyLabs: [],
    invoices: [],
    paymentMethods: [],
    receipts: [],
    favoriteRecipeIds: [],
  };
  const row = db
    .prepare('SELECT records_json FROM patient_workspace_records WHERE account_id = ? AND profile_id = ?')
    .get(accountId, profileId) as { records_json: string } | undefined;
  if (!row) return empty;
  try {
    const parsed = JSON.parse(row.records_json) as Partial<WorkspaceRecordsPayload>;
    return {
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      medications: Array.isArray(parsed.medications) ? parsed.medications : [],
      clinicalNotes: Array.isArray(parsed.clinicalNotes) ? parsed.clinicalNotes : [],
      monthlyLabs: Array.isArray(parsed.monthlyLabs) ? parsed.monthlyLabs : [],
      invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
      paymentMethods: Array.isArray(parsed.paymentMethods) ? parsed.paymentMethods : [],
      receipts: Array.isArray(parsed.receipts) ? parsed.receipts : [],
      favoriteRecipeIds: Array.isArray(parsed.favoriteRecipeIds) ? parsed.favoriteRecipeIds : [],
    };
  } catch {
    return empty;
  }
}

export function seedWorkspaceRecords(
  accountId: string,
  profileId: string,
  initialMonthlyLabs: Array<Record<string, unknown>>,
) {
  const nowIso = new Date().toISOString();
  const initialRecords: WorkspaceRecordsPayload = {
    logs: [],
    medications: [],
    clinicalNotes: [],
    monthlyLabs: sanitizeRecordArray(initialMonthlyLabs, 120),
    invoices: [],
    paymentMethods: [],
    receipts: [],
    favoriteRecipeIds: [],
  };

  db.prepare(
    `INSERT INTO patient_workspace_records (account_id, profile_id, records_json, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(account_id, profile_id) DO UPDATE SET records_json = excluded.records_json, updated_at = excluded.updated_at`,
  ).run(accountId, profileId, JSON.stringify(initialRecords), nowIso);
}

export function saveWorkspaceRecords(
  accountId: string,
  profileId: string,
  body: Record<string, unknown>,
): WorkspaceRecordsPayload {
  const normalized: WorkspaceRecordsPayload = {
    logs: sanitizeRecordArray(body.logs, 500),
    medications: sanitizeRecordArray(body.medications, 100),
    clinicalNotes: sanitizeRecordArray(body.clinicalNotes, 200),
    monthlyLabs: sanitizeRecordArray(body.monthlyLabs, 120),
    invoices: sanitizeRecordArray(body.invoices, 100),
    paymentMethods: sanitizeRecordArray(body.paymentMethods, 20),
    receipts: sanitizeRecordArray(body.receipts, 100),
    favoriteRecipeIds: Array.isArray(body.favoriteRecipeIds)
      ? body.favoriteRecipeIds
          .map((id) => sanitizeText(id, 64))
          .filter(Boolean)
          .slice(0, 100)
      : [],
  };

  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT INTO patient_workspace_records (account_id, profile_id, records_json, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(account_id, profile_id) DO UPDATE SET records_json = excluded.records_json, updated_at = excluded.updated_at`,
  ).run(accountId, profileId, JSON.stringify(normalized), nowIso);

  return normalized;
}
