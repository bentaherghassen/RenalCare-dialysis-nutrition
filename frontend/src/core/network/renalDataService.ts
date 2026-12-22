import {
  AccountMeResponse,
  AuthSessionResponse,
  AutomationChannelTarget,
  AutomationsStateResponse,
  BilanExtractionResult,
  BillingInvoice,
  CareChatMessage,
  CareModality,
  DayCadence,
  ChangePasswordResponse,
  ClinicalNoteItem,
  CreateHdProfileResponse,
  DailyLogEntry,
  EmailNotificationSettingsResponse,
  FcmDialysisSchedule,
  FcmPlatform,
  FcmStatusResponse,
  FcmTriggerResponse,
  FoodCatalogItem,
  HdCareProfileInput,
  MedicationAdherenceDayPoint,
  MedicationItem,
  MessagingChannel,
  MonthlyLabPanelEntry,
  PatientProfile,
  PatientQuickContacts,
  PatientWorkspaceRecords,
  PaymentReceipt,
  RenalRecipe,
  SavedPaymentMethod,
  ScannedNutritionLabelResult,
  UpdateAccountResponse,
} from '../../features/auth/domain/types';
import { RENAL_FOOD_CATALOG, RENAL_RECIPES } from '../../data/renalMockData';
import {
  CACHE_KEYS,
  PendingSyncOperation,
  localStore,
} from '../storage/localStore';

const REMOTE_API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

async function dispatchOutboxOperation(
  apiBase: string,
  op: PendingSyncOperation,
): Promise<boolean> {
  try {
    let url = '';
    let method: 'POST' | 'PATCH' | 'DELETE' = 'POST';
    let body: string | undefined;

    if (op.entity === 'log') {
      if (op.action === 'create') {
        url = `${apiBase}/api/patients/${op.patientId}/logs`;
        method = 'POST';
        body = JSON.stringify(op.payload);
      } else if (op.action === 'delete') {
        url = `${apiBase}/api/patients/${op.patientId}/logs/${op.recordId}`;
        method = 'DELETE';
      }
    } else if (op.entity === 'monthly_lab') {
      if (op.action === 'create') {
        url = `${apiBase}/api/patients/${op.patientId}/labs`;
        method = 'POST';
        body = JSON.stringify(op.payload);
      } else if (op.action === 'delete') {
        url = `${apiBase}/api/patients/${op.patientId}/labs/${op.recordId}`;
        method = 'DELETE';
      }
    } else if (op.entity === 'clinical_note') {
      if (op.action === 'create') {
        url = `${apiBase}/api/patients/${op.patientId}/notes`;
        method = 'POST';
        body = JSON.stringify(op.payload);
      } else if (op.action === 'update' || op.action === 'toggle') {
        url = `${apiBase}/api/patients/${op.patientId}/notes/${op.recordId}`;
        method = 'PATCH';
        body = JSON.stringify(op.payload);
      } else if (op.action === 'delete') {
        url = `${apiBase}/api/patients/${op.patientId}/notes/${op.recordId}`;
        method = 'DELETE';
      }
    } else if (op.entity === 'medication') {
      if (op.action === 'create') {
        url = `${apiBase}/api/patients/${op.patientId}/medications`;
        method = 'POST';
        body = JSON.stringify(op.payload);
      } else if (op.action === 'toggle') {
        const payloadObj = (op.payload ?? {}) as { timeLabel?: string; reminderEnabled?: boolean };
        if (payloadObj.timeLabel !== undefined) {
          url = `${apiBase}/api/patients/${op.patientId}/medications/${op.recordId}/toggle-dose`;
          method = 'POST';
          body = JSON.stringify({ timeLabel: payloadObj.timeLabel });
        } else {
          url = `${apiBase}/api/patients/${op.patientId}/medications/${op.recordId}/reminder`;
          method = 'PATCH';
          body = JSON.stringify({ reminderEnabled: payloadObj.reminderEnabled });
        }
      } else if (op.action === 'delete') {
        url = `${apiBase}/api/patients/${op.patientId}/medications/${op.recordId}`;
        method = 'DELETE';
      }
    }

    if (!url) return true;

    const response = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body,
    });
    return response.ok || response.status === 404;
  } catch {
    return false;
  }
}

function apiErrorMessage(error: unknown): string | null {
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object' && 'message' in error && typeof (error as { message?: unknown }).message === 'string') {
    return (error as { message: string }).message;
  }
  return null;
}

export const renalDataService = {
  getPatientProfiles(): PatientProfile[] {
    return [];
  },

  getFoodCatalog(): FoodCatalogItem[] {
    return localStore.readCache<FoodCatalogItem[]>(
      CACHE_KEYS.foodCatalog,
      RENAL_FOOD_CATALOG,
    ).data;
  },

  getInitialLogs(): DailyLogEntry[] {
    return localStore.readCache<DailyLogEntry[]>(CACHE_KEYS.logs, []).data;
  },

  getInitialMedications(): MedicationItem[] {
    return localStore.readCache<MedicationItem[]>(CACHE_KEYS.medications, []).data;
  },

  getInitialClinicalNotes(): ClinicalNoteItem[] {
    return localStore.readCache<ClinicalNoteItem[]>(CACHE_KEYS.clinicalNotes, []).data;
  },

  getMedicationAdherenceHistory(patientId: string): MedicationAdherenceDayPoint[] {
    const cachedMap = localStore.readCache<Record<string, MedicationAdherenceDayPoint[]>>(
      CACHE_KEYS.adherenceByPatient,
      {},
    ).data;
    return cachedMap[patientId] ?? [];
  },

  getInitialMonthlyLabs(): MonthlyLabPanelEntry[] {
    return localStore.readCache<MonthlyLabPanelEntry[]>(CACHE_KEYS.monthlyLabs, []).data;
  },

  getInitialBillingInvoices(): BillingInvoice[] {
    return localStore.readCache<BillingInvoice[]>(CACHE_KEYS.billingInvoices, []).data;
  },

  getInitialPaymentMethods(): SavedPaymentMethod[] {
    return localStore.readCache<SavedPaymentMethod[]>(CACHE_KEYS.paymentMethods, []).data;
  },

  getInitialPaymentReceipts(): PaymentReceipt[] {
    return localStore.readCache<PaymentReceipt[]>(CACHE_KEYS.paymentReceipts, []).data;
  },

  getInitialQuickContacts(): Record<string, PatientQuickContacts> {
    return localStore.readCache<Record<string, PatientQuickContacts>>(
      CACHE_KEYS.quickContacts,
      {},
    ).data;
  },

  getRenalRecipes(): RenalRecipe[] {
    return localStore.readCache<RenalRecipe[]>(CACHE_KEYS.recipes, RENAL_RECIPES).data;
  },

  getInitialFavoriteRecipes(): Record<string, string[]> {
    return localStore.readCache<Record<string, string[]>>(CACHE_KEYS.favoriteRecipes, {}).data;
  },

  async flushPendingOutbox(): Promise<{ remainingCount: number; syncedAt: string | null }> {
    const outbox = localStore.getOutbox();
    if (outbox.length === 0) {
      return {
        remainingCount: 0,
        syncedAt: localStore.get<string | null>(CACHE_KEYS.lastSyncedAt, null),
      };
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        remainingCount: outbox.length,
        syncedAt: localStore.get<string | null>(CACHE_KEYS.lastSyncedAt, null),
      };
    }

    if (!REMOTE_API_BASE) {
      const syncedIds = new Set(outbox.map((item) => item.id));
      localStore.clearOutboxIds(syncedIds);
      const syncedAt = new Date().toISOString();
      localStore.set(CACHE_KEYS.lastSyncedAt, syncedAt);
      return { remainingCount: 0, syncedAt };
    }

    const syncedIds = new Set<string>();
    for (const op of outbox) {
      const ok = await dispatchOutboxOperation(REMOTE_API_BASE, op);
      if (ok) {
        syncedIds.add(op.id);
      } else {
        break;
      }
    }

    const remaining = localStore.clearOutboxIds(syncedIds);
    const syncedAt = syncedIds.size > 0 ? new Date().toISOString() : null;
    if (syncedAt) {
      localStore.set(CACHE_KEYS.lastSyncedAt, syncedAt);
    }

    return {
      remainingCount: remaining.length,
      syncedAt: syncedAt ?? localStore.get<string | null>(CACHE_KEYS.lastSyncedAt, null),
    };
  },

  async fetchWorkspaceRecords(
    authToken: string,
    profileId: string,
  ): Promise<PatientWorkspaceRecords> {
    const response = await fetch(
      `${REMOTE_API_BASE}/api/workspace/${encodeURIComponent(profileId)}`,
      {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      },
    );
    const body = (await response.json().catch(() => ({}))) as Partial<PatientWorkspaceRecords> & {
      error?: unknown;
    };
    if (!response.ok) {
      throw new Error(apiErrorMessage(body.error) || 'Unable to load workspace records.');
    }
    return {
      logs: Array.isArray(body.logs) ? body.logs : [],
      medications: Array.isArray(body.medications) ? body.medications : [],
      clinicalNotes: Array.isArray(body.clinicalNotes) ? body.clinicalNotes : [],
      monthlyLabs: Array.isArray(body.monthlyLabs) ? body.monthlyLabs : [],
      invoices: Array.isArray(body.invoices) ? body.invoices : [],
      paymentMethods: Array.isArray(body.paymentMethods) ? body.paymentMethods : [],
      receipts: Array.isArray(body.receipts) ? body.receipts : [],
      favoriteRecipeIds: Array.isArray(body.favoriteRecipeIds) ? body.favoriteRecipeIds : [],
    };
  },

  async saveWorkspaceRecords(
    authToken: string,
    profileId: string,
    records: PatientWorkspaceRecords,
  ): Promise<void> {
    const response = await fetch(
      `${REMOTE_API_BASE}/api/workspace/${encodeURIComponent(profileId)}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(records),
      },
    );
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(apiErrorMessage(body.error) || 'Unable to save workspace records.');
    }
  },

  async extractBilanLabs(
    authToken: string,
    payload: { fileBase64: string; mimeType: string },
  ): Promise<BilanExtractionResult> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error(
        'Reading a lab bilan PDF or photo requires an active internet connection.',
      );
    }

    const response = await fetch(`${REMOTE_API_BASE}/api/labs/extract-bilan`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    });

    const body = (await response.json().catch(() => ({}))) as {
      bilanResult?: BilanExtractionResult;
      error?: unknown;
    };

    if (!response.ok || !body.bilanResult) {
      throw new Error(
        apiErrorMessage(body.error) || 'Unable to extract lab results from this bilan file. Please enter values manually.',
      );
    }

    return body.bilanResult;
  },

  async scanNutritionLabel(
    authToken: string,
    payload: {
      imageBase64: string;
      mimeType: string;
      modality: CareModality;
      cadenceLabel: string;
    },
  ): Promise<ScannedNutritionLabelResult> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error(
        'You are offline. Camera label scanning needs an internet connection, while your cached food catalog, health metrics, and clinical notes remain available.',
      );
    }

    const response = await fetch(`${REMOTE_API_BASE}/api/nutrition-scan`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    });

    const body = (await response.json().catch(() => ({}))) as {
      scanResult?: ScannedNutritionLabelResult;
      error?: unknown;
    };

    if (!response.ok || !body.scanResult) {
      throw new Error(
        apiErrorMessage(body.error) || 'Unable to analyze the nutrition label right now. Please try again.',
      );
    }

    return body.scanResult;
  },

  async sendCareChatMessage(
    authToken: string,
    payload: {
      messages: Pick<CareChatMessage, 'role' | 'text'>[];
      profileId: string;
      cadence: DayCadence;
    },
  ): Promise<string> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error(
        'You are offline. The AI Care Assistant requires an internet connection, while your cached budgets, labs, clinical notes, and billing statements remain available.',
      );
    }

    const response = await fetch(`${REMOTE_API_BASE}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    });

    const body = (await response.json().catch(() => ({}))) as {
      reply?: string;
      error?: unknown;
    };

    if (!response.ok || !body.reply) {
      throw new Error(
        apiErrorMessage(body.error) || 'Unable to get a response from Care Assistant right now.',
      );
    }

    return body.reply;
  },

  async submitBillingPayment(
    authToken: string,
    payload: {
      patientId: string;
      invoiceId: string;
      invoiceNumber: string;
      amount: number;
      remainingBalance: number;
      methodLabel: string;
    },
  ): Promise<PaymentReceipt> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error(
        'You are offline. Submitting a payment requires an active internet connection; your cached statements and receipts remain viewable.',
      );
    }

    const response = await fetch(`${REMOTE_API_BASE}/api/billing/pay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    });

    const body = (await response.json().catch(() => ({}))) as {
      receipt?: PaymentReceipt;
      error?: unknown;
    };

    if (!response.ok || !body.receipt) {
      throw new Error(
        apiErrorMessage(body.error) || 'Payment could not be completed right now. Please try again.',
      );
    }

    return body.receipt;
  },

  async registerAccount(payload: {
    fullName: string;
    email: string;
    password: string;
    createHdProfile: boolean;
    hdProfile?: HdCareProfileInput;
  }): Promise<AuthSessionResponse> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error(
        'Creating an account requires an internet connection to reach the RenalCare server.',
      );
    }

    const response = await fetch(`${REMOTE_API_BASE}/api/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const body = (await response.json().catch(() => ({}))) as Partial<AuthSessionResponse> & {
      error?: unknown;
    };

    if (!response.ok || !body.token || !body.account) {
      throw new Error(
        apiErrorMessage(body.error) || 'Unable to create your account right now. Please try again.',
      );
    }

    return {
      token: body.token,
      account: body.account,
      profiles: body.profiles ?? [],
      quickContactsByProfileId: body.quickContactsByProfileId ?? {},
      createdProfile: body.createdProfile ?? null,
      welcomeEmailStatus: body.welcomeEmailStatus,
    };
  },

  async loginAccount(payload: {
    email: string;
    password: string;
  }): Promise<AuthSessionResponse> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error(
        'Signing in requires an internet connection to verify your account.',
      );
    }

    const response = await fetch(`${REMOTE_API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const body = (await response.json().catch(() => ({}))) as Partial<AuthSessionResponse> & {
      error?: unknown;
    };

    if (!response.ok || !body.token || !body.account) {
      throw new Error(apiErrorMessage(body.error) || 'Incorrect email or password.');
    }

    return {
      token: body.token,
      account: body.account,
      profiles: body.profiles ?? [],
      quickContactsByProfileId: body.quickContactsByProfileId ?? {},
      loginEmailStatus: body.loginEmailStatus,
    };
  },

  async logoutAccount(token: string): Promise<void> {
    const response = await fetch(`${REMOTE_API_BASE}/api/auth/logout`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: unknown };
      throw new Error(apiErrorMessage(body.error) || 'Unable to revoke this session.');
    }
  },

  async fetchCurrentAccount(token: string): Promise<AccountMeResponse> {
    const response = await fetch(`${REMOTE_API_BASE}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const body = (await response.json().catch(() => ({}))) as Partial<AccountMeResponse> & {
      error?: unknown;
    };

    if (!response.ok || !body.account) {
      throw new Error(apiErrorMessage(body.error) || 'Session expired. Please sign in again.');
    }

    return {
      account: body.account,
      profiles: body.profiles ?? [],
      quickContactsByProfileId: body.quickContactsByProfileId ?? {},
    };
  },

  async createAccountHdProfile(
    token: string,
    payload: HdCareProfileInput,
  ): Promise<CreateHdProfileResponse> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error(
        'Saving a new care profile to your account requires an active internet connection.',
      );
    }

    const response = await fetch(`${REMOTE_API_BASE}/api/auth/profiles`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const body = (await response.json().catch(() => ({}))) as Partial<CreateHdProfileResponse> & {
      error?: unknown;
    };

    if (!response.ok || !body.profile) {
      throw new Error(apiErrorMessage(body.error) || 'Unable to create care profile right now.');
    }

    return {
      profile: body.profile,
      quickContacts: body.quickContacts!,
      profiles: body.profiles ?? [body.profile],
      quickContactsByProfileId: body.quickContactsByProfileId ?? {},
    };
  },

  async updateAccountCareProfile(
    token: string,
    profileId: string,
    payload: Partial<HdCareProfileInput>,
  ): Promise<CreateHdProfileResponse> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error(
        'Updating your care profile requires an active internet connection.',
      );
    }

    const response = await fetch(
      `${REMOTE_API_BASE}/api/auth/profiles/${encodeURIComponent(profileId)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      },
    );

    const body = (await response.json().catch(() => ({}))) as Partial<CreateHdProfileResponse> & {
      error?: unknown;
    };

    if (!response.ok || !body.profile) {
      throw new Error(apiErrorMessage(body.error) || 'Unable to update care profile right now.');
    }

    return {
      profile: body.profile,
      quickContacts: body.quickContacts!,
      profiles: body.profiles ?? [body.profile],
      quickContactsByProfileId: body.quickContactsByProfileId ?? {},
    };
  },

  async updateAccountDetails(
    token: string,
    payload: {
      fullName?: string;
      email?: string;
      currentPassword?: string;
    },
  ): Promise<UpdateAccountResponse> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Updating account details requires an active internet connection.');
    }

    const response = await fetch(`${REMOTE_API_BASE}/api/auth/account`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const body = (await response.json().catch(() => ({}))) as Partial<UpdateAccountResponse> & {
      error?: unknown;
    };

    if (!response.ok || !body.token || !body.account) {
      throw new Error(apiErrorMessage(body.error) || 'Unable to update your account details.');
    }

    return {
      token: body.token,
      account: body.account,
      emailChanged: Boolean(body.emailChanged),
      emailNoticeStatus: body.emailNoticeStatus,
      message: body.message || 'Account updated.',
    };
  },

  async changeAccountPassword(
    token: string,
    payload: {
      currentPassword?: string;
      newPassword: string;
    },
  ): Promise<ChangePasswordResponse> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Changing your password requires an active internet connection.');
    }

    const response = await fetch(`${REMOTE_API_BASE}/api/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const body = (await response.json().catch(() => ({}))) as Partial<ChangePasswordResponse> & {
      error?: unknown;
    };

    if (!response.ok || !body.ok || !body.account) {
      throw new Error(apiErrorMessage(body.error) || 'Unable to update your password right now.');
    }

    return {
      ok: true,
      account: body.account,
      emailNoticeStatus: body.emailNoticeStatus,
      message: body.message || 'Your password has been updated.',
    };
  },

  async deleteAccountCareProfile(
    token: string,
    profileId: string,
  ): Promise<{
    deletedProfileId: string;
    profiles: PatientProfile[];
    quickContactsByProfileId: Record<string, PatientQuickContacts>;
  }> {
    const response = await fetch(
      `${REMOTE_API_BASE}/api/auth/profiles/${encodeURIComponent(profileId)}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );

    const body = (await response.json().catch(() => ({}))) as {
      deletedProfileId?: string;
      profiles?: PatientProfile[];
      quickContactsByProfileId?: Record<string, PatientQuickContacts>;
      error?: unknown;
    };

    if (!response.ok) {
      throw new Error(apiErrorMessage(body.error) || 'Could not delete the selected care profile.');
    }

    return {
      deletedProfileId: body.deletedProfileId ?? profileId,
      profiles: body.profiles ?? [],
      quickContactsByProfileId: body.quickContactsByProfileId ?? {},
    };
  },

  async authenticateWithGoogle(
    googleAccessToken: string,
    payload?: {
      createHdProfile?: boolean;
      hdProfile?: HdCareProfileInput;
    },
  ): Promise<AuthSessionResponse> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error(
        'Signing in with Google requires an active internet connection.',
      );
    }

    const response = await fetch(`${REMOTE_API_BASE}/api/auth/google`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${googleAccessToken}`,
      },
      body: JSON.stringify(payload ?? {}),
    });

    const body = (await response.json().catch(() => ({}))) as Partial<AuthSessionResponse> & {
      error?: unknown;
    };

    if (!response.ok || !body.token || !body.account) {
      throw new Error(
        apiErrorMessage(body.error) || 'Unable to verify Google Sign-In right now. Please try again.',
      );
    }

    return {
      token: body.token,
      account: body.account,
      profiles: body.profiles ?? [],
      quickContactsByProfileId: body.quickContactsByProfileId ?? {},
      createdProfile: body.createdProfile ?? null,
      isNewAccount: body.isNewAccount ?? false,
      welcomeEmailStatus: body.welcomeEmailStatus,
      loginEmailStatus: body.loginEmailStatus,
    };
  },

  async requestPasswordReset(email: string): Promise<{
    ok: boolean;
    emailDeliveryConfigured: boolean;
    message: string;
  }> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error(
        'Requesting a password reset code requires an internet connection.',
      );
    }

    const response = await fetch(`${REMOTE_API_BASE}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });

    const body = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      emailDeliveryConfigured?: boolean;
      message?: string;
      error?: unknown;
    };

    if (!response.ok || !body.ok) {
      throw new Error(
        apiErrorMessage(body.error) || 'Unable to start password reset right now. Please try again.',
      );
    }

    return {
      ok: true,
      emailDeliveryConfigured: Boolean(body.emailDeliveryConfigured),
      message:
        body.message ||
        'If an account exists for that email, a 6-digit verification code has been issued.',
    };
  },

  async confirmPasswordReset(payload: {
    email: string;
    code: string;
    newPassword: string;
  }): Promise<{ ok: boolean; message: string }> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Completing a password reset requires an internet connection.');
    }

    const response = await fetch(`${REMOTE_API_BASE}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const body = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      message?: string;
      error?: unknown;
    };

    if (!response.ok || !body.ok) {
      throw new Error(
        apiErrorMessage(body.error) || 'Verification code is invalid or expired. Please try again.',
      );
    }

    return {
      ok: true,
      message: body.message || 'Your password has been updated. You can now sign in.',
    };
  },

  async resetPasswordWithGoogle(
    googleAccessToken: string,
    newPassword: string,
  ): Promise<{ ok: boolean; email: string; message: string }> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Verifying with Google requires an internet connection.');
    }

    const response = await fetch(`${REMOTE_API_BASE}/api/auth/reset-password-google`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${googleAccessToken}`,
      },
      body: JSON.stringify({ newPassword }),
    });

    const body = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      email?: string;
      message?: string;
      error?: unknown;
    };

    if (!response.ok || !body.ok) {
      throw new Error(
        apiErrorMessage(body.error) || 'Unable to verify Google email ownership right now.',
      );
    }

    return {
      ok: true,
      email: body.email ?? '',
      message: body.message || 'Your password has been updated.',
    };
  },

  async fetchEmailNotificationSettings(
    authToken: string,
  ): Promise<EmailNotificationSettingsResponse> {
    const response = await fetch(`${REMOTE_API_BASE}/api/auth/email-notifications`, {
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    });
    const body = (await response.json().catch(() => ({}))) as Partial<
      EmailNotificationSettingsResponse
    > & { error?: string };
    if (!response.ok) {
      throw new Error(apiErrorMessage(body.error) || 'Unable to load account email notification settings.');
    }
    return {
      emailDeliveryConfigured: Boolean(body.emailDeliveryConfigured),
      fromAddress: body.fromAddress ?? '',
      loginAlertsEnabled: body.loginAlertsEnabled !== false,
      recentEmails: body.recentEmails ?? [],
    };
  },

  async updateEmailNotificationSettings(
    authToken: string,
    loginAlertsEnabled: boolean,
  ): Promise<EmailNotificationSettingsResponse> {
    const response = await fetch(`${REMOTE_API_BASE}/api/auth/email-notifications`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ loginAlertsEnabled }),
    });
    const body = (await response.json().catch(() => ({}))) as Partial<
      EmailNotificationSettingsResponse
    > & { error?: string };
    if (!response.ok) {
      throw new Error(apiErrorMessage(body.error) || 'Unable to update email notification preference.');
    }
    return {
      emailDeliveryConfigured: Boolean(body.emailDeliveryConfigured),
      fromAddress: body.fromAddress ?? '',
      loginAlertsEnabled: body.loginAlertsEnabled !== false,
      recentEmails: body.recentEmails ?? [],
    };
  },

  async fetchFcmStatus(
    authToken: string,
    profileId?: string,
  ): Promise<FcmStatusResponse> {
    const query = profileId ? `?profileId=${encodeURIComponent(profileId)}` : '';
    const response = await fetch(`${REMOTE_API_BASE}/api/fcm/status${query}`, {
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    });
    const body = (await response.json().catch(() => ({}))) as Partial<FcmStatusResponse> & {
      error?: unknown;
    };
    if (!response.ok) {
      throw new Error(apiErrorMessage(body.error) || 'Unable to load mobile push device status.');
    }
    return {
      fcmConfigured: Boolean(body.fcmConfigured),
      projectIdConfigured: Boolean(body.projectIdConfigured),
      devices: body.devices ?? [],
      recentDispatches: body.recentDispatches ?? [],
      dialysisSchedule: body.dialysisSchedule ?? null,
    };
  },

  async registerFcmDeviceToken(
    authToken: string,
    payload: {
      token: string;
      platform: FcmPlatform;
      deviceLabel: string;
      profileId: string;
    },
  ): Promise<FcmStatusResponse> {
    const response = await fetch(`${REMOTE_API_BASE}/api/fcm/register-token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => ({}))) as Partial<FcmStatusResponse> & {
      error?: unknown;
    };
    if (!response.ok) {
      throw new Error(apiErrorMessage(body.error) || 'Could not register push device token.');
    }
    return {
      fcmConfigured: Boolean(body.fcmConfigured),
      projectIdConfigured: Boolean(body.projectIdConfigured),
      devices: body.devices ?? [],
      recentDispatches: body.recentDispatches ?? [],
      dialysisSchedule: body.dialysisSchedule ?? null,
    };
  },

  async deleteFcmDevice(
    authToken: string,
    deviceId: string,
    profileId?: string,
  ): Promise<FcmStatusResponse> {
    const query = profileId ? `?profileId=${encodeURIComponent(profileId)}` : '';
    const response = await fetch(
      `${REMOTE_API_BASE}/api/fcm/devices/${encodeURIComponent(deviceId)}${query}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      },
    );
    const body = (await response.json().catch(() => ({}))) as Partial<FcmStatusResponse> & {
      error?: unknown;
    };
    if (!response.ok) {
      throw new Error(apiErrorMessage(body.error) || 'Could not remove registered push device.');
    }
    return {
      fcmConfigured: Boolean(body.fcmConfigured),
      projectIdConfigured: Boolean(body.projectIdConfigured),
      devices: body.devices ?? [],
      recentDispatches: body.recentDispatches ?? [],
      dialysisSchedule: body.dialysisSchedule ?? null,
    };
  },

  async syncFcmMedications(
    authToken: string,
    payload: {
      profileId: string;
      timezoneOffsetMin: number;
      localDateKey: string;
      medications: MedicationItem[];
    },
  ): Promise<FcmStatusResponse> {
    const response = await fetch(`${REMOTE_API_BASE}/api/fcm/medications/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => ({}))) as Partial<FcmStatusResponse> & {
      error?: unknown;
    };
    if (!response.ok) {
      throw new Error(apiErrorMessage(body.error) || 'Could not sync medication reminders for push alerts.');
    }
    return {
      fcmConfigured: Boolean(body.fcmConfigured),
      projectIdConfigured: Boolean(body.projectIdConfigured),
      devices: body.devices ?? [],
      recentDispatches: body.recentDispatches ?? [],
      dialysisSchedule: body.dialysisSchedule ?? null,
    };
  },

  async triggerFcmMedicationPush(
    authToken: string,
    payload: {
      profileId: string;
      medId: string;
      medName: string;
      dose: string;
      frequency?: string;
      timeLabel: string;
      clinicalNote: string;
      targetScope?: 'mobile' | 'all';
    },
  ): Promise<FcmTriggerResponse> {
    const response = await fetch(`${REMOTE_API_BASE}/api/fcm/trigger-medication`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => ({}))) as Partial<FcmTriggerResponse> & {
      error?: unknown;
    };
    if (!response.ok || !body.logEntry) {
      throw new Error(apiErrorMessage(body.error) || 'Unable to trigger FCM push notification.');
    }
    return {
      ok: Boolean(body.ok),
      fcmConfigured: Boolean(body.fcmConfigured),
      projectIdConfigured: Boolean(body.projectIdConfigured),
      sentCount: body.sentCount ?? 0,
      targetCount: body.targetCount ?? 0,
      logEntry: body.logEntry,
      devices: body.devices ?? [],
      recentDispatches: body.recentDispatches ?? [],
      dialysisSchedule: body.dialysisSchedule ?? null,
    };
  },

  async saveFcmDialysisSchedule(
    authToken: string,
    payload: {
      profileId: string;
      enabled?: boolean;
      weekdays?: number[];
      sessionTime?: string;
      leadMinutes?: number;
      timezoneOffsetMin?: number;
    },
  ): Promise<FcmStatusResponse & { dialysisSchedule: FcmDialysisSchedule | null }> {
    const response = await fetch(`${REMOTE_API_BASE}/api/fcm/dialysis-schedule`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => ({}))) as Partial<FcmStatusResponse> & {
      error?: unknown;
    };
    if (!response.ok) {
      throw new Error(apiErrorMessage(body.error) || 'Unable to save hemodialysis push schedule.');
    }
    return {
      fcmConfigured: Boolean(body.fcmConfigured),
      projectIdConfigured: Boolean(body.projectIdConfigured),
      devices: body.devices ?? [],
      recentDispatches: body.recentDispatches ?? [],
      dialysisSchedule: body.dialysisSchedule ?? null,
    };
  },

  async triggerFcmDialysisPush(
    authToken: string,
    payload: {
      profileId: string;
      targetScope?: 'mobile' | 'all';
    },
  ): Promise<FcmTriggerResponse> {
    const response = await fetch(`${REMOTE_API_BASE}/api/fcm/trigger-dialysis`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => ({}))) as Partial<FcmTriggerResponse> & {
      error?: unknown;
    };
    if (!response.ok || !body.logEntry) {
      throw new Error(apiErrorMessage(body.error) || 'Unable to trigger hemodialysis push notification.');
    }
    return {
      ok: Boolean(body.ok),
      fcmConfigured: Boolean(body.fcmConfigured),
      projectIdConfigured: Boolean(body.projectIdConfigured),
      sentCount: body.sentCount ?? 0,
      targetCount: body.targetCount ?? 0,
      logEntry: body.logEntry,
      devices: body.devices ?? [],
      recentDispatches: body.recentDispatches ?? [],
      dialysisSchedule: body.dialysisSchedule ?? null,
    };
  },

  async fetchAutomationsState(
    authToken: string,
    profileId: string,
  ): Promise<AutomationsStateResponse> {
    const response = await fetch(
      `${REMOTE_API_BASE}/api/automations/state?profileId=${encodeURIComponent(profileId)}`,
      {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      },
    );
    const body = (await response.json().catch(() => ({}))) as Partial<AutomationsStateResponse> & {
      error?: unknown;
    };
    if (!response.ok) {
      throw new Error(apiErrorMessage(body.error) || 'Unable to load WhatsApp and Telegram automations.');
    }
    return {
      whatsappConfigured: Boolean(body.whatsappConfigured),
      whatsappPhoneNumberIdSet: Boolean(body.whatsappPhoneNumberIdSet),
      whatsappWebhookVerifySet: Boolean(body.whatsappWebhookVerifySet),
      telegramConfigured: Boolean(body.telegramConfigured),
      telegramBotUsername: body.telegramBotUsername ?? null,
      connections: body.connections ?? [],
      rules: body.rules ?? [],
      logs: body.logs ?? [],
    };
  },

  async saveMessagingConnection(
    authToken: string,
    payload: {
      profileId: string;
      channel: MessagingChannel;
      destination?: string;
      displayLabel?: string;
    },
  ): Promise<AutomationsStateResponse> {
    const response = await fetch(`${REMOTE_API_BASE}/api/automations/connections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => ({}))) as Partial<AutomationsStateResponse> & {
      error?: unknown;
    };
    if (!response.ok) {
      throw new Error(apiErrorMessage(body.error) || 'Unable to save messaging connection.');
    }
    return {
      whatsappConfigured: Boolean(body.whatsappConfigured),
      whatsappPhoneNumberIdSet: Boolean(body.whatsappPhoneNumberIdSet),
      whatsappWebhookVerifySet: Boolean(body.whatsappWebhookVerifySet),
      telegramConfigured: Boolean(body.telegramConfigured),
      telegramBotUsername: body.telegramBotUsername ?? null,
      connections: body.connections ?? [],
      rules: body.rules ?? [],
      logs: body.logs ?? [],
    };
  },

  async toggleMessagingConnection(
    authToken: string,
    connectionId: string,
    enabled: boolean,
  ): Promise<AutomationsStateResponse> {
    const response = await fetch(
      `${REMOTE_API_BASE}/api/automations/connections/${encodeURIComponent(connectionId)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ enabled }),
      },
    );
    const body = (await response.json().catch(() => ({}))) as Partial<AutomationsStateResponse> & {
      error?: unknown;
    };
    if (!response.ok) {
      throw new Error(apiErrorMessage(body.error) || 'Could not update connection.');
    }
    return {
      whatsappConfigured: Boolean(body.whatsappConfigured),
      whatsappPhoneNumberIdSet: Boolean(body.whatsappPhoneNumberIdSet),
      whatsappWebhookVerifySet: Boolean(body.whatsappWebhookVerifySet),
      telegramConfigured: Boolean(body.telegramConfigured),
      telegramBotUsername: body.telegramBotUsername ?? null,
      connections: body.connections ?? [],
      rules: body.rules ?? [],
      logs: body.logs ?? [],
    };
  },

  async deleteMessagingConnection(
    authToken: string,
    connectionId: string,
  ): Promise<AutomationsStateResponse> {
    const response = await fetch(
      `${REMOTE_API_BASE}/api/automations/connections/${encodeURIComponent(connectionId)}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      },
    );
    const body = (await response.json().catch(() => ({}))) as Partial<AutomationsStateResponse> & {
      error?: unknown;
    };
    if (!response.ok) {
      throw new Error(apiErrorMessage(body.error) || 'Could not remove connection.');
    }
    return {
      whatsappConfigured: Boolean(body.whatsappConfigured),
      whatsappPhoneNumberIdSet: Boolean(body.whatsappPhoneNumberIdSet),
      whatsappWebhookVerifySet: Boolean(body.whatsappWebhookVerifySet),
      telegramConfigured: Boolean(body.telegramConfigured),
      telegramBotUsername: body.telegramBotUsername ?? null,
      connections: body.connections ?? [],
      rules: body.rules ?? [],
      logs: body.logs ?? [],
    };
  },

  async testMessagingConnection(
    authToken: string,
    connectionId: string,
  ): Promise<
    AutomationsStateResponse & {
      delivery?: { ok: boolean; status: string; detail: string };
    }
  > {
    const response = await fetch(
      `${REMOTE_API_BASE}/api/automations/connections/${encodeURIComponent(connectionId)}/test`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      },
    );
    const body = (await response.json().catch(() => ({}))) as Partial<AutomationsStateResponse> & {
      delivery?: { ok: boolean; status: string; detail: string };
      error?: unknown;
    };
    if (!response.ok) {
      throw new Error(apiErrorMessage(body.error) || 'Test message failed.');
    }
    return {
      delivery: body.delivery,
      whatsappConfigured: Boolean(body.whatsappConfigured),
      whatsappPhoneNumberIdSet: Boolean(body.whatsappPhoneNumberIdSet),
      whatsappWebhookVerifySet: Boolean(body.whatsappWebhookVerifySet),
      telegramConfigured: Boolean(body.telegramConfigured),
      telegramBotUsername: body.telegramBotUsername ?? null,
      connections: body.connections ?? [],
      rules: body.rules ?? [],
      logs: body.logs ?? [],
    };
  },

  async updateAutomationRule(
    authToken: string,
    payload: {
      profileId: string;
      ruleId: string;
      enabled?: boolean;
      scheduleTime?: string;
      channels?: AutomationChannelTarget[];
      timezoneOffsetMin?: number;
    },
  ): Promise<AutomationsStateResponse> {
    const response = await fetch(`${REMOTE_API_BASE}/api/automations/rules`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => ({}))) as Partial<AutomationsStateResponse> & {
      error?: unknown;
    };
    if (!response.ok) {
      throw new Error(apiErrorMessage(body.error) || 'Could not update automation rule.');
    }
    return {
      whatsappConfigured: Boolean(body.whatsappConfigured),
      whatsappPhoneNumberIdSet: Boolean(body.whatsappPhoneNumberIdSet),
      whatsappWebhookVerifySet: Boolean(body.whatsappWebhookVerifySet),
      telegramConfigured: Boolean(body.telegramConfigured),
      telegramBotUsername: body.telegramBotUsername ?? null,
      connections: body.connections ?? [],
      rules: body.rules ?? [],
      logs: body.logs ?? [],
    };
  },

  async runAutomationRule(
    authToken: string,
    ruleId: string,
  ): Promise<AutomationsStateResponse & { deliveredAny?: boolean }> {
    const response = await fetch(
      `${REMOTE_API_BASE}/api/automations/rules/${encodeURIComponent(ruleId)}/run`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      },
    );
    const body = (await response.json().catch(() => ({}))) as Partial<AutomationsStateResponse> & {
      deliveredAny?: boolean;
      error?: unknown;
    };
    if (!response.ok) {
      throw new Error(apiErrorMessage(body.error) || 'Could not run automation rule.');
    }
    return {
      deliveredAny: Boolean(body.deliveredAny),
      whatsappConfigured: Boolean(body.whatsappConfigured),
      whatsappPhoneNumberIdSet: Boolean(body.whatsappPhoneNumberIdSet),
      whatsappWebhookVerifySet: Boolean(body.whatsappWebhookVerifySet),
      telegramConfigured: Boolean(body.telegramConfigured),
      telegramBotUsername: body.telegramBotUsername ?? null,
      connections: body.connections ?? [],
      rules: body.rules ?? [],
      logs: body.logs ?? [],
    };
  },

  async triggerAutomationEvent(
    authToken: string,
    payload: {
      profileId: string;
      ruleType: string;
      summary: string;
      dedupeKey?: string;
    },
  ): Promise<void> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    await fetch(`${REMOTE_API_BASE}/api/automations/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    }).catch(() => {
      // Ignore background event automation failures gracefully
    });
  },
};
