import {
  formatConnectionDiagnostic,
  getApiBaseUrl,
} from '../config/serverConfig';
import {
  AuthSessionResponse,
  BilanExtractionResult,
  CareChatMessage,
  CareModality,
  FcmMedicationSchedule,
  FcmPlatform,
  FcmStatusResponse,
  FcmTriggerResponse,
  HdCareProfileInput,
  PatientProfile,
  PatientQuickContacts,
  ScannedNutritionLabelResult,
  UserAccount,
  WorkspaceRecordsPayload,
} from '../types/renal';

function apiErrorMessage(error: unknown): string | null {
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object' && 'message' in error && typeof (error as { message?: unknown }).message === 'string') {
    return (error as { message: string }).message;
  }
  return null;
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  customBaseUrl?: string,
): Promise<T> {
  const baseUrl = (customBaseUrl ?? getApiBaseUrl()).replace(/\/$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...options,
      signal: options.signal ?? controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers ?? {}),
      },
    });

    const data = (await response.json().catch(() => ({}))) as T & {
      error?: unknown;
    };

    if (!response.ok) {
      throw new Error(
        apiErrorMessage(data.error) || `Request failed with status ${response.status}`,
      );
    }

    return data;
  } catch (err: unknown) {
    const rawMsg =
      err instanceof Error
        ? err.name === 'AbortError'
          ? 'Connection timed out while contacting the RenalCare server.'
          : err.message
        : 'Network request failed.';
    throw new Error(formatConnectionDiagnostic(baseUrl, rawMsg));
  } finally {
    clearTimeout(timer);
  }
}

export const mobileApiClient = {
  checkHealth(customBaseUrl?: string) {
    return requestJson<{ ok: boolean; database: string }>(
      '/api/health',
      {},
      customBaseUrl,
    );
  },

  register(payload: {
    fullName: string;
    email: string;
    password: string;
    createHdProfile: boolean;
    hdProfile?: HdCareProfileInput;
  }) {
    return requestJson<AuthSessionResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return requestJson<AuthSessionResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout(token: string) {
    return requestJson<Record<string, never>>('/api/auth/logout', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  },

  fetchMe(token: string) {
    return requestJson<{
      account: UserAccount;
      profiles: PatientProfile[];
      quickContactsByProfileId: Record<string, PatientQuickContacts>;
    }>('/api/auth/me', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  },

  updateAccount(
    token: string,
    payload: {
      fullName?: string;
      email?: string;
      currentPassword?: string;
    },
  ) {
    return requestJson<{
      token: string;
      account: UserAccount;
      emailChanged: boolean;
      message: string;
    }>('/api/auth/account', {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  },

  changePassword(
    token: string,
    payload: {
      currentPassword?: string;
      newPassword: string;
    },
  ) {
    return requestJson<{
      ok: boolean;
      account: UserAccount;
      message: string;
    }>('/api/auth/change-password', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  },

  forgotPassword(email: string) {
    return requestJson<{
      ok: boolean;
      emailDeliveryConfigured: boolean;
      message: string;
    }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  resetPassword(payload: {
    email: string;
    code: string;
    newPassword: string;
  }) {
    return requestJson<{ ok: boolean; message: string }>(
      '/api/auth/reset-password',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  createHdProfile(token: string, payload: HdCareProfileInput) {
    return requestJson<{
      profile: PatientProfile;
      quickContacts: PatientQuickContacts;
      profiles: PatientProfile[];
      quickContactsByProfileId: Record<string, PatientQuickContacts>;
    }>('/api/auth/profiles', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  },

  updateHdProfile(
    token: string,
    profileId: string,
    payload: Partial<HdCareProfileInput>,
  ) {
    return requestJson<{
      profile: PatientProfile;
      quickContacts: PatientQuickContacts;
      profiles: PatientProfile[];
      quickContactsByProfileId: Record<string, PatientQuickContacts>;
    }>(`/api/auth/profiles/${encodeURIComponent(profileId)}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  },

  fetchWorkspace(token: string, profileId: string) {
    return requestJson<WorkspaceRecordsPayload>(
      `/api/workspace/${encodeURIComponent(profileId)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );
  },

  saveWorkspace(
    token: string,
    profileId: string,
    payload: WorkspaceRecordsPayload,
  ) {
    return requestJson<WorkspaceRecordsPayload>(
      `/api/workspace/${encodeURIComponent(profileId)}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      },
    );
  },

  fetchFcmStatus(token: string, profileId?: string) {
    const query = profileId
      ? `?profileId=${encodeURIComponent(profileId)}`
      : '';
    return requestJson<FcmStatusResponse>(`/api/fcm/status${query}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  },

  registerFcmDevice(
    token: string,
    payload: {
      token: string;
      platform: FcmPlatform;
      deviceLabel: string;
      profileId: string;
    },
  ) {
    return requestJson<FcmStatusResponse>('/api/fcm/register-token', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  },

  removeFcmDevice(token: string, deviceId: string) {
    return requestJson<FcmStatusResponse & { deletedDeviceId: string }>(
      `/api/fcm/devices/${encodeURIComponent(deviceId)}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );
  },

  fetchFcmMedications(token: string, profileId?: string) {
    const query = profileId
      ? `?profileId=${encodeURIComponent(profileId)}`
      : '';
    return requestJson<{ medications: FcmMedicationSchedule[] }>(
      `/api/fcm/medications${query}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );
  },

  toggleMobileMedicationDose(
    token: string,
    payload: {
      profileId: string;
      medId: string;
      timeLabel: string;
      localDateKey?: string;
    },
  ) {
    return requestJson<{ medication: FcmMedicationSchedule }>(
      '/api/fcm/medications/toggle-dose',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      },
    );
  },

  updateDialysisSchedule(
    token: string,
    payload: {
      profileId: string;
      enabled?: boolean;
      weekdays?: number[];
      sessionTime?: string;
      leadMinutes?: number;
      timezoneOffsetMin?: number;
    },
  ) {
    return requestJson<FcmStatusResponse>('/api/fcm/dialysis-schedule', {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  },

  triggerMobileMedicationPush(
    token: string,
    payload: {
      profileId: string;
      medId: string;
      medName: string;
      dose: string;
      frequency?: string;
      timeLabel: string;
      clinicalNote?: string;
      targetScope?: 'mobile' | 'all';
    },
  ) {
    return requestJson<FcmTriggerResponse>('/api/fcm/trigger-medication', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  },

  triggerMobileDialysisPush(
    token: string,
    payload: {
      profileId: string;
      targetScope?: 'mobile' | 'all';
    },
  ) {
    return requestJson<FcmTriggerResponse>('/api/fcm/trigger-dialysis', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  },

  async scanNutritionLabel(
    token: string,
    payload: {
      imageBase64: string;
      mimeType: string;
      modality: CareModality;
      cadenceLabel: string;
    },
  ): Promise<ScannedNutritionLabelResult> {
    const res = await requestJson<{ scanResult: ScannedNutritionLabelResult }>(
      '/api/nutrition-scan',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      },
    );
    return res.scanResult;
  },

  async extractBilanDocument(
    token: string,
    payload: { fileBase64: string; mimeType: string },
  ): Promise<BilanExtractionResult> {
    const res = await requestJson<{ bilanResult: BilanExtractionResult }>(
      '/api/labs/extract-bilan',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      },
    );
    return res.bilanResult;
  },

  async sendChatMessage(
    token: string,
    payload: {
      messages: Pick<CareChatMessage, 'role' | 'text'>[];
      profileId: string;
      cadence: import('../types/renal').DayCadence;
    },
  ): Promise<string> {
    const res = await requestJson<{ reply: string }>('/api/chat', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return res.reply;
  },
};
