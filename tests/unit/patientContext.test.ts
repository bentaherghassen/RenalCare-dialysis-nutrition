import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildVerifiedPatientContext } from '../../server/modules/ai/patientContext.ts';
import type { DbCareProfileRow } from '../../server/db/sqlite.ts';
import type { WorkspaceRecordsPayload } from '../../server/modules/workspace/workspace.service.ts';

describe('server-built patient context', () => {
  it('builds AI context only from the selected database profile and workspace records', () => {
    const profile: DbCareProfileRow = {
      id: 'profile-owned',
      account_id: 'account-owned',
      profile_json: JSON.stringify({
        displayName: 'Patient A',
        modality: 'HD',
        modalityLabel: 'Hemodialysis',
        regimenSummary: 'Three sessions weekly',
        defaultCadence: 'dialysis_day',
        targetsByCadence: {
          dialysis_day: {
            potassium: { key: 'potassium', label: 'Potassium', dailyLimit: 2000, unit: 'mg', mode: 'cap' },
          },
        },
        labSnapshots: [{ label: 'Potassium', value: '4.8', unit: 'mmol/L', recordedDate: '2026-12-01' }],
      }),
      quick_contacts_json: null,
      created_at: '2026-12-01T00:00:00.000Z',
    };
    const workspace: WorkspaceRecordsPayload = {
      logs: [],
      medications: [{ name: 'Recorded binder', dose: 'as prescribed' }],
      clinicalNotes: [],
      monthlyLabs: [],
      invoices: [],
      paymentMethods: [],
      receipts: [],
      favoriteRecipeIds: [],
    };
    const context = buildVerifiedPatientContext(profile, workspace, 'dialysis_day', []);
    assert.equal((context.profile as Record<string, unknown>).displayName, 'Patient A');
    assert.equal((context.medications as Array<Record<string, unknown>>)[0].name, 'Recorded binder');
    assert.equal((context.profile as Record<string, unknown>).selectedCadence, 'dialysis_day');
    assert.equal(context.dailyIntakeCalculationAvailable, false);
    assert.equal(context.untrustedPatientContext, undefined);
  });
});
