import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { renalDataService } from '../../core/network/renalDataService';
import {
  CACHE_KEYS,
  OutboxAction,
  OutboxEntity,
  localStore,
} from '../../core/storage/localStore';
import {
  googleSignIn,
  googleSignOut,
  initGoogleAuth,
} from '../../features/auth/data/googleAuthClient';
import {
  AutomationChannelTarget,
  AutomationsStateResponse,
  BilanExtractionResult,
  BillingInvoice,
  CareModality,
  ChangePasswordResponse,
  ClinicalNoteItem,
  DailyLogEntry,
  DayCadence,
  EmailNotificationSettingsResponse,
  FcmPlatform,
  FcmStatusResponse,
  FcmTriggerResponse,
  HdCareProfileInput,
  MedicationItem,
  MessagingChannel,
  MonthlyLabPanelEntry,
  PatientProfile,
  PatientQuickContacts,
  PatientWorkspaceRecords,
  PaymentMethodKind,
  PaymentReceipt,
  SavedPaymentMethod,
  ScannedNutritionLabelResult,
  UpdateAccountResponse,
  UserAccount,
} from '../../features/auth/domain/types';
import { registerWebFcmToken } from '../../features/health/data/fcmWebClient';
import {
  LabPanelThresholdEvaluation,
  evaluateLabPanelThresholds,
} from '../../features/health/domain/labThresholds';
import {
  AppLanguage,
  AppTranslations,
  TRANSLATIONS,
  ThemeMode,
} from '../../shared/i18n/translations';
import {
  PUBLIC_ROUTE_PATHS,
  resolveInitialRouteFromPathname,
} from '../../shared/seo/useSeoMetadata';

export type AppRoute =
  | 'landing'
  | 'about'
  | 'pricing'
  | 'privacy'
  | 'terms'
  | 'medical-notes'
  | 'support'
  | 'dashboard'
  | 'meal-check'
  | 'recipes'
  | 'care-summary'
  | 'billing'
  | 'assistant'
  | 'automations'
  | 'profile';

const EMPTY_GUEST_PROFILE: PatientProfile = {
  id: '__no_profile__',
  displayName: 'RenalCare Patient',
  initials: 'RC',
  modality: 'CKD',
  modalityLabel: 'Setup Pending',
  regimenSummary: 'Complete the 3-step setup to personalize your care plan.',
  defaultCadence: 'standard_ckd',
  dryWeightKg: null,
  careTeamContact: 'Your Nephrology Care Team',
  clinicianNote:
    'Complete the 3-step onboarding wizard to personalize daily allowances, baseline bloodwork, and care contacts.',
  renalFunction: {
    stageOrStatus: 'Pending Setup',
    eGFR: '—',
    eGFRUnit: 'mL/min/1.73m²',
    residualUrineOutput: 'Not entered',
    adequacyLabel: 'Care Plan',
    adequacyValue: 'Not configured',
    dialysisStatusLabel: 'Setup required',
    nextSessionOrReview: 'Complete 3-step onboarding',
    bloodPressure: '—',
    status: 'info',
    statusText: 'Setup pending',
  },
  weeklyTrends: [],
  labSnapshots: [],
  targetsByCadence: {
    standard_ckd: {
      potassium: {
        key: 'potassium',
        label: 'Potassium',
        unit: 'mg',
        dailyLimit: 2500,
        mode: 'cap',
        guidanceNote: 'Baseline CKD target until customized in onboarding.',
      },
      phosphorus: {
        key: 'phosphorus',
        label: 'Phosphorus',
        unit: 'mg',
        dailyLimit: 1000,
        mode: 'cap',
        guidanceNote: 'Avoid processed phosphate additives ("PHOS").',
      },
      sodium: {
        key: 'sodium',
        label: 'Sodium',
        unit: 'mg',
        dailyLimit: 2000,
        mode: 'cap',
        guidanceNote: 'Helps manage blood pressure and fluid retention.',
      },
      protein: {
        key: 'protein',
        label: 'Protein',
        unit: 'g',
        dailyLimit: 60,
        mode: 'cap',
        guidanceNote: 'Personalized protein guidance updates after Step 3.',
      },
      fluid: {
        key: 'fluid',
        label: 'Fluid',
        unit: 'mL',
        dailyLimit: 1500,
        mode: 'cap',
        guidanceNote: 'Fluid allowance updates from residual output and modality.',
      },
    },
  },
};

interface CareContextValue {
  profiles: PatientProfile[];
  activeProfile: PatientProfile;
  activeCadence: DayCadence;
  setActiveCadence: (cadence: DayCadence) => void;
  selectProfile: (profileId: string) => void;
  logs: DailyLogEntry[];
  activeProfileLogs: DailyLogEntry[];
  addLogEntry: (entry: Omit<DailyLogEntry, 'id' | 'patientId'>) => void;
  removeLogEntry: (entryId: string) => void;
  activeProfileMedications: MedicationItem[];
  addMedication: (med: Omit<MedicationItem, 'id' | 'patientId' | 'takenTimesToday'>) => void;
  toggleMedicationDose: (medId: string, timeLabel: string) => void;
  toggleMedicationReminder: (medId: string) => void;
  updateMedicationSupply: (
    medId: string,
    updates: {
      pillsRemaining?: number;
      refillThreshold?: number;
      pharmacyName?: string;
    },
  ) => void;
  requestMedicationRefill: (medId: string) => void;
  completeMedicationRefill: (medId: string, addedQuantity?: number) => void;
  removeMedication: (medId: string) => void;
  activeProfileClinicalNotes: ClinicalNoteItem[];
  addClinicalNote: (
    note: Omit<ClinicalNoteItem, 'id' | 'patientId' | 'createdAtLabel' | 'addressed'>,
  ) => void;
  toggleClinicalNoteAddressed: (noteId: string) => void;
  updateClinicalNote: (noteId: string, content: string) => void;
  removeClinicalNote: (noteId: string) => void;
  activeRoute: AppRoute;
  navigateTo: (route: AppRoute) => void;
  activeProfileMonthlyLabs: MonthlyLabPanelEntry[];
  addMonthlyLabEntry: (
    entry: Omit<MonthlyLabPanelEntry, 'id' | 'patientId'>,
  ) => MonthlyLabPanelEntry;
  removeMonthlyLabEntry: (entryId: string) => void;
  activeLabThresholdAlert: LabPanelThresholdEvaluation | null;
  isNewLabAlert: boolean;
  dismissLabThresholdAlert: (panelId: string) => void;
  isOffline: boolean;
  pendingSyncCount: number;
  lastCachedAt: string | null;
  activeProfileInvoices: BillingInvoice[];
  activeProfilePaymentMethods: SavedPaymentMethod[];
  activeProfileReceipts: PaymentReceipt[];
  autopayEnabled: boolean;
  toggleAutopay: () => void;
  addPaymentMethod: (method: {
    type: PaymentMethodKind;
    label: string;
    last4: string;
    expiry?: string;
    makeDefault?: boolean;
  }) => SavedPaymentMethod;
  setDefaultPaymentMethod: (methodId: string) => void;
  removePaymentMethod: (methodId: string) => void;
  payInvoice: (
    invoiceId: string,
    amount: number,
    methodLabel: string,
  ) => Promise<PaymentReceipt>;
  activeProfileQuickContacts: PatientQuickContacts;
  quickContactsByProfileId: Record<string, PatientQuickContacts>;
  updateQuickContacts: (contacts: PatientQuickContacts) => void;
  activeProfileFavoriteRecipeIds: string[];
  toggleFavoriteRecipe: (recipeId: string) => void;
  currentAccount: UserAccount | null;
  isAuthenticated: boolean;
  authBusy: boolean;
  onboardingModalOpen: boolean;
  openOnboardingModal: () => void;
  closeOnboardingModal: () => void;
  extractBilanFromFile: (file: {
    fileBase64: string;
    mimeType: string;
  }) => Promise<BilanExtractionResult>;
  scanNutritionLabel: (payload: {
    imageBase64: string;
    mimeType: string;
    modality: CareModality;
    cadenceLabel: string;
  }) => Promise<ScannedNutritionLabelResult>;
  sendCareChatMessage: (payload: {
    messages: Array<{ role: 'user' | 'assistant'; text: string }>;
    profileId: string;
    cadence: DayCadence;
  }) => Promise<string>;
  registerAccount: (payload: {
    fullName: string;
    email: string;
    password: string;
    createHdProfile: boolean;
    hdProfile?: HdCareProfileInput;
  }) => Promise<{ createdProfile: PatientProfile | null }>;
  loginAccount: (payload: { email: string; password: string }) => Promise<void>;
  loginWithGoogle: (options?: {
    createHdProfile?: boolean;
    hdProfile?: HdCareProfileInput;
  }) => Promise<{ createdProfile: PatientProfile | null; isNewAccount: boolean }>;
  logoutAccount: () => Promise<void>;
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
  resetPasswordWithGoogle: (newPassword: string) => Promise<{
    ok: boolean;
    email: string;
    message: string;
  }>;
  createHdCareProfile: (input: HdCareProfileInput) => Promise<PatientProfile>;
  updateCareProfile: (
    profileId: string,
    input: Partial<HdCareProfileInput>,
  ) => Promise<PatientProfile>;
  updateAccountDetails: (payload: {
    fullName?: string;
    email?: string;
    currentPassword?: string;
  }) => Promise<UpdateAccountResponse>;
  changeAccountPassword: (payload: {
    currentPassword?: string;
    newPassword: string;
  }) => Promise<ChangePasswordResponse>;
  deleteCareProfile: (profileId: string) => Promise<void>;
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
  language: AppLanguage;
  setLanguage: (next: AppLanguage) => void;
  t: AppTranslations;
  fcmStatus: FcmStatusResponse | null;
  fcmBusy: boolean;
  refreshFcmStatus: () => Promise<void>;
  registerFcmDevice: (payload: {
    token: string;
    platform: FcmPlatform;
    deviceLabel: string;
  }) => Promise<FcmStatusResponse>;
  removeFcmDevice: (deviceId: string) => Promise<void>;
  enableBrowserFcmPush: () => Promise<FcmStatusResponse>;
  triggerMobileMedicationPush: (payload: {
    medId: string;
    medName: string;
    dose: string;
    frequency?: string;
    timeLabel: string;
    clinicalNote: string;
    targetScope?: 'mobile' | 'all';
  }) => Promise<FcmTriggerResponse>;
  saveFcmDialysisSchedule: (payload: {
    enabled?: boolean;
    weekdays?: number[];
    sessionTime?: string;
    leadMinutes?: number;
  }) => Promise<FcmStatusResponse>;
  triggerMobileDialysisPush: (targetScope?: 'mobile' | 'all') => Promise<FcmTriggerResponse>;
  emailNotificationSettings: EmailNotificationSettingsResponse | null;
  emailPrefsBusy: boolean;
  authEmailNotice: string | null;
  refreshEmailNotificationSettings: () => Promise<void>;
  updateLoginAlertPreference: (enabled: boolean) => Promise<EmailNotificationSettingsResponse>;
  automationsState: AutomationsStateResponse | null;
  automationsBusy: boolean;
  refreshAutomationsState: () => Promise<void>;
  addMessagingConnection: (payload: {
    channel: MessagingChannel;
    destination?: string;
    displayLabel?: string;
  }) => Promise<AutomationsStateResponse>;
  toggleMessagingConnection: (
    connectionId: string,
    enabled: boolean,
  ) => Promise<AutomationsStateResponse>;
  deleteMessagingConnection: (
    connectionId: string,
  ) => Promise<AutomationsStateResponse>;
  testMessagingConnection: (
    connectionId: string,
  ) => Promise<
    AutomationsStateResponse & {
      delivery?: { ok: boolean; status: string; detail: string };
    }
  >;
  updateAutomationRule: (payload: {
    ruleId: string;
    enabled?: boolean;
    scheduleTime?: string;
    channels?: AutomationChannelTarget[];
  }) => Promise<AutomationsStateResponse>;
  runAutomationRule: (
    ruleId: string,
  ) => Promise<AutomationsStateResponse & { deliveredAny?: boolean }>;
}

const CareContext = createContext<CareContextValue | null>(null);

export const CareContextProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  // Session token & account profiles live strictly in React memory (never persisted to browser storage).
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentAccount, setCurrentAccount] = useState<UserAccount | null>(null);
  const [accountProfiles, setAccountProfiles] = useState<PatientProfile[]>([]);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [onboardingModalOpen, setOnboardingModalOpen] = useState<boolean>(false);

  const profiles = accountProfiles;

  const [activeProfileId, setActiveProfileId] = useState<string>(() =>
    localStore.get<string>(CACHE_KEYS.profileId, ''),
  );

  const activeProfile = useMemo(
    () =>
      accountProfiles.find((p) => p.id === activeProfileId) ??
      accountProfiles[0] ??
      EMPTY_GUEST_PROFILE,
    [accountProfiles, activeProfileId],
  );

  const [cadenceMap, setCadenceMap] = useState<Record<string, DayCadence>>(() =>
    localStore.get<Record<string, DayCadence>>(CACHE_KEYS.cadenceByProfile, {}),
  );

  const activeCadence: DayCadence =
    cadenceMap[activeProfile.id] ?? activeProfile.defaultCadence;

  const [logs, setLogs] = useState<DailyLogEntry[]>([]);
  const [medications, setMedications] = useState<MedicationItem[]>([]);
  const [clinicalNotes, setClinicalNotes] = useState<ClinicalNoteItem[]>([]);
  const [monthlyLabs, setMonthlyLabs] = useState<MonthlyLabPanelEntry[]>([]);
  const [billingInvoices, setBillingInvoices] = useState<BillingInvoice[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<SavedPaymentMethod[]>([]);
  const [paymentReceipts, setPaymentReceipts] = useState<PaymentReceipt[]>([]);

  const [autopayMap, setAutopayMap] = useState<Record<string, boolean>>(() =>
    localStore.get<Record<string, boolean>>(CACHE_KEYS.autopayByProfile, {}),
  );

  const autopayEnabled = Boolean(autopayMap[activeProfile.id]);

  const [quickContactsMap, setQuickContactsMap] = useState<
    Record<string, PatientQuickContacts>
  >({});

  const [favoriteRecipesMap, setFavoriteRecipesMap] = useState<
    Record<string, string[]>
  >({});

  const [dismissedLabAlertIds, setDismissedLabAlertIds] = useState<string[]>(
    () => localStore.get<string[]>(CACHE_KEYS.dismissedLabAlerts, []),
  );
  const [recentAlertPanelId, setRecentAlertPanelId] = useState<string | null>(
    null,
  );

  const [fcmStatus, setFcmStatus] = useState<FcmStatusResponse | null>(null);
  const [fcmBusy, setFcmBusy] = useState<boolean>(false);

  const [emailNotificationSettings, setEmailNotificationSettings] =
    useState<EmailNotificationSettingsResponse | null>(null);
  const [emailPrefsBusy, setEmailPrefsBusy] = useState<boolean>(false);
  const [authEmailNotice, setAuthEmailNotice] = useState<string | null>(null);

  const [automationsState, setAutomationsState] =
    useState<AutomationsStateResponse | null>(null);
  const [automationsBusy, setAutomationsBusy] = useState<boolean>(false);

  const [workspaceSyncedProfileId, setWorkspaceSyncedProfileId] = useState<
    string | null
  >(null);
  const lastWorkspaceSnapshotRef = useRef<Record<string, string>>({});

  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  const [pendingSyncCount, setPendingSyncCount] = useState<number>(
    () => localStore.getOutbox().length,
  );

  const [lastCachedAt, setLastCachedAt] = useState<string | null>(() =>
    localStore.get<string | null>(CACHE_KEYS.lastSyncedAt, null),
  );

  const [activeRoute, setActiveRoute] = useState<AppRoute>(() =>
    resolveInitialRouteFromPathname(window.location.pathname),
  );

  useEffect(() => {
    const onPopState = () => {
      setActiveRoute(resolveInitialRouteFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const stored = localStore.get<string>(CACHE_KEYS.theme, 'light');
    return stored === 'dark' ? 'dark' : 'light';
  });

  const [language, setLanguageState] = useState<AppLanguage>(() => {
    const stored = localStore.get<string>(CACHE_KEYS.language, 'en');
    return stored === 'fr' || stored === 'ar' || stored === 'en' ? stored : 'en';
  });

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    localStore.set(CACHE_KEYS.theme, next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      localStore.set(CACHE_KEYS.theme, next);
      return next;
    });
  }, []);

  const setLanguage = useCallback((next: AppLanguage) => {
    setLanguageState(next);
    localStore.set(CACHE_KEYS.language, next);
  }, []);

  const t = useMemo(() => TRANSLATIONS[language], [language]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme === 'dark' ? 'dark' : 'light';
  }, [theme]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.lang = language;
    root.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  const flushSyncQueue = useCallback(async () => {
    const result = await renalDataService.flushPendingOutbox();
    setPendingSyncCount(result.remainingCount);
    if (result.syncedAt) {
      setLastCachedAt(result.syncedAt);
    }
  }, []);

  const recordOfflineMutation = useCallback(
    (
      entity: OutboxEntity,
      action: OutboxAction,
      patientId: string,
      recordId: string,
      payload?: unknown,
    ) => {
      const nextOutbox = localStore.enqueueOutbox({
        entity,
        action,
        patientId,
        recordId,
        payload,
      });
      setPendingSyncCount(nextOutbox.length);

      if (typeof navigator === 'undefined' || navigator.onLine) {
        void flushSyncQueue();
      }
    },
    [flushSyncQueue],
  );

  // Pre-warm static non-PII food/recipe catalog & listen for online/offline changes
  useEffect(() => {
    renalDataService.getFoodCatalog();
    renalDataService.getRenalRecipes();

    const handleOnline = () => {
      setIsOffline(false);
      void flushSyncQueue();
    };

    const handleOffline = () => {
      setIsOffline(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (typeof navigator === 'undefined' || navigator.onLine) {
      void flushSyncQueue();
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [flushSyncQueue]);

  // Load strictly the signed-in user's workspace records when activeProfile changes
  useEffect(() => {
    if (!authToken || !activeProfile.accountId || activeProfile.id === EMPTY_GUEST_PROFILE.id) {
      setWorkspaceSyncedProfileId(null);
      return;
    }

    const targetProfileId = activeProfile.id;
    let cancelled = false;
    setWorkspaceSyncedProfileId(null);

    void renalDataService
      .fetchWorkspaceRecords(authToken, targetProfileId)
      .then((records) => {
        if (cancelled) return;
        const normalized: PatientWorkspaceRecords = {
          logs: records.logs,
          medications: records.medications,
          clinicalNotes: records.clinicalNotes,
          monthlyLabs: records.monthlyLabs,
          invoices: records.invoices,
          paymentMethods: records.paymentMethods,
          receipts: records.receipts,
          favoriteRecipeIds: records.favoriteRecipeIds,
        };
        lastWorkspaceSnapshotRef.current[targetProfileId] = JSON.stringify(normalized);
        setLogs(normalized.logs);
        setMedications(normalized.medications);
        setClinicalNotes(normalized.clinicalNotes);
        setMonthlyLabs(normalized.monthlyLabs);
        setBillingInvoices(normalized.invoices);
        setPaymentMethods(normalized.paymentMethods);
        setPaymentReceipts(normalized.receipts);
        setFavoriteRecipesMap({ [targetProfileId]: normalized.favoriteRecipeIds });
        localStore.writeCache(CACHE_KEYS.logs, normalized.logs);
        localStore.writeCache(CACHE_KEYS.medications, normalized.medications);
        localStore.writeCache(CACHE_KEYS.clinicalNotes, normalized.clinicalNotes);
        localStore.writeCache(CACHE_KEYS.monthlyLabs, normalized.monthlyLabs);
        localStore.writeCache(CACHE_KEYS.billingInvoices, normalized.invoices);
        localStore.writeCache(CACHE_KEYS.paymentMethods, normalized.paymentMethods);
        localStore.writeCache(CACHE_KEYS.paymentReceipts, normalized.receipts);
        localStore.writeCache(CACHE_KEYS.favoriteRecipes, {
          [targetProfileId]: normalized.favoriteRecipeIds,
        });
        setWorkspaceSyncedProfileId(targetProfileId);
      })
      .catch(() => {
        // Keep current in-memory state if transient fetch issue occurs
      });

    return () => {
      cancelled = true;
    };
  }, [authToken, activeProfile.id, activeProfile.accountId]);

  // Persist user-scoped workspace edits back to server SQLite (strictly isolated by account & profile)
  useEffect(() => {
    if (
      !authToken ||
      !activeProfile.accountId ||
      workspaceSyncedProfileId !== activeProfile.id ||
      isOffline
    ) {
      return;
    }

    const profileId = activeProfile.id;
    const payload: PatientWorkspaceRecords = {
      logs: logs.filter((entry) => entry.patientId === profileId),
      medications: medications.filter((item) => item.patientId === profileId),
      clinicalNotes: clinicalNotes.filter((item) => item.patientId === profileId),
      monthlyLabs: monthlyLabs.filter((item) => item.patientId === profileId),
      invoices: billingInvoices.filter((inv) => inv.patientId === profileId),
      paymentMethods: paymentMethods.filter((pm) => pm.patientId === profileId),
      receipts: paymentReceipts.filter((r) => r.patientId === profileId),
      favoriteRecipeIds: favoriteRecipesMap[profileId] ?? [],
    };

    const serialized = JSON.stringify(payload);
    if (lastWorkspaceSnapshotRef.current[profileId] === serialized) {
      return;
    }

    const timer = window.setTimeout(() => {
      lastWorkspaceSnapshotRef.current[profileId] = serialized;
      void renalDataService.saveWorkspaceRecords(authToken, profileId, payload).catch(() => {
        // Ignore transient network save failure
      });
    }, 250);

    return () => window.clearTimeout(timer);
  }, [
    authToken,
    activeProfile.id,
    activeProfile.accountId,
    workspaceSyncedProfileId,
    isOffline,
    logs,
    medications,
    clinicalNotes,
    monthlyLabs,
    billingInvoices,
    paymentMethods,
    paymentReceipts,
    favoriteRecipesMap,
  ]);

  const selectProfile = useCallback((profileId: string) => {
    setActiveProfileId(profileId);
    localStore.set(CACHE_KEYS.profileId, profileId);
  }, []);

  const mergeAccountQuickContacts = useCallback(
    (incomingMap: Record<string, PatientQuickContacts>) => {
      if (!incomingMap || Object.keys(incomingMap).length === 0) return;
      setQuickContactsMap((prev) => {
        const updated = { ...prev, ...incomingMap };
        const ts = localStore.writeCache(CACHE_KEYS.quickContacts, updated);
        setLastCachedAt(ts);
        return updated;
      });
    },
    [],
  );

  const openOnboardingModal = useCallback(() => {
    setOnboardingModalOpen(true);
  }, []);

  const closeOnboardingModal = useCallback(() => {
    setOnboardingModalOpen(false);
  }, []);

  const extractBilanFromFile = useCallback(
    async (file: { fileBase64: string; mimeType: string }): Promise<BilanExtractionResult> => {
      if (!authToken) {
        throw new Error('Please sign in before importing a bloodwork bilan file.');
      }
      return renalDataService.extractBilanLabs(authToken, file);
    },
    [authToken],
  );

  const scanNutritionLabel = useCallback(
    async (payload: {
      imageBase64: string;
      mimeType: string;
      modality: CareModality;
      cadenceLabel: string;
    }) => {
      if (!authToken) {
        throw new Error('Please sign in before scanning a nutrition label.');
      }
      return renalDataService.scanNutritionLabel(authToken, payload);
    },
    [authToken],
  );

  const sendCareChatMessage = useCallback(
    async (payload: {
      messages: Array<{ role: 'user' | 'assistant'; text: string }>;
      profileId: string;
      cadence: DayCadence;
    }) => {
      if (!authToken) {
        throw new Error('Please sign in to chat with the RenalCare Care Assistant.');
      }
      return renalDataService.sendCareChatMessage(authToken, payload);
    },
    [authToken],
  );

  const clearAllPatientMemory = useCallback(() => {
    localStore.clearPatientSessionCaches();
    lastWorkspaceSnapshotRef.current = {};
    setWorkspaceSyncedProfileId(null);
    setAccountProfiles([]);
    setActiveProfileId('');
    setCadenceMap({});
    setLogs([]);
    setMedications([]);
    setClinicalNotes([]);
    setMonthlyLabs([]);
    setBillingInvoices([]);
    setPaymentMethods([]);
    setPaymentReceipts([]);
    setAutopayMap({});
    setQuickContactsMap({});
    setFavoriteRecipesMap({});
    setDismissedLabAlertIds([]);
    setRecentAlertPanelId(null);
    setFcmStatus(null);
    setEmailNotificationSettings(null);
    setAuthEmailNotice(null);
    setAutomationsState(null);
    setOnboardingModalOpen(false);
  }, []);

  const registerAccount = async (payload: {
    fullName: string;
    email: string;
    password: string;
    createHdProfile: boolean;
    hdProfile?: HdCareProfileInput;
  }): Promise<{ createdProfile: PatientProfile | null }> => {
    setAuthBusy(true);
    try {
      const session = await renalDataService.registerAccount(payload);
      clearAllPatientMemory();
      setAuthToken(session.token);
      setCurrentAccount(session.account);
      setAccountProfiles(session.profiles);
      setQuickContactsMap(session.quickContactsByProfileId);
      localStore.writeCache(CACHE_KEYS.quickContacts, session.quickContactsByProfileId);
      if (session.welcomeEmailStatus) {
        setAuthEmailNotice(session.welcomeEmailStatus.detail);
      }

      const targetProfile = session.createdProfile ?? session.profiles[0] ?? null;
      if (targetProfile) {
        selectProfile(targetProfile.id);
        setOnboardingModalOpen(false);
      } else {
        setOnboardingModalOpen(true);
      }
      setActiveRoute('dashboard');
      return { createdProfile: targetProfile };
    } finally {
      setAuthBusy(false);
    }
  };

  const loginAccount = async (payload: {
    email: string;
    password: string;
  }): Promise<void> => {
    setAuthBusy(true);
    try {
      const session = await renalDataService.loginAccount(payload);
      clearAllPatientMemory();
      setAuthToken(session.token);
      setCurrentAccount(session.account);
      setAccountProfiles(session.profiles);
      setQuickContactsMap(session.quickContactsByProfileId);
      localStore.writeCache(CACHE_KEYS.quickContacts, session.quickContactsByProfileId);
      if (session.loginEmailStatus) {
        setAuthEmailNotice(session.loginEmailStatus.detail);
      }
      if (session.profiles.length > 0) {
        selectProfile(session.profiles[0].id);
        setOnboardingModalOpen(false);
      } else {
        setOnboardingModalOpen(true);
      }
      setActiveRoute('dashboard');
    } finally {
      setAuthBusy(false);
    }
  };

  const loginWithGoogle = async (options?: {
    createHdProfile?: boolean;
    hdProfile?: HdCareProfileInput;
  }): Promise<{ createdProfile: PatientProfile | null; isNewAccount: boolean }> => {
    setAuthBusy(true);
    try {
      const { accessToken } = await googleSignIn();
      const session = await renalDataService.authenticateWithGoogle(accessToken, options);
      clearAllPatientMemory();
      setAuthToken(session.token);
      setCurrentAccount(session.account);
      setAccountProfiles(session.profiles);
      setQuickContactsMap(session.quickContactsByProfileId);
      localStore.writeCache(CACHE_KEYS.quickContacts, session.quickContactsByProfileId);
      if (session.welcomeEmailStatus) {
        setAuthEmailNotice(session.welcomeEmailStatus.detail);
      } else if (session.loginEmailStatus) {
        setAuthEmailNotice(session.loginEmailStatus.detail);
      }

      const targetProfile = session.createdProfile ?? session.profiles[0] ?? null;
      if (targetProfile) {
        selectProfile(targetProfile.id);
        setOnboardingModalOpen(false);
      } else {
        setOnboardingModalOpen(true);
      }
      setActiveRoute('dashboard');
      return {
        createdProfile: targetProfile,
        isNewAccount: Boolean(session.isNewAccount),
      };
    } finally {
      setAuthBusy(false);
    }
  };

  const logoutAccount = async () => {
    try {
      if (authToken) {
        await renalDataService.logoutAccount(authToken);
      }
    } catch {
      // Always clear local patient data even when the server cannot be reached.
      // In that case, server-side revocation cannot be guaranteed until token expiry.
    } finally {
      void googleSignOut();
      setAuthToken(null);
      setCurrentAccount(null);
      clearAllPatientMemory();
      setActiveRoute('landing');
    }
  };

  useEffect(() => {
    const unsubscribe = initGoogleAuth(undefined, () => {
      setCurrentAccount((prev) => {
        if (prev?.authProvider === 'google') {
          setAuthToken(null);
          clearAllPatientMemory();
          return null;
        }
        return prev;
      });
    });
    return unsubscribe;
  }, [clearAllPatientMemory]);

  const requestPasswordReset = async (email: string) => {
    setAuthBusy(true);
    try {
      return await renalDataService.requestPasswordReset(email);
    } finally {
      setAuthBusy(false);
    }
  };

  const confirmPasswordReset = async (payload: {
    email: string;
    code: string;
    newPassword: string;
  }) => {
    setAuthBusy(true);
    try {
      return await renalDataService.confirmPasswordReset(payload);
    } finally {
      setAuthBusy(false);
    }
  };

  const resetPasswordWithGoogle = async (newPassword: string) => {
    setAuthBusy(true);
    try {
      const { accessToken } = await googleSignIn();
      return await renalDataService.resetPasswordWithGoogle(accessToken, newPassword);
    } finally {
      setAuthBusy(false);
    }
  };

  const createHdCareProfile = async (
    input: HdCareProfileInput,
  ): Promise<PatientProfile> => {
    if (!authToken) {
      throw new Error('Please sign in or create an account before adding a care profile.');
    }
    setAuthBusy(true);
    try {
      const result = await renalDataService.createAccountHdProfile(authToken, input);
      setAccountProfiles(result.profiles);
      mergeAccountQuickContacts(result.quickContactsByProfileId);
      selectProfile(result.profile.id);
      setOnboardingModalOpen(false);
      return result.profile;
    } finally {
      setAuthBusy(false);
    }
  };

  const updateCareProfile = async (
    profileId: string,
    input: Partial<HdCareProfileInput>,
  ): Promise<PatientProfile> => {
    if (!authToken) {
      throw new Error('Please sign in to edit your care profile.');
    }
    setAuthBusy(true);
    try {
      const result = await renalDataService.updateAccountCareProfile(
        authToken,
        profileId,
        input,
      );
      setAccountProfiles(result.profiles);
      setQuickContactsMap(result.quickContactsByProfileId);
      localStore.writeCache(CACHE_KEYS.quickContacts, result.quickContactsByProfileId);
      if (activeProfile.id === profileId) {
        const nextFcm = await renalDataService
          .fetchFcmStatus(authToken, profileId)
          .catch(() => null);
        if (nextFcm) setFcmStatus(nextFcm);
      }
      return result.profile;
    } finally {
      setAuthBusy(false);
    }
  };

  const updateAccountDetails = async (payload: {
    fullName?: string;
    email?: string;
    currentPassword?: string;
  }): Promise<UpdateAccountResponse> => {
    if (!authToken) {
      throw new Error('Please sign in to update your account details.');
    }
    setAuthBusy(true);
    try {
      const result = await renalDataService.updateAccountDetails(authToken, payload);
      setAuthToken(result.token);
      setCurrentAccount(result.account);
      if (result.emailNoticeStatus?.detail) {
        setAuthEmailNotice(result.emailNoticeStatus.detail);
      }
      const nextEmailState = await renalDataService
        .fetchEmailNotificationSettings(result.token)
        .catch(() => null);
      if (nextEmailState) {
        setEmailNotificationSettings(nextEmailState);
      }
      return result;
    } finally {
      setAuthBusy(false);
    }
  };

  const changeAccountPassword = async (payload: {
    currentPassword?: string;
    newPassword: string;
  }): Promise<ChangePasswordResponse> => {
    if (!authToken) {
      throw new Error('Please sign in to change your password.');
    }
    setAuthBusy(true);
    try {
      const result = await renalDataService.changeAccountPassword(authToken, payload);
      setCurrentAccount(result.account);
      if (result.emailNoticeStatus?.detail) {
        setAuthEmailNotice(result.emailNoticeStatus.detail);
      }
      const nextEmailState = await renalDataService
        .fetchEmailNotificationSettings(authToken)
        .catch(() => null);
      if (nextEmailState) {
        setEmailNotificationSettings(nextEmailState);
      }
      return result;
    } finally {
      setAuthBusy(false);
    }
  };

  const deleteCareProfile = async (profileId: string): Promise<void> => {
    if (!authToken) {
      throw new Error('Sign in required to delete a care profile.');
    }
    setAuthBusy(true);
    try {
      const result = await renalDataService.deleteAccountCareProfile(authToken, profileId);
      setAccountProfiles(result.profiles);
      setQuickContactsMap(result.quickContactsByProfileId);
      localStore.writeCache(CACHE_KEYS.quickContacts, result.quickContactsByProfileId);
      if (activeProfileId === profileId) {
        const nextProfile = result.profiles[0];
        if (nextProfile) {
          selectProfile(nextProfile.id);
        } else {
          selectProfile('');
        }
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const setActiveCadence = (cadence: DayCadence) => {
    setCadenceMap((prev) => {
      const updated = { ...prev, [activeProfile.id]: cadence };
      localStore.set(CACHE_KEYS.cadenceByProfile, updated);
      return updated;
    });
  };

  const addLogEntry = (entry: Omit<DailyLogEntry, 'id' | 'patientId'>) => {
    const newEntry: DailyLogEntry = {
      ...entry,
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      patientId: activeProfile.id,
    };

    const currentForProfile = logs.filter((item) => item.patientId === activeProfile.id);
    const nextForProfile = [newEntry, ...currentForProfile];

    setLogs((prev) => {
      const updated = [newEntry, ...prev];
      const ts = localStore.writeCache(CACHE_KEYS.logs, updated);
      setLastCachedAt(ts);
      return updated;
    });
    recordOfflineMutation('log', 'create', activeProfile.id, newEntry.id, entry);

    if (authToken && activeProfile.accountId) {
      const cadenceTargets =
        activeProfile.targetsByCadence[activeCadence] ??
        Object.values(activeProfile.targetsByCadence)[0];
      if (cadenceTargets) {
        const fluidTotal = nextForProfile.reduce((sum, l) => sum + l.fluidMl, 0);
        const kTotal = nextForProfile.reduce((sum, l) => sum + l.potassiumMg, 0);
        const fluidCap = cadenceTargets.fluid.dailyLimit;
        const kCap = cadenceTargets.potassium.dailyLimit;
        const hitFluid = fluidCap > 0 && fluidTotal >= fluidCap * 0.85;
        const hitPotassium = kCap > 0 && kTotal >= kCap * 0.85;
        if (hitFluid || hitPotassium) {
          const todayKey = new Date().toISOString().slice(0, 10);
          const summaryParts: string[] = [];
          if (hitFluid) summaryParts.push(`Fluid: ${fluidTotal} / ${fluidCap} mL`);
          if (hitPotassium) summaryParts.push(`Potassium: ${kTotal} / ${kCap} mg`);
          void renalDataService.triggerAutomationEvent(authToken, {
            profileId: activeProfile.id,
            ruleType: 'fluid_cap_warning',
            summary: `Approaching daily target — ${summaryParts.join(' · ')}. Pace remaining intake carefully.`,
            dedupeKey: `cap-${activeProfile.id}-${todayKey}-${hitFluid ? 'fluid' : 'k'}`,
          });
        }
      }
    }
  };

  const removeLogEntry = (entryId: string) => {
    setLogs((prev) => {
      const updated = prev.filter((item) => item.id !== entryId);
      const ts = localStore.writeCache(CACHE_KEYS.logs, updated);
      setLastCachedAt(ts);
      return updated;
    });
    recordOfflineMutation('log', 'delete', activeProfile.id, entryId);
  };

  const activeProfileLogs = useMemo(
    () => logs.filter((entry) => entry.patientId === activeProfile.id),
    [logs, activeProfile.id],
  );

  const activeProfileMedications = useMemo(
    () => medications.filter((item) => item.patientId === activeProfile.id),
    [medications, activeProfile.id],
  );

  const refreshEmailNotificationSettings = useCallback(async () => {
    if (!authToken || isOffline) {
      if (!authToken) setEmailNotificationSettings(null);
      return;
    }
    try {
      const next = await renalDataService.fetchEmailNotificationSettings(authToken);
      setEmailNotificationSettings(next);
    } catch {
      // Preserve prior email settings on transient fetch issue
    }
  }, [authToken, isOffline]);

  useEffect(() => {
    if (authToken && currentAccount && !isOffline) {
      void refreshEmailNotificationSettings();
    } else if (!authToken) {
      setEmailNotificationSettings(null);
    }
  }, [authToken, currentAccount, isOffline, refreshEmailNotificationSettings]);

  const updateLoginAlertPreference = useCallback(
    async (enabled: boolean): Promise<EmailNotificationSettingsResponse> => {
      if (!authToken) {
        throw new Error('Sign in required to update email notification settings.');
      }
      setEmailPrefsBusy(true);
      try {
        const next = await renalDataService.updateEmailNotificationSettings(
          authToken,
          enabled,
        );
        setEmailNotificationSettings(next);
        setCurrentAccount((prev) =>
          prev ? { ...prev, loginAlertsEnabled: next.loginAlertsEnabled } : prev,
        );
        return next;
      } finally {
        setEmailPrefsBusy(false);
      }
    },
    [authToken],
  );

  const refreshFcmStatus = useCallback(async () => {
    if (!authToken) {
      setFcmStatus(null);
      return;
    }
    try {
      const targetProfileId =
        activeProfile.accountId && activeProfile.id !== EMPTY_GUEST_PROFILE.id
          ? activeProfile.id
          : undefined;
      const next = await renalDataService.fetchFcmStatus(authToken, targetProfileId);
      setFcmStatus(next);
    } catch {
      // Leave previous FCM status intact
    }
  }, [authToken, activeProfile.id, activeProfile.accountId]);

  useEffect(() => {
    if (!authToken || isOffline || !activeProfile.accountId) {
      if (!authToken) setFcmStatus(null);
      return;
    }

    const nowDate = new Date();
    const localDateKey = `${nowDate.getFullYear()}-${String(
      nowDate.getMonth() + 1,
    ).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;

    let cancelled = false;
    void renalDataService
      .syncFcmMedications(authToken, {
        profileId: activeProfile.id,
        timezoneOffsetMin: nowDate.getTimezoneOffset(),
        localDateKey,
        medications: activeProfileMedications,
      })
      .then((nextState) => {
        if (!cancelled) {
          setFcmStatus(nextState);
        }
      })
      .catch(() => {
        if (!cancelled) {
          void refreshFcmStatus();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    authToken,
    isOffline,
    activeProfile.id,
    activeProfile.accountId,
    activeProfileMedications,
    refreshFcmStatus,
  ]);

  const refreshAutomationsState = useCallback(async () => {
    if (!authToken || !activeProfile.accountId || isOffline) {
      if (!authToken || !activeProfile.accountId) {
        setAutomationsState(null);
      }
      return;
    }
    setAutomationsBusy(true);
    try {
      const state = await renalDataService.fetchAutomationsState(
        authToken,
        activeProfile.id,
      );
      setAutomationsState(state);
    } catch {
      // Keep prior state cleanly on transient error
    } finally {
      setAutomationsBusy(false);
    }
  }, [authToken, activeProfile.id, activeProfile.accountId, isOffline]);

  useEffect(() => {
    if (authToken && activeProfile.accountId && !isOffline) {
      void refreshAutomationsState();
    } else if (!authToken) {
      setAutomationsState(null);
    }
  }, [authToken, activeProfile.id, activeProfile.accountId, isOffline, refreshAutomationsState]);

  const addMessagingConnection = useCallback(
    async (payload: {
      channel: MessagingChannel;
      destination?: string;
      displayLabel?: string;
    }): Promise<AutomationsStateResponse> => {
      if (!authToken || !activeProfile.accountId) {
        throw new Error('Create or select your care profile first to pair messaging alerts.');
      }
      setAutomationsBusy(true);
      try {
        const next = await renalDataService.saveMessagingConnection(authToken, {
          profileId: activeProfile.id,
          ...payload,
        });
        setAutomationsState(next);
        return next;
      } finally {
        setAutomationsBusy(false);
      }
    },
    [authToken, activeProfile.id, activeProfile.accountId],
  );

  const toggleMessagingConnection = useCallback(
    async (connectionId: string, enabled: boolean): Promise<AutomationsStateResponse> => {
      if (!authToken) {
        throw new Error('Authentication required.');
      }
      setAutomationsBusy(true);
      try {
        const next = await renalDataService.toggleMessagingConnection(
          authToken,
          connectionId,
          enabled,
        );
        setAutomationsState(next);
        return next;
      } finally {
        setAutomationsBusy(false);
      }
    },
    [authToken],
  );

  const deleteMessagingConnection = useCallback(
    async (connectionId: string): Promise<AutomationsStateResponse> => {
      if (!authToken) {
        throw new Error('Authentication required.');
      }
      setAutomationsBusy(true);
      try {
        const next = await renalDataService.deleteMessagingConnection(authToken, connectionId);
        setAutomationsState(next);
        return next;
      } finally {
        setAutomationsBusy(false);
      }
    },
    [authToken],
  );

  const testMessagingConnection = useCallback(
    async (connectionId: string) => {
      if (!authToken) {
        throw new Error('Authentication required.');
      }
      setAutomationsBusy(true);
      try {
        const next = await renalDataService.testMessagingConnection(authToken, connectionId);
        setAutomationsState(next);
        return next;
      } finally {
        setAutomationsBusy(false);
      }
    },
    [authToken],
  );

  const updateAutomationRule = useCallback(
    async (payload: {
      ruleId: string;
      enabled?: boolean;
      scheduleTime?: string;
      channels?: AutomationChannelTarget[];
    }): Promise<AutomationsStateResponse> => {
      if (!authToken || !activeProfile.accountId) {
        throw new Error('Please complete your care profile before editing automations.');
      }
      setAutomationsBusy(true);
      try {
        const next = await renalDataService.updateAutomationRule(authToken, {
          profileId: activeProfile.id,
          ...payload,
          timezoneOffsetMin: new Date().getTimezoneOffset(),
        });
        setAutomationsState(next);
        return next;
      } finally {
        setAutomationsBusy(false);
      }
    },
    [authToken, activeProfile.id, activeProfile.accountId],
  );

  const runAutomationRule = useCallback(
    async (ruleId: string) => {
      if (!authToken) {
        throw new Error('Authentication required.');
      }
      setAutomationsBusy(true);
      try {
        const next = await renalDataService.runAutomationRule(authToken, ruleId);
        setAutomationsState(next);
        return next;
      } finally {
        setAutomationsBusy(false);
      }
    },
    [authToken],
  );

  const registerFcmDevice = useCallback(
    async (payload: {
      token: string;
      platform: FcmPlatform;
      deviceLabel: string;
    }): Promise<FcmStatusResponse> => {
      if (!authToken) {
        throw new Error('Please sign in to pair a mobile push device.');
      }
      setFcmBusy(true);
      try {
        const next = await renalDataService.registerFcmDeviceToken(authToken, {
          ...payload,
          profileId: activeProfile.id,
        });
        setFcmStatus(next);
        return next;
      } finally {
        setFcmBusy(false);
      }
    },
    [authToken, activeProfile.id],
  );

  const removeFcmDevice = useCallback(
    async (deviceId: string): Promise<void> => {
      if (!authToken) {
        throw new Error('Authentication required.');
      }
      setFcmBusy(true);
      try {
        const targetProfileId =
          activeProfile.accountId && activeProfile.id !== EMPTY_GUEST_PROFILE.id
            ? activeProfile.id
            : undefined;
        const next = await renalDataService.deleteFcmDevice(
          authToken,
          deviceId,
          targetProfileId,
        );
        setFcmStatus(next);
      } finally {
        setFcmBusy(false);
      }
    },
    [authToken, activeProfile.id, activeProfile.accountId],
  );

  const enableBrowserFcmPush = useCallback(async (): Promise<FcmStatusResponse> => {
    if (!authToken) {
      throw new Error('Please sign in to register this browser for FCM push alerts.');
    }
    setFcmBusy(true);
    try {
      const token = await registerWebFcmToken();
      const uaLabel =
        typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)
          ? 'Mobile Browser (FCM)'
          : 'Desktop Browser (FCM)';
      const next = await renalDataService.registerFcmDeviceToken(authToken, {
        token,
        platform: 'web',
        deviceLabel: uaLabel,
        profileId: activeProfile.id,
      });
      setFcmStatus(next);
      return next;
    } finally {
      setFcmBusy(false);
    }
  }, [authToken, activeProfile.id]);

  const triggerMobileMedicationPush = useCallback(
    async (payload: {
      medId: string;
      medName: string;
      dose: string;
      frequency?: string;
      timeLabel: string;
      clinicalNote: string;
      targetScope?: 'mobile' | 'all';
    }): Promise<FcmTriggerResponse> => {
      if (!authToken) {
        throw new Error('Please sign in to send FCM medication push notifications.');
      }
      setFcmBusy(true);
      try {
        const result = await renalDataService.triggerFcmMedicationPush(authToken, {
          profileId: activeProfile.id,
          ...payload,
        });
        setFcmStatus({
          fcmConfigured: result.fcmConfigured,
          projectIdConfigured: result.projectIdConfigured,
          devices: result.devices,
          recentDispatches: result.recentDispatches,
          dialysisSchedule: result.dialysisSchedule ?? null,
        });
        return result;
      } finally {
        setFcmBusy(false);
      }
    },
    [authToken, activeProfile.id],
  );

  const saveFcmDialysisSchedule = useCallback(
    async (payload: {
      enabled?: boolean;
      weekdays?: number[];
      sessionTime?: string;
      leadMinutes?: number;
    }): Promise<FcmStatusResponse> => {
      if (!authToken || !activeProfile.accountId) {
        throw new Error('Complete or select a care profile to configure hemodialysis push reminders.');
      }
      setFcmBusy(true);
      try {
        const next = await renalDataService.saveFcmDialysisSchedule(authToken, {
          profileId: activeProfile.id,
          ...payload,
          timezoneOffsetMin: new Date().getTimezoneOffset(),
        });
        setFcmStatus(next);
        return next;
      } finally {
        setFcmBusy(false);
      }
    },
    [authToken, activeProfile.id, activeProfile.accountId],
  );

  const triggerMobileDialysisPush = useCallback(
    async (targetScope: 'mobile' | 'all' = 'all'): Promise<FcmTriggerResponse> => {
      if (!authToken || !activeProfile.accountId) {
        throw new Error('Complete or select a care profile before sending a hemodialysis push reminder.');
      }
      setFcmBusy(true);
      try {
        const result = await renalDataService.triggerFcmDialysisPush(authToken, {
          profileId: activeProfile.id,
          targetScope,
        });
        setFcmStatus({
          fcmConfigured: result.fcmConfigured,
          projectIdConfigured: result.projectIdConfigured,
          devices: result.devices,
          recentDispatches: result.recentDispatches,
          dialysisSchedule: result.dialysisSchedule ?? null,
        });
        return result;
      } finally {
        setFcmBusy(false);
      }
    },
    [authToken, activeProfile.id, activeProfile.accountId],
  );

  const addMedication = (
    med: Omit<MedicationItem, 'id' | 'patientId' | 'takenTimesToday'>,
  ) => {
    const newMed: MedicationItem = {
      ...med,
      id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      patientId: activeProfile.id,
      takenTimesToday: [],
      pillsRemaining: med.pillsRemaining ?? 30,
      refillThreshold: med.refillThreshold ?? 7,
      pillsPerDose: med.pillsPerDose ?? 1,
      refillRequested: false,
    };
    setMedications((prev) => {
      const updated = [newMed, ...prev];
      const ts = localStore.writeCache(CACHE_KEYS.medications, updated);
      setLastCachedAt(ts);
      return updated;
    });
    recordOfflineMutation('medication', 'create', activeProfile.id, newMed.id, med);
  };

  const toggleMedicationDose = (medId: string, timeLabel: string) => {
    setMedications((prev) => {
      const updated = prev.map((item) => {
        if (item.id !== medId) return item;
        const exists = item.takenTimesToday.includes(timeLabel);
        const perDose = Math.max(1, item.pillsPerDose ?? 1);
        const currentSupply = item.pillsRemaining ?? 30;
        const nextSupply = exists
          ? currentSupply + perDose
          : Math.max(0, currentSupply - perDose);

        return {
          ...item,
          takenTimesToday: exists
            ? item.takenTimesToday.filter((t) => t !== timeLabel)
            : [...item.takenTimesToday, timeLabel],
          pillsRemaining: nextSupply,
        };
      });
      const ts = localStore.writeCache(CACHE_KEYS.medications, updated);
      setLastCachedAt(ts);
      return updated;
    });
    recordOfflineMutation('medication', 'toggle', activeProfile.id, medId, {
      timeLabel,
    });
  };

  const toggleMedicationReminder = (medId: string) => {
    let nextEnabled = true;
    setMedications((prev) => {
      const updated = prev.map((item) => {
        if (item.id !== medId) return item;
        nextEnabled = !item.reminderEnabled;
        return { ...item, reminderEnabled: nextEnabled };
      });
      const ts = localStore.writeCache(CACHE_KEYS.medications, updated);
      setLastCachedAt(ts);
      return updated;
    });
    recordOfflineMutation('medication', 'toggle', activeProfile.id, medId, {
      reminderEnabled: nextEnabled,
    });
  };

  const updateMedicationSupply = (
    medId: string,
    updates: {
      pillsRemaining?: number;
      refillThreshold?: number;
      pharmacyName?: string;
    },
  ) => {
    setMedications((prev) => {
      const updated = prev.map((item) => {
        if (item.id !== medId) return item;
        const nextRemaining =
          updates.pillsRemaining !== undefined
            ? Math.max(0, Math.round(updates.pillsRemaining))
            : item.pillsRemaining;
        const nextThreshold =
          updates.refillThreshold !== undefined
            ? Math.max(1, Math.round(updates.refillThreshold))
            : item.refillThreshold;
        const nextPharmacy =
          updates.pharmacyName !== undefined
            ? updates.pharmacyName.trim() || undefined
            : item.pharmacyName;
        return {
          ...item,
          pillsRemaining: nextRemaining,
          refillThreshold: nextThreshold,
          pharmacyName: nextPharmacy,
        };
      });
      const ts = localStore.writeCache(CACHE_KEYS.medications, updated);
      setLastCachedAt(ts);
      return updated;
    });
    recordOfflineMutation('medication', 'update', activeProfile.id, medId, updates);
  };

  const requestMedicationRefill = (medId: string) => {
    const timeLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const requestedLabel = `Today · ${timeLabel}`;
    setMedications((prev) => {
      const updated = prev.map((item) =>
        item.id === medId
          ? {
              ...item,
              refillRequested: true,
              refillRequestedAt: requestedLabel,
            }
          : item,
      );
      const ts = localStore.writeCache(CACHE_KEYS.medications, updated);
      setLastCachedAt(ts);
      return updated;
    });
    recordOfflineMutation('medication', 'update', activeProfile.id, medId, {
      refillRequested: true,
      refillRequestedAt: requestedLabel,
    });
  };

  const completeMedicationRefill = (medId: string, addedQuantity: number = 30) => {
    const safeAdded = Math.max(1, Math.round(addedQuantity));
    setMedications((prev) => {
      const updated = prev.map((item) => {
        if (item.id !== medId) return item;
        return {
          ...item,
          pillsRemaining: (item.pillsRemaining ?? 0) + safeAdded,
          refillRequested: false,
          refillRequestedAt: undefined,
        };
      });
      const ts = localStore.writeCache(CACHE_KEYS.medications, updated);
      setLastCachedAt(ts);
      return updated;
    });
    recordOfflineMutation('medication', 'update', activeProfile.id, medId, {
      addedQuantity: safeAdded,
      refillRequested: false,
    });
  };

  const removeMedication = (medId: string) => {
    setMedications((prev) => {
      const updated = prev.filter((item) => item.id !== medId);
      const ts = localStore.writeCache(CACHE_KEYS.medications, updated);
      setLastCachedAt(ts);
      return updated;
    });
    recordOfflineMutation('medication', 'delete', activeProfile.id, medId);
  };

  const activeProfileClinicalNotes = useMemo(
    () => clinicalNotes.filter((item) => item.patientId === activeProfile.id),
    [clinicalNotes, activeProfile.id],
  );

  const addClinicalNote = (
    note: Omit<ClinicalNoteItem, 'id' | 'patientId' | 'createdAtLabel' | 'addressed'>,
  ) => {
    const timeLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const newNote: ClinicalNoteItem = {
      ...note,
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      patientId: activeProfile.id,
      createdAtLabel: `Today · ${timeLabel}`,
      addressed: false,
    };
    setClinicalNotes((prev) => {
      const updated = [newNote, ...prev];
      const ts = localStore.writeCache(CACHE_KEYS.clinicalNotes, updated);
      setLastCachedAt(ts);
      return updated;
    });
    recordOfflineMutation('clinical_note', 'create', activeProfile.id, newNote.id, note);
  };

  const toggleClinicalNoteAddressed = (noteId: string) => {
    let nextAddressed = false;
    setClinicalNotes((prev) => {
      const updated = prev.map((item) => {
        if (item.id !== noteId) return item;
        nextAddressed = !item.addressed;
        return { ...item, addressed: nextAddressed };
      });
      const ts = localStore.writeCache(CACHE_KEYS.clinicalNotes, updated);
      setLastCachedAt(ts);
      return updated;
    });
    recordOfflineMutation('clinical_note', 'toggle', activeProfile.id, noteId, {
      addressed: nextAddressed,
    });
  };

  const updateClinicalNote = (noteId: string, content: string) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    setClinicalNotes((prev) => {
      const updated = prev.map((item) =>
        item.id === noteId ? { ...item, content: trimmed } : item,
      );
      const ts = localStore.writeCache(CACHE_KEYS.clinicalNotes, updated);
      setLastCachedAt(ts);
      return updated;
    });
    recordOfflineMutation('clinical_note', 'update', activeProfile.id, noteId, {
      content: trimmed,
    });
  };

  const removeClinicalNote = (noteId: string) => {
    setClinicalNotes((prev) => {
      const updated = prev.filter((item) => item.id !== noteId);
      const ts = localStore.writeCache(CACHE_KEYS.clinicalNotes, updated);
      setLastCachedAt(ts);
      return updated;
    });
    recordOfflineMutation('clinical_note', 'delete', activeProfile.id, noteId);
  };

  const activeProfileMonthlyLabs = useMemo(
    () =>
      monthlyLabs
        .filter((item) => item.patientId === activeProfile.id)
        .sort((a, b) => a.recordedDate.localeCompare(b.recordedDate)),
    [monthlyLabs, activeProfile.id],
  );

  const addMonthlyLabEntry = (
    entry: Omit<MonthlyLabPanelEntry, 'id' | 'patientId'>,
  ): MonthlyLabPanelEntry => {
    const newEntry: MonthlyLabPanelEntry = {
      ...entry,
      id: `mlab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      patientId: activeProfile.id,
    };
    setMonthlyLabs((prev) => {
      const updated = [...prev, newEntry];
      const ts = localStore.writeCache(CACHE_KEYS.monthlyLabs, updated);
      setLastCachedAt(ts);
      return updated;
    });
    const evalResult = evaluateLabPanelThresholds(newEntry, activeProfile.modality);
    if (evalResult.hasBreach) {
      setRecentAlertPanelId(newEntry.id);
      if (authToken && activeProfile.accountId) {
        const breachText = evalResult.breaches
          .map((b) => `${b.shortLabel}: ${b.value.toFixed(b.decimals)} ${b.unit} (${b.deltaLabel})`)
          .join(' · ');
        void renalDataService.triggerAutomationEvent(authToken, {
          profileId: activeProfile.id,
          ruleType: 'lab_threshold_alert',
          summary: `Lab threshold breach (${newEntry.recordedDate}): ${breachText}`,
          dedupeKey: `lab-${newEntry.id}`,
        });
      }
    }
    recordOfflineMutation('monthly_lab', 'create', activeProfile.id, newEntry.id, entry);
    return newEntry;
  };

  const removeMonthlyLabEntry = (entryId: string) => {
    setMonthlyLabs((prev) => {
      const updated = prev.filter((item) => item.id !== entryId);
      const ts = localStore.writeCache(CACHE_KEYS.monthlyLabs, updated);
      setLastCachedAt(ts);
      return updated;
    });
    if (recentAlertPanelId === entryId) {
      setRecentAlertPanelId(null);
    }
    recordOfflineMutation('monthly_lab', 'delete', activeProfile.id, entryId);
  };

  const activeLabThresholdAlert = useMemo<LabPanelThresholdEvaluation | null>(() => {
    if (activeProfileMonthlyLabs.length === 0) return null;
    const latest = activeProfileMonthlyLabs[activeProfileMonthlyLabs.length - 1];
    if (dismissedLabAlertIds.includes(latest.id)) return null;
    const evalResult = evaluateLabPanelThresholds(latest, activeProfile.modality);
    return evalResult.hasBreach ? evalResult : null;
  }, [activeProfileMonthlyLabs, activeProfile.modality, dismissedLabAlertIds]);

  const isNewLabAlert = Boolean(
    activeLabThresholdAlert?.panelId &&
      recentAlertPanelId === activeLabThresholdAlert.panelId,
  );

  const dismissLabThresholdAlert = (panelId: string) => {
    setDismissedLabAlertIds((prev) => {
      if (prev.includes(panelId)) return prev;
      const next = [...prev, panelId];
      localStore.set(CACHE_KEYS.dismissedLabAlerts, next);
      return next;
    });
    if (recentAlertPanelId === panelId) {
      setRecentAlertPanelId(null);
    }
  };

  const activeProfileInvoices = useMemo(
    () => billingInvoices.filter((inv) => inv.patientId === activeProfile.id),
    [billingInvoices, activeProfile.id],
  );

  const activeProfilePaymentMethods = useMemo(
    () => paymentMethods.filter((pm) => pm.patientId === activeProfile.id),
    [paymentMethods, activeProfile.id],
  );

  const activeProfileReceipts = useMemo(
    () => paymentReceipts.filter((r) => r.patientId === activeProfile.id),
    [paymentReceipts, activeProfile.id],
  );

  const toggleAutopay = () => {
    setAutopayMap((prev) => {
      const next = { ...prev, [activeProfile.id]: !prev[activeProfile.id] };
      localStore.set(CACHE_KEYS.autopayByProfile, next);
      return next;
    });
  };

  const addPaymentMethod = (method: {
    type: PaymentMethodKind;
    label: string;
    last4: string;
    expiry?: string;
    makeDefault?: boolean;
  }): SavedPaymentMethod => {
    const newMethod: SavedPaymentMethod = {
      id: `pm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      patientId: activeProfile.id,
      type: method.type,
      label: method.label,
      last4: method.last4,
      expiry: method.expiry,
      isDefault: Boolean(method.makeDefault) || activeProfilePaymentMethods.length === 0,
    };

    setPaymentMethods((prev) => {
      const updated = [
        newMethod,
        ...prev.map((pm) =>
          pm.patientId === activeProfile.id && newMethod.isDefault
            ? { ...pm, isDefault: false }
            : pm,
        ),
      ];
      const ts = localStore.writeCache(CACHE_KEYS.paymentMethods, updated);
      setLastCachedAt(ts);
      return updated;
    });

    return newMethod;
  };

  const setDefaultPaymentMethod = (methodId: string) => {
    setPaymentMethods((prev) => {
      const updated = prev.map((pm) =>
        pm.patientId === activeProfile.id
          ? { ...pm, isDefault: pm.id === methodId }
          : pm,
      );
      const ts = localStore.writeCache(CACHE_KEYS.paymentMethods, updated);
      setLastCachedAt(ts);
      return updated;
    });
  };

  const removePaymentMethod = (methodId: string) => {
    setPaymentMethods((prev) => {
      const filtered = prev.filter((pm) => pm.id !== methodId);
      const remainingForProfile = filtered.filter(
        (pm) => pm.patientId === activeProfile.id,
      );
      const needsDefault =
        remainingForProfile.length > 0 &&
        !remainingForProfile.some((pm) => pm.isDefault);
      const updated = needsDefault
        ? filtered.map((pm) =>
            pm.id === remainingForProfile[0].id ? { ...pm, isDefault: true } : pm,
          )
        : filtered;
      const ts = localStore.writeCache(CACHE_KEYS.paymentMethods, updated);
      setLastCachedAt(ts);
      return updated;
    });
  };

  const payInvoice = async (
    invoiceId: string,
    amount: number,
    methodLabel: string,
  ): Promise<PaymentReceipt> => {
    const target = billingInvoices.find(
      (inv) => inv.id === invoiceId && inv.patientId === activeProfile.id,
    );
    if (!target) {
      throw new Error('Selected invoice could not be found.');
    }
    const remainingBalance = Math.max(
      0,
      Math.round((target.patientResponsibility - target.amountPaid) * 100) / 100,
    );

    if (!authToken) {
      throw new Error('Please sign in before submitting a clinic payment.');
    }

    const receipt = await renalDataService.submitBillingPayment(authToken, {
      patientId: activeProfile.id,
      invoiceId: target.id,
      invoiceNumber: target.invoiceNumber,
      amount,
      remainingBalance,
      methodLabel,
    });

    setBillingInvoices((prev) => {
      const updated = prev.map((inv) => {
        if (inv.id !== target.id) return inv;
        const nextPaid = Math.min(
          inv.patientResponsibility,
          Math.round((inv.amountPaid + receipt.amount) * 100) / 100,
        );
        const nextStatus: BillingInvoice['status'] =
          nextPaid >= inv.patientResponsibility - 0.009 ? 'paid' : 'partial';
        return {
          ...inv,
          amountPaid: nextPaid,
          status: nextStatus,
        };
      });
      const ts = localStore.writeCache(CACHE_KEYS.billingInvoices, updated);
      setLastCachedAt(ts);
      return updated;
    });

    setPaymentReceipts((prev) => {
      const updated = [receipt, ...prev];
      const ts = localStore.writeCache(CACHE_KEYS.paymentReceipts, updated);
      setLastCachedAt(ts);
      return updated;
    });

    return receipt;
  };

  const activeProfileQuickContacts: PatientQuickContacts = useMemo(() => {
    return (
      quickContactsMap[activeProfile.id] ?? {
        nephrologistName: activeProfile.careTeamContact || 'Your Nephrologist',
        nephrologistClinic: 'Nephrology Care Clinic',
        nephrologistPhone: '',
        nephrologistHours: 'Mon–Fri 08:00 AM – 05:00 PM',
        emergencyContactName: 'Emergency Contact',
        emergencyRelationship: 'Family',
        emergencyPhone: '',
      }
    );
  }, [quickContactsMap, activeProfile]);

  const updateQuickContacts = (contacts: PatientQuickContacts) => {
    setQuickContactsMap((prev) => {
      const updated = {
        ...prev,
        [activeProfile.id]: contacts,
      };
      const ts = localStore.writeCache(CACHE_KEYS.quickContacts, updated);
      setLastCachedAt(ts);
      return updated;
    });
  };

  const activeProfileFavoriteRecipeIds = useMemo(
    () => favoriteRecipesMap[activeProfile.id] ?? [],
    [favoriteRecipesMap, activeProfile.id],
  );

  const toggleFavoriteRecipe = (recipeId: string) => {
    setFavoriteRecipesMap((prev) => {
      const current = prev[activeProfile.id] ?? [];
      const exists = current.includes(recipeId);
      const nextForProfile = exists
        ? current.filter((id) => id !== recipeId)
        : [recipeId, ...current];
      const updated = {
        ...prev,
        [activeProfile.id]: nextForProfile,
      };
      const ts = localStore.writeCache(CACHE_KEYS.favoriteRecipes, updated);
      setLastCachedAt(ts);
      return updated;
    });
  };

  const navigateTo = (route: AppRoute) => {
    setActiveRoute(route);
    const publicPath = PUBLIC_ROUTE_PATHS[route];
    if (publicPath && window.location.pathname !== publicPath) {
      window.history.pushState({ route }, '', publicPath);
    } else if (!publicPath && window.location.pathname !== '/') {
      window.history.replaceState({ route }, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <CareContext.Provider
      value={{
        profiles,
        activeProfile,
        activeCadence,
        setActiveCadence,
        selectProfile,
        logs,
        activeProfileLogs,
        addLogEntry,
        removeLogEntry,
        activeProfileMedications,
        addMedication,
        toggleMedicationDose,
        toggleMedicationReminder,
        updateMedicationSupply,
        requestMedicationRefill,
        completeMedicationRefill,
        removeMedication,
        activeProfileClinicalNotes,
        addClinicalNote,
        toggleClinicalNoteAddressed,
        updateClinicalNote,
        removeClinicalNote,
        activeRoute,
        navigateTo,
        activeProfileMonthlyLabs,
        addMonthlyLabEntry,
        removeMonthlyLabEntry,
        activeLabThresholdAlert,
        isNewLabAlert,
        dismissLabThresholdAlert,
        isOffline,
        pendingSyncCount,
        lastCachedAt,
        activeProfileInvoices,
        activeProfilePaymentMethods,
        activeProfileReceipts,
        autopayEnabled,
        toggleAutopay,
        addPaymentMethod,
        setDefaultPaymentMethod,
        removePaymentMethod,
        payInvoice,
        activeProfileQuickContacts,
        quickContactsByProfileId: quickContactsMap,
        updateQuickContacts,
        activeProfileFavoriteRecipeIds,
        toggleFavoriteRecipe,
        currentAccount,
        isAuthenticated: Boolean(authToken && currentAccount),
        authBusy,
        onboardingModalOpen,
        openOnboardingModal,
        closeOnboardingModal,
        extractBilanFromFile,
        scanNutritionLabel,
        sendCareChatMessage,
        registerAccount,
        loginAccount,
        loginWithGoogle,
        logoutAccount,
        requestPasswordReset,
        confirmPasswordReset,
        resetPasswordWithGoogle,
        createHdCareProfile,
        updateCareProfile,
        updateAccountDetails,
        changeAccountPassword,
        deleteCareProfile,
        theme,
        setTheme,
        toggleTheme,
        language,
        setLanguage,
        t,
        fcmStatus,
        fcmBusy,
        refreshFcmStatus,
        registerFcmDevice,
        removeFcmDevice,
        enableBrowserFcmPush,
        triggerMobileMedicationPush,
        saveFcmDialysisSchedule,
        triggerMobileDialysisPush,
        emailNotificationSettings,
        emailPrefsBusy,
        authEmailNotice,
        refreshEmailNotificationSettings,
        updateLoginAlertPreference,
        automationsState,
        automationsBusy,
        refreshAutomationsState,
        addMessagingConnection,
        toggleMessagingConnection,
        deleteMessagingConnection,
        testMessagingConnection,
        updateAutomationRule,
        runAutomationRule,
      }}
    >
      {children}
    </CareContext.Provider>
  );
};

export function useCareContext(): CareContextValue {
  const ctx = useContext(CareContext);
  if (!ctx) {
    throw new Error('useCareContext must be used inside CareContextProvider');
  }
  return ctx;
}
