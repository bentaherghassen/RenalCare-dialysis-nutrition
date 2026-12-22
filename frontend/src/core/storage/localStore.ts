/**
 * Local-first browser persistence and offline mutation outbox for RenalCare.
 * Ensures health metrics, lab panels, food catalog, and clinical notes stay
 * immediately readable and editable even when the patient has no connection.
 */

export const CACHE_SCHEMA_VERSION = 1;

export const CACHE_KEYS = {
  profileId: 'renalcare_demo_profile_id',
  cadenceByProfile: 'renalcare_demo_cadence_map',
  profiles: 'renalcare_cache_profiles_v1',
  foodCatalog: 'renalcare_cache_foods_v1',
  adherenceByPatient: 'renalcare_cache_adherence_v1',
  logs: 'renalcare_demo_logs_v1',
  medications: 'renalcare_demo_meds_v1',
  clinicalNotes: 'renalcare_demo_clinical_notes_v1',
  monthlyLabs: 'renalcare_demo_monthly_labs_v1',
  billingInvoices: 'renalcare_cache_billing_invoices_v1',
  paymentMethods: 'renalcare_cache_payment_methods_v1',
  paymentReceipts: 'renalcare_cache_payment_receipts_v1',
  autopayByProfile: 'renalcare_cache_autopay_v1',
  chatByProfile: 'renalcare_cache_chat_v1',
  quickContacts: 'renalcare_cache_quick_contacts_v1',
  recipes: 'renalcare_cache_recipes_v1',
  favoriteRecipes: 'renalcare_cache_favorite_recipes_v1',
  dismissedLabAlerts: 'renalcare_cache_dismissed_lab_alerts_v1',
  theme: 'renalcare_theme_v1',
  language: 'renalcare_lang_v1',
  syncOutbox: 'renalcare_sync_outbox_v1',
  lastSyncedAt: 'renalcare_last_synced_at_v1',
} as const;

export interface CacheEnvelope<T> {
  version: number;
  cachedAt: string;
  data: T;
}

export type OutboxEntity =
  | 'log'
  | 'monthly_lab'
  | 'clinical_note'
  | 'medication';

export type OutboxAction = 'create' | 'update' | 'delete' | 'toggle';

export interface PendingSyncOperation {
  id: string;
  entity: OutboxEntity;
  action: OutboxAction;
  patientId: string;
  recordId: string;
  payload?: unknown;
  queuedAt: string;
}

function isCacheEnvelope<T>(value: unknown): value is CacheEnvelope<T> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'version' in value &&
    'cachedAt' in value &&
    'data' in value
  );
}

export const localStore = {
  get<T>(key: string, fallback: T): T {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as unknown;
      if (isCacheEnvelope<T>(parsed)) {
        return parsed.data;
      }
      return parsed as T;
    } catch {
      return fallback;
    }
  },

  set<T>(key: string, value: T): void {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota or private-browsing failures cleanly
    }
  },

  remove(key: string): void {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage failures
    }
  },

  readCache<T>(
    key: string,
    fallback: T,
    expectedVersion: number = CACHE_SCHEMA_VERSION,
  ): { data: T; cachedAt: string | null; fromCache: boolean } {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) {
        const timestamp = this.writeCache(key, fallback, expectedVersion);
        return { data: fallback, cachedAt: timestamp, fromCache: false };
      }

      const parsed = JSON.parse(raw) as unknown;
      if (isCacheEnvelope<T>(parsed)) {
        if (parsed.version !== expectedVersion) {
          const timestamp = this.writeCache(key, fallback, expectedVersion);
          return { data: fallback, cachedAt: timestamp, fromCache: false };
        }
        return {
          data: parsed.data,
          cachedAt: parsed.cachedAt,
          fromCache: true,
        };
      }

      // Migrate legacy un-enveloped array/object seamlessly
      const migrated = parsed as T;
      const timestamp = this.writeCache(key, migrated, expectedVersion);
      return { data: migrated, cachedAt: timestamp, fromCache: true };
    } catch {
      return { data: fallback, cachedAt: null, fromCache: false };
    }
  },

  writeCache<T>(
    key: string,
    data: T,
    version: number = CACHE_SCHEMA_VERSION,
  ): string {
    const cachedAt = new Date().toISOString();
    const envelope: CacheEnvelope<T> = {
      version,
      cachedAt,
      data,
    };
    try {
      window.localStorage.setItem(key, JSON.stringify(envelope));
    } catch {
      // Ignore quota exceeded / private browsing errors
    }
    return cachedAt;
  },

  getOutbox(): PendingSyncOperation[] {
    return this.get<PendingSyncOperation[]>(CACHE_KEYS.syncOutbox, []);
  },

  enqueueOutbox(
    op: Omit<PendingSyncOperation, 'id' | 'queuedAt'>,
  ): PendingSyncOperation[] {
    const current = this.getOutbox();
    const entry: PendingSyncOperation = {
      ...op,
      id: `sync-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      queuedAt: new Date().toISOString(),
    };
    const next = [...current, entry];
    this.set(CACHE_KEYS.syncOutbox, next);
    return next;
  },

  clearOutboxIds(syncedIds: Set<string>): PendingSyncOperation[] {
    const current = this.getOutbox();
    const remaining = current.filter((item) => !syncedIds.has(item.id));
    this.set(CACHE_KEYS.syncOutbox, remaining);
    return remaining;
  },

  clearPatientSessionCaches(): void {
    const sessionKeys: string[] = [
      CACHE_KEYS.profileId,
      CACHE_KEYS.profiles,
      CACHE_KEYS.cadenceByProfile,
      CACHE_KEYS.adherenceByPatient,
      CACHE_KEYS.logs,
      CACHE_KEYS.medications,
      CACHE_KEYS.clinicalNotes,
      CACHE_KEYS.monthlyLabs,
      CACHE_KEYS.billingInvoices,
      CACHE_KEYS.paymentMethods,
      CACHE_KEYS.paymentReceipts,
      CACHE_KEYS.autopayByProfile,
      CACHE_KEYS.chatByProfile,
      CACHE_KEYS.quickContacts,
      CACHE_KEYS.favoriteRecipes,
      CACHE_KEYS.dismissedLabAlerts,
      CACHE_KEYS.syncOutbox,
      CACHE_KEYS.lastSyncedAt,
    ];
    for (const key of sessionKeys) {
      this.remove(key);
    }
  },
};
