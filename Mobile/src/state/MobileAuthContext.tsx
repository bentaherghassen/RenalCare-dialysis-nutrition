import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { mobileApiClient } from '../api/renalApiClient';
import {
  getActiveServerConfig,
  normalizeServerUrl,
  setRuntimeServerUrlOverride,
} from '../config/serverConfig';
import {
  registerDeviceForFcmPush,
  syncLocalMedicationReminders,
} from '../services/fcmNotifications';
import {
  readServerUrlOverride,
  readSessionToken,
  saveServerUrlOverride,
  saveSessionToken,
} from '../services/sessionStorage';
import {
  DailyLogEntry,
  DayCadence,
  FcmMedicationSchedule,
  FcmStatusResponse,
  HdCareProfileInput,
  NutrientKey,
  PatientProfile,
  PatientQuickContacts,
  ServerConnectionState,
  UserAccount,
  WorkspaceRecordsPayload,
} from '../types/renal';

function getLocalDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const EMPTY_WORKSPACE: WorkspaceRecordsPayload = {
  logs: [],
  medications: [],
  clinicalNotes: [],
  monthlyLabs: [],
  invoices: [],
  paymentMethods: [],
  receipts: [],
  favoriteRecipeIds: [],
};

interface MobileAuthContextValue {
  bootstrapping: boolean;
  authBusy: boolean;
  fcmBusy: boolean;
  workspaceBusy: boolean;
  fcmNotice: string | null;
  localRemindersScheduled: number;
  serverConnection: ServerConnectionState;
  sessionToken: string | null;
  account: UserAccount | null;
  profiles: PatientProfile[];
  activeProfile: PatientProfile | null;
  activeQuickContacts: PatientQuickContacts | null;
  activeCadence: DayCadence;
  workspace: WorkspaceRecordsPayload;
  consumedTotals: Record<NutrientKey, number>;
  fcmStatus: FcmStatusResponse | null;
  fcmMedications: FcmMedicationSchedule[];
  setActiveCadence: (cadence: DayCadence) => void;
  selectProfile: (profileId: string) => void;
  checkServerHealth: (candidateUrl?: string) => Promise<boolean>;
  updateServerUrl: (rawUrl: string) => Promise<boolean>;
  resetServerUrl: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    createHdProfile: boolean;
    hdProfile?: HdCareProfileInput;
  }) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<{
    ok: boolean;
    emailDeliveryConfigured: boolean;
    message: string;
  }>;
  confirmPasswordReset: (payload: {
    email: string;
    code: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; message: string }>;
  updateAccountDetails: (payload: {
    fullName?: string;
    email?: string;
    currentPassword?: string;
  }) => Promise<string>;
  changePassword: (payload: {
    currentPassword?: string;
    newPassword: string;
  }) => Promise<string>;
  createProfile: (payload: HdCareProfileInput) => Promise<PatientProfile>;
  updateProfile: (
    profileId: string,
    payload: Partial<HdCareProfileInput>,
  ) => Promise<PatientProfile>;
  refreshWorkspace: () => Promise<void>;
  addLogEntry: (entry: Omit<DailyLogEntry, 'id' | 'patientId'>) => Promise<void>;
  deleteLogEntry: (logId: string) => Promise<void>;
  refreshMedications: () => Promise<void>;
  enablePushNotifications: () => Promise<void>;
  toggleDoseTaken: (
    profileId: string,
    medId: string,
    timeLabel: string,
  ) => Promise<void>;
  updateDialysisPushSchedule: (payload: {
    enabled?: boolean;
    sessionTime?: string;
    leadMinutes?: number;
  }) => Promise<void>;
  triggerTestMedicationPush: () => Promise<void>;
  triggerTestDialysisPush: () => Promise<void>;
  signOut: () => Promise<void>;
}

const MobileAuthContext = createContext<MobileAuthContextValue | null>(null);

export const MobileAuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const initialServer = getActiveServerConfig();
  const [serverConnection, setServerConnection] =
    useState<ServerConnectionState>({
      url: initialServer.url,
      source: initialServer.source,
      status: 'checking',
    });

  const [bootstrapping, setBootstrapping] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [fcmBusy, setFcmBusy] = useState(false);
  const [workspaceBusy, setWorkspaceBusy] = useState(false);
  const [fcmNotice, setFcmNotice] = useState<string | null>(null);
  const [localRemindersScheduled, setLocalRemindersScheduled] = useState(0);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [profiles, setProfiles] = useState<PatientProfile[]>([]);
  const [quickContactsMap, setQuickContactsMap] = useState<
    Record<string, PatientQuickContacts>
  >({});
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [activeCadence, setActiveCadence] =
    useState<DayCadence>('dialysis_day');
  const [workspace, setWorkspace] =
    useState<WorkspaceRecordsPayload>(EMPTY_WORKSPACE);
  const [fcmStatus, setFcmStatus] = useState<FcmStatusResponse | null>(null);
  const [fcmMedications, setFcmMedications] = useState<FcmMedicationSchedule[]>(
    [],
  );
  const autoRegisteredTokenRef = useRef<string | null>(null);

  const checkServerHealth = useCallback(
    async (candidateUrl?: string): Promise<boolean> => {
      const cfg = getActiveServerConfig();
      const targetUrl = candidateUrl ?? cfg.url;
      setServerConnection({
        url: targetUrl,
        source: candidateUrl ? 'custom' : cfg.source,
        status: 'checking',
      });

      try {
        const res = await mobileApiClient.checkHealth(targetUrl);
        setServerConnection({
          url: targetUrl,
          source: candidateUrl ? 'custom' : cfg.source,
          status: res.ok ? 'connected' : 'error',
          database: res.database,
          checkedAt: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        });
        return Boolean(res.ok);
      } catch (err: unknown) {
        setServerConnection({
          url: targetUrl,
          source: candidateUrl ? 'custom' : cfg.source,
          status: 'error',
          error:
            err instanceof Error
              ? err.message
              : 'Unable to reach RenalCare server.',
          checkedAt: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        });
        return false;
      }
    },
    [],
  );

  const updateServerUrl = useCallback(
    async (rawUrl: string): Promise<boolean> => {
      const normalized = normalizeServerUrl(rawUrl);
      if (!normalized) {
        setServerConnection((prev) => ({
          ...prev,
          status: 'error',
          error:
            'Enter a valid http:// or https:// server URL (e.g. http://localhost:3000 or https://your-app.run.app).',
        }));
        return false;
      }
      setRuntimeServerUrlOverride(normalized);
      await saveServerUrlOverride(normalized);
      return checkServerHealth(normalized);
    },
    [checkServerHealth],
  );

  const resetServerUrl = useCallback(async () => {
    setRuntimeServerUrlOverride(null);
    await saveServerUrlOverride(null);
    await checkServerHealth();
  }, [checkServerHealth]);

  const loadProfileWorkspace = useCallback(
    async (token: string, profileId?: string) => {
      if (!profileId) {
        setWorkspace(EMPTY_WORKSPACE);
        return;
      }
      setWorkspaceBusy(true);
      try {
        const data = await mobileApiClient.fetchWorkspace(token, profileId);
        setWorkspace(data);
      } catch {
        setWorkspace(EMPTY_WORKSPACE);
      } finally {
        setWorkspaceBusy(false);
      }
    },
    [],
  );

  const loadFcmState = useCallback(async (token: string, profileId?: string) => {
    try {
      const status = await mobileApiClient.fetchFcmStatus(token, profileId);
      setFcmStatus(status);
      const meds = Array.isArray(status.medications) ? status.medications : [];
      setFcmMedications(meds);
      const scheduled = await syncLocalMedicationReminders(
        meds,
        status.dialysisSchedule ?? null,
      );
      setLocalRemindersScheduled(scheduled);
    } catch {
      // Non-blocking sync failure
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const savedOverride = await readServerUrlOverride();
        if (savedOverride) {
          setRuntimeServerUrlOverride(savedOverride);
        }
        await checkServerHealth();

        const storedToken = await readSessionToken();
        if (!storedToken) return;
        const me = await mobileApiClient.fetchMe(storedToken);
        if (!active) return;
        setSessionToken(storedToken);
        setAccount(me.account);
        setProfiles(me.profiles);
        setQuickContactsMap(me.quickContactsByProfileId);
        const firstProfile = me.profiles[0] ?? null;
        if (firstProfile) {
          setActiveProfileId(firstProfile.id);
          setActiveCadence(firstProfile.defaultCadence);
        }
        await Promise.all([
          loadFcmState(storedToken, firstProfile?.id),
          loadProfileWorkspace(storedToken, firstProfile?.id),
        ]);
      } catch {
        await saveSessionToken(null);
      } finally {
        if (active) setBootstrapping(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [checkServerHealth, loadFcmState, loadProfileWorkspace]);

  const applySession = useCallback(
    async (data: {
      token: string;
      account: UserAccount;
      profiles: PatientProfile[];
      quickContactsByProfileId: Record<string, PatientQuickContacts>;
      createdProfile?: PatientProfile | null;
    }) => {
      await saveSessionToken(data.token);
      setSessionToken(data.token);
      setAccount(data.account);
      setProfiles(data.profiles);
      setQuickContactsMap(data.quickContactsByProfileId);
      const nextProfile = data.createdProfile ?? data.profiles[0] ?? null;
      if (nextProfile) {
        setActiveProfileId(nextProfile.id);
        setActiveCadence(nextProfile.defaultCadence);
      } else {
        setActiveProfileId(null);
      }
      await Promise.all([
        loadFcmState(data.token, nextProfile?.id),
        loadProfileWorkspace(data.token, nextProfile?.id),
      ]);
    },
    [loadFcmState, loadProfileWorkspace],
  );

  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) ?? profiles[0] ?? null;
  const activeQuickContacts = activeProfile
    ? quickContactsMap[activeProfile.id] ?? null
    : null;

  const consumedTotals = useMemo<Record<NutrientKey, number>>(() => {
    const totals: Record<NutrientKey, number> = {
      potassium: 0,
      phosphorus: 0,
      sodium: 0,
      protein: 0,
      fluid: 0,
    };
    const pid = activeProfile?.id;
    for (const entry of workspace.logs) {
      if (pid && entry.patientId && entry.patientId !== pid) continue;
      totals.potassium += Number(entry.potassiumMg) || 0;
      totals.phosphorus += Number(entry.phosphorusMg) || 0;
      totals.sodium += Number(entry.sodiumMg) || 0;
      totals.protein += Number(entry.proteinG) || 0;
      totals.fluid += Number(entry.fluidMl) || 0;
    }
    return totals;
  }, [workspace.logs, activeProfile?.id]);

  useEffect(() => {
    if (!sessionToken || !activeProfile) return;
    if (autoRegisteredTokenRef.current === sessionToken) return;
    autoRegisteredTokenRef.current = sessionToken;

    let cancelled = false;
    (async () => {
      try {
        const outcome = await registerDeviceForFcmPush();
        if (cancelled) return;
        if (outcome.ok && outcome.token && outcome.platform) {
          const updated = await mobileApiClient.registerFcmDevice(sessionToken, {
            token: outcome.token,
            platform: outcome.platform,
            deviceLabel: outcome.deviceLabel || 'RenalCare Mobile',
            profileId: activeProfile.id,
          });
          if (!cancelled) {
            setFcmStatus(updated);
            setFcmMedications(updated.medications ?? []);
            const scheduled = await syncLocalMedicationReminders(
              updated.medications ?? [],
              updated.dialysisSchedule ?? null,
            );
            setLocalRemindersScheduled(scheduled);
          }
        }
      } catch {
        // Non-blocking background registration
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sessionToken, activeProfile]);

  const refreshWorkspace = useCallback(async () => {
    if (!sessionToken || !activeProfile) return;
    await loadProfileWorkspace(sessionToken, activeProfile.id);
  }, [sessionToken, activeProfile, loadProfileWorkspace]);

  const addLogEntry = useCallback(
    async (entry: Omit<DailyLogEntry, 'id' | 'patientId'>) => {
      if (!sessionToken || !activeProfile) {
        throw new Error('Sign in and select a care profile to log entries.');
      }
      setWorkspaceBusy(true);
      try {
        const newEntry: DailyLogEntry = {
          ...entry,
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          patientId: activeProfile.id,
        };
        const nextPayload: WorkspaceRecordsPayload = {
          ...workspace,
          logs: [newEntry, ...workspace.logs],
        };
        const saved = await mobileApiClient.saveWorkspace(
          sessionToken,
          activeProfile.id,
          nextPayload,
        );
        setWorkspace(saved);
      } finally {
        setWorkspaceBusy(false);
      }
    },
    [sessionToken, activeProfile, workspace],
  );

  const deleteLogEntry = useCallback(
    async (logId: string) => {
      if (!sessionToken || !activeProfile) return;
      setWorkspaceBusy(true);
      try {
        const nextPayload: WorkspaceRecordsPayload = {
          ...workspace,
          logs: workspace.logs.filter((l) => l.id !== logId),
        };
        const saved = await mobileApiClient.saveWorkspace(
          sessionToken,
          activeProfile.id,
          nextPayload,
        );
        setWorkspace(saved);
      } finally {
        setWorkspaceBusy(false);
      }
    },
    [sessionToken, activeProfile, workspace],
  );

  const refreshMedications = useCallback(async () => {
    if (!sessionToken) return;
    setFcmBusy(true);
    try {
      await Promise.all([
        loadFcmState(sessionToken, activeProfile?.id),
        loadProfileWorkspace(sessionToken, activeProfile?.id),
      ]);
      setFcmNotice('Care workspace, medications, and HD schedule synced.');
    } finally {
      setFcmBusy(false);
    }
  }, [sessionToken, activeProfile, loadFcmState, loadProfileWorkspace]);

  const enablePushNotifications = useCallback(async () => {
    if (!sessionToken) return;
    setFcmBusy(true);
    setFcmNotice(null);
    try {
      const outcome = await registerDeviceForFcmPush();
      if (!outcome.ok || !outcome.token || !outcome.platform) {
        const scheduled = await syncLocalMedicationReminders(
          fcmMedications,
          fcmStatus?.dialysisSchedule ?? null,
        );
        setLocalRemindersScheduled(scheduled);
        setFcmNotice(
          outcome.reason ||
            'Unable to obtain a native FCM device token on this device.',
        );
        return;
      }

      const targetProfileId = activeProfile?.id || 'default';
      const updated = await mobileApiClient.registerFcmDevice(sessionToken, {
        token: outcome.token,
        platform: outcome.platform,
        deviceLabel: outcome.deviceLabel || 'RenalCare Mobile',
        profileId: targetProfileId,
      });
      setFcmStatus(updated);
      const meds = Array.isArray(updated.medications)
        ? updated.medications
        : fcmMedications;
      setFcmMedications(meds);
      const scheduled = await syncLocalMedicationReminders(
        meds,
        updated.dialysisSchedule ?? null,
      );
      setLocalRemindersScheduled(scheduled);
      setFcmNotice(
        `Registered ${outcome.deviceLabel || 'mobile device'} for FCM medication & HD reminders.`,
      );
    } catch (err) {
      setFcmNotice(
        err instanceof Error
          ? err.message
          : 'Failed to register mobile device for FCM push alerts.',
      );
    } finally {
      setFcmBusy(false);
    }
  }, [sessionToken, activeProfile, fcmMedications, fcmStatus]);

  const toggleDoseTaken = useCallback(
    async (profileId: string, medId: string, timeLabel: string) => {
      if (!sessionToken) return;
      setFcmBusy(true);
      try {
        const res = await mobileApiClient.toggleMobileMedicationDose(
          sessionToken,
          {
            profileId,
            medId,
            timeLabel,
            localDateKey: getLocalDateKey(),
          },
        );
        setFcmMedications((prev) =>
          prev.map((m) =>
            m.profileId === res.medication.profileId &&
            m.medId === res.medication.medId
              ? res.medication
              : m,
          ),
        );
      } catch (err) {
        setFcmNotice(
          err instanceof Error
            ? err.message
            : 'Unable to update dose status right now.',
        );
      } finally {
        setFcmBusy(false);
      }
    },
    [sessionToken],
  );

  const updateDialysisPushSchedule = useCallback(
    async (payload: {
      enabled?: boolean;
      sessionTime?: string;
      leadMinutes?: number;
    }) => {
      if (!sessionToken || !activeProfile) return;
      setFcmBusy(true);
      try {
        const updated = await mobileApiClient.updateDialysisSchedule(
          sessionToken,
          {
            profileId: activeProfile.id,
            ...payload,
            timezoneOffsetMin: -new Date().getTimezoneOffset(),
          },
        );
        setFcmStatus(updated);
        const scheduled = await syncLocalMedicationReminders(
          fcmMedications,
          updated.dialysisSchedule ?? null,
        );
        setLocalRemindersScheduled(scheduled);
        setFcmNotice('Hemodialysis push reminder schedule updated.');
      } catch (err) {
        setFcmNotice(
          err instanceof Error
            ? err.message
            : 'Unable to update hemodialysis push schedule.',
        );
      } finally {
        setFcmBusy(false);
      }
    },
    [sessionToken, activeProfile, fcmMedications],
  );

  const triggerTestMedicationPush = useCallback(async () => {
    if (!sessionToken) return;
    setFcmBusy(true);
    setFcmNotice(null);
    try {
      const targetProfileId = activeProfile?.id || 'default';
      const firstMed =
        fcmMedications.find((m) => m.profileId === targetProfileId) ??
        fcmMedications[0];
      const res = await mobileApiClient.triggerMobileMedicationPush(
        sessionToken,
        {
          profileId: firstMed?.profileId || targetProfileId,
          medId: firstMed?.medId || 'test-binder-dose',
          medName: firstMed?.medName || 'Sevelamer Carbonate',
          dose: firstMed?.dose || '800 mg',
          frequency: firstMed?.frequency || 'With Every Meal',
          timeLabel:
            firstMed?.scheduledTimes[0] ||
            new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            }),
          clinicalNote:
            firstMed?.clinicalNote ||
            'Scheduled medication & phosphate binder reminder test via FCM.',
          targetScope: 'all',
        },
      );
      setFcmStatus(res);
      setFcmNotice(res.logEntry?.detail || 'Test push triggered.');
    } catch (err) {
      setFcmNotice(
        err instanceof Error
          ? err.message
          : 'Unable to dispatch test medication push.',
      );
    } finally {
      setFcmBusy(false);
    }
  }, [sessionToken, activeProfile, fcmMedications]);

  const triggerTestDialysisPush = useCallback(async () => {
    if (!sessionToken || !activeProfile) return;
    setFcmBusy(true);
    setFcmNotice(null);
    try {
      const res = await mobileApiClient.triggerMobileDialysisPush(sessionToken, {
        profileId: activeProfile.id,
        targetScope: 'all',
      });
      setFcmStatus(res);
      setFcmNotice(res.logEntry?.detail || 'Hemodialysis push test triggered.');
    } catch (err) {
      setFcmNotice(
        err instanceof Error
          ? err.message
          : 'Unable to dispatch hemodialysis push reminder.',
      );
    } finally {
      setFcmBusy(false);
    }
  }, [sessionToken, activeProfile]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      setAuthBusy(true);
      try {
        const res = await mobileApiClient.login({ email, password });
        await applySession(res);
      } finally {
        setAuthBusy(false);
      }
    },
    [applySession],
  );

  const register = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      password: string;
      createHdProfile: boolean;
      hdProfile?: HdCareProfileInput;
    }) => {
      setAuthBusy(true);
      try {
        const res = await mobileApiClient.register(payload);
        await applySession(res);
      } finally {
        setAuthBusy(false);
      }
    },
    [applySession],
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    setAuthBusy(true);
    try {
      return await mobileApiClient.forgotPassword(email);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const confirmPasswordReset = useCallback(
    async (payload: { email: string; code: string; newPassword: string }) => {
      setAuthBusy(true);
      try {
        return await mobileApiClient.resetPassword(payload);
      } finally {
        setAuthBusy(false);
      }
    },
    [],
  );

  const updateAccountDetails = useCallback(
    async (payload: {
      fullName?: string;
      email?: string;
      currentPassword?: string;
    }) => {
      if (!sessionToken) {
        throw new Error('Sign in required to update your account.');
      }
      setAuthBusy(true);
      try {
        const res = await mobileApiClient.updateAccount(sessionToken, payload);
        await saveSessionToken(res.token);
        setSessionToken(res.token);
        setAccount(res.account);
        return res.message;
      } finally {
        setAuthBusy(false);
      }
    },
    [sessionToken],
  );

  const changePassword = useCallback(
    async (payload: { currentPassword?: string; newPassword: string }) => {
      if (!sessionToken) {
        throw new Error('Sign in required to change your password.');
      }
      setAuthBusy(true);
      try {
        const res = await mobileApiClient.changePassword(sessionToken, payload);
        setAccount(res.account);
        return res.message;
      } finally {
        setAuthBusy(false);
      }
    },
    [sessionToken],
  );

  const createProfile = useCallback(
    async (payload: HdCareProfileInput): Promise<PatientProfile> => {
      if (!sessionToken) {
        throw new Error('Sign in required to create a care profile.');
      }
      setAuthBusy(true);
      try {
        const res = await mobileApiClient.createHdProfile(sessionToken, payload);
        setProfiles(res.profiles);
        setQuickContactsMap(res.quickContactsByProfileId);
        setActiveProfileId(res.profile.id);
        setActiveCadence(res.profile.defaultCadence);
        await Promise.all([
          loadFcmState(sessionToken, res.profile.id),
          loadProfileWorkspace(sessionToken, res.profile.id),
        ]);
        return res.profile;
      } finally {
        setAuthBusy(false);
      }
    },
    [sessionToken, loadFcmState, loadProfileWorkspace],
  );

  const updateProfile = useCallback(
    async (
      profileId: string,
      payload: Partial<HdCareProfileInput>,
    ): Promise<PatientProfile> => {
      if (!sessionToken) {
        throw new Error('Sign in required to edit your care profile.');
      }
      setAuthBusy(true);
      try {
        const res = await mobileApiClient.updateHdProfile(
          sessionToken,
          profileId,
          payload,
        );
        setProfiles(res.profiles);
        setQuickContactsMap(res.quickContactsByProfileId);
        if (activeProfile?.id === profileId) {
          setActiveCadence(res.profile.defaultCadence);
          await loadFcmState(sessionToken, profileId);
        }
        return res.profile;
      } finally {
        setAuthBusy(false);
      }
    },
    [sessionToken, activeProfile?.id, loadFcmState],
  );

  const signOut = useCallback(async () => {
    try {
      if (sessionToken) {
        await mobileApiClient.logout(sessionToken);
      }
    } catch {
      // Local sign-out must still complete if the server is unavailable.
      // Server-side revocation is guaranteed only when the request reaches the API.
    } finally {
      await saveSessionToken(null);
      autoRegisteredTokenRef.current = null;
      setSessionToken(null);
      setAccount(null);
      setProfiles([]);
      setQuickContactsMap({});
      setActiveProfileId(null);
      setWorkspace(EMPTY_WORKSPACE);
      setFcmStatus(null);
      setFcmMedications([]);
      setFcmNotice(null);
      setLocalRemindersScheduled(0);
    }
  }, [sessionToken]);

  const selectProfile = useCallback(
    (profileId: string) => {
      const target = profiles.find((p) => p.id === profileId);
      if (target) {
        setActiveProfileId(target.id);
        setActiveCadence(target.defaultCadence);
        if (sessionToken) {
          void loadFcmState(sessionToken, target.id);
          void loadProfileWorkspace(sessionToken, target.id);
        }
      }
    },
    [profiles, sessionToken, loadFcmState, loadProfileWorkspace],
  );

  return (
    <MobileAuthContext.Provider
      value={{
        bootstrapping,
        authBusy,
        fcmBusy,
        workspaceBusy,
        fcmNotice,
        localRemindersScheduled,
        serverConnection,
        sessionToken,
        account,
        profiles,
        activeProfile,
        activeQuickContacts,
        activeCadence,
        workspace,
        consumedTotals,
        fcmStatus,
        fcmMedications,
        setActiveCadence,
        selectProfile,
        checkServerHealth,
        updateServerUrl,
        resetServerUrl,
        signIn,
        register,
        requestPasswordReset,
        confirmPasswordReset,
        updateAccountDetails,
        changePassword,
        createProfile,
        updateProfile,
        refreshWorkspace,
        addLogEntry,
        deleteLogEntry,
        refreshMedications,
        enablePushNotifications,
        toggleDoseTaken,
        updateDialysisPushSchedule,
        triggerTestMedicationPush,
        triggerTestDialysisPush,
        signOut,
      }}
    >
      {children}
    </MobileAuthContext.Provider>
  );
};

export function useMobileAuth() {
  const ctx = useContext(MobileAuthContext);
  if (!ctx) {
    throw new Error('useMobileAuth must be used inside MobileAuthProvider');
  }
  return ctx;
}
