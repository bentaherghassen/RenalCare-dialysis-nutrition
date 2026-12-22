export type CareModality = 'CKD' | 'HD' | 'PD';

export type DayCadence =
  | 'dialysis_day'
  | 'non_dialysis_day'
  | 'daily_pd'
  | 'standard_ckd';

export type NutrientKey =
  | 'potassium'
  | 'phosphorus'
  | 'sodium'
  | 'protein'
  | 'fluid';

export type SemanticStatus = 'safe' | 'caution' | 'alert' | 'info';

export interface NutrientTarget {
  key: NutrientKey;
  label: string;
  unit: string;
  dailyLimit: number;
  mode: 'cap' | 'target';
  guidanceNote: string;
}

export interface LabSnapshotItem {
  id: string;
  label: string;
  value: string;
  unit: string;
  referenceRange: string;
  recordedDate: string;
  status: SemanticStatus;
}

export interface PatientProfile {
  id: string;
  accountId?: string;
  displayName: string;
  initials: string;
  modality: CareModality;
  modalityLabel: string;
  regimenSummary: string;
  defaultCadence: DayCadence;
  dryWeightKg: number | null;
  careTeamContact: string;
  clinicianNote: string;
  targetsByCadence: Partial<
    Record<DayCadence, Record<NutrientKey, NutrientTarget>>
  >;
  labSnapshots: LabSnapshotItem[];
}

export interface PatientQuickContacts {
  nephrologistName: string;
  nephrologistClinic: string;
  nephrologistPhone: string;
  nephrologistHours?: string;
  emergencyContactName: string;
  emergencyRelationship: string;
  emergencyPhone: string;
}

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  authProvider?: string;
  hasPassword?: boolean;
  loginAlertsEnabled?: boolean;
  createdAt: string;
}

export type LogEntryType = 'meal' | 'fluid' | 'weight';

export interface DailyLogEntry {
  id: string;
  patientId: string;
  type: LogEntryType;
  title: string;
  portionOrAmount: string;
  timestampLabel: string;
  potassiumMg: number;
  phosphorusMg: number;
  sodiumMg: number;
  proteinG: number;
  fluidMl: number;
  weightKg?: number;
  note?: string;
}

export interface WorkspaceRecordsPayload {
  logs: DailyLogEntry[];
  medications: Array<Record<string, unknown>>;
  clinicalNotes: Array<Record<string, unknown>>;
  monthlyLabs: Array<Record<string, unknown>>;
  invoices: Array<Record<string, unknown>>;
  paymentMethods: Array<Record<string, unknown>>;
  receipts: Array<Record<string, unknown>>;
  favoriteRecipeIds: string[];
}

export interface BilanExtractionResult {
  isReadableBilan: boolean;
  recordedDate: string;
  creatinineMgDl: number | null;
  bunMgDl: number | null;
  potassiumMeqL: number | null;
  phosphorusMgDl: number | null;
  calciumMgDl: number | null;
  sodiumMeqL: number | null;
  hemoglobinGDl: number | null;
  albuminGDl: number | null;
  bicarbonateMeqL: number | null;
  pthPgMl: number | null;
  hba1cPct: number | null;
  egfr: string;
  patientNote: string;
  detectedMarkersCount: number;
  confidenceNote: string;
}

export interface HdCareProfileInput {
  displayName?: string;
  modality?: CareModality;
  age?: number;
  weightKg?: number;
  bloodType?: string;
  diabeticStatus?: string;
  schedule: string;
  accessType: string;
  dryWeightKg: number;
  defaultCadence: DayCadence;
  potassiumMg: number;
  phosphorusMg: number;
  sodiumMg: number;
  proteinG: number;
  fluidMl: number;
  nephrologistName?: string;
  nephrologistClinic?: string;
  nephrologistPhone?: string;
  emergencyContactName?: string;
  emergencyPhone?: string;
  clinicianNote?: string;
  bilanLabs?: {
    recordedDate?: string;
    creatinineMgDl?: number | null;
    bunMgDl?: number | null;
    potassiumMeqL?: number | null;
    phosphorusMgDl?: number | null;
    calciumMgDl?: number | null;
    sodiumMeqL?: number | null;
    hemoglobinGDl?: number | null;
    albuminGDl?: number | null;
    egfr?: string;
  };
}

export interface AuthSessionResponse {
  token: string;
  account: UserAccount;
  profiles: PatientProfile[];
  quickContactsByProfileId: Record<string, PatientQuickContacts>;
  createdProfile?: PatientProfile | null;
  welcomeEmailStatus?: { sent: boolean; status: string; detail: string };
  loginEmailStatus?: { sent: boolean; status: string; detail: string };
}

export interface ScannedNutritionLabelResult {
  isValidNutritionLabel: boolean;
  productName: string;
  servingSize: string;
  potassiumMg: number;
  potassiumListed: boolean;
  phosphorusMg: number;
  phosphorusListed: boolean;
  sodiumMg: number;
  proteinG: number;
  fluidMl: number;
  hasPhosphateAdditives: boolean;
  detectedAdditives: string[];
  confidenceNote: string;
}

export interface CareChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestampLabel: string;
}

export type FcmPlatform = 'android' | 'ios' | 'web';

export interface FcmRegisteredDevice {
  id: string;
  profileId: string;
  platform: FcmPlatform;
  deviceLabel: string;
  tokenPreview: string;
  enabled: boolean;
  lastSeenAt: string;
  createdAt: string;
}

export interface FcmMedicationSchedule {
  id: string;
  profileId: string;
  medId: string;
  medName: string;
  dose: string;
  frequency: string;
  scheduledTimes: string[];
  takenTimesToday: string[];
  takenDate: string;
  timezoneOffsetMin: number;
  reminderEnabled: boolean;
  clinicalNote: string;
  isBinder?: boolean;
  updatedAt: string;
}

export type FcmDispatchCategory = 'medication' | 'binder' | 'hemodialysis';

export interface FcmDialysisSchedule {
  id: string;
  profileId: string;
  enabled: boolean;
  modality: CareModality;
  scheduleLabel: string;
  weekdays: number[];
  sessionTime: string;
  leadMinutes: number;
  timezoneOffsetMin: number;
  dryWeightKg: number | null;
  accessType: string;
  updatedAt: string;
}

export interface FcmDispatchLogItem {
  id: string;
  profileId: string;
  medId: string;
  medName: string;
  timeLabel: string;
  category?: FcmDispatchCategory;
  status: 'sent' | 'partial' | 'skipped' | 'failed';
  sentCount: number;
  targetCount: number;
  detail: string;
  createdAt: string;
}

export interface FcmStatusResponse {
  fcmConfigured: boolean;
  projectIdConfigured: boolean;
  devices: FcmRegisteredDevice[];
  recentDispatches: FcmDispatchLogItem[];
  medications: FcmMedicationSchedule[];
  dialysisSchedule?: FcmDialysisSchedule | null;
}

export interface FcmTriggerResponse extends FcmStatusResponse {
  ok: boolean;
  sentCount: number;
  targetCount: number;
  logEntry: FcmDispatchLogItem;
}

export interface ServerConnectionState {
  url: string;
  source: 'custom' | 'env' | 'auto';
  status: 'checking' | 'connected' | 'error';
  database?: string;
  error?: string;
  checkedAt?: string;
}
