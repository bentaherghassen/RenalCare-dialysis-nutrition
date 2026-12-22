export type CareModality = 'CKD' | 'HD' | 'PD';

export type DayCadence = 'dialysis_day' | 'non_dialysis_day' | 'daily_pd' | 'standard_ckd';

export type NutrientKey = 'potassium' | 'phosphorus' | 'sodium' | 'protein' | 'fluid';

export type SemanticStatus = 'safe' | 'caution' | 'alert' | 'info';

export interface NutrientTarget {
  key: NutrientKey;
  label: string;
  unit: string;
  dailyLimit: number;
  /** 'cap' means stay at or below limit; 'target' means aim to reach target (e.g. dialysis protein) */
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

export interface RenalFunctionMetrics {
  stageOrStatus: string;
  eGFR: string;
  eGFRUnit: string;
  residualUrineOutput: string;
  adequacyLabel: string;
  adequacyValue: string;
  dialysisStatusLabel: string;
  nextSessionOrReview: string;
  bloodPressure: string;
  status: SemanticStatus;
  statusText: string;
}

export interface WeeklyHealthTrendPoint {
  dayLabel: string;
  dateLabel: string;
  weightKg: number;
  dryWeightKg: number;
  systolicBp: number;
  diastolicBp: number;
  sessionNote: string;
}

export type BloodType =
  | 'A+'
  | 'A-'
  | 'B+'
  | 'B-'
  | 'AB+'
  | 'AB-'
  | 'O+'
  | 'O-'
  | 'Unknown';

export type DiabeticStatus = 'No' | 'Type 1' | 'Type 2' | 'Prediabetes';

export interface PatientDemographics {
  age?: number;
  weightKg?: number;
  bloodType?: BloodType;
  diabeticStatus?: DiabeticStatus;
  hypertension?: boolean;
  residualUrineMl?: number;
  vascularAccess?: string;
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
  demographics?: PatientDemographics;
  renalFunction: RenalFunctionMetrics;
  weeklyTrends: WeeklyHealthTrendPoint[];
  targetsByCadence: Partial<Record<DayCadence, Record<NutrientKey, NutrientTarget>>>;
  labSnapshots: LabSnapshotItem[];
}

export type FoodFilterTag =
  | 'Low Potassium'
  | 'Low Sodium'
  | 'Fluid-Friendly'
  | 'Low Phosphorus'
  | 'Dialysis-Day Fit';

export interface FoodSwapOption {
  id: string;
  name: string;
  portion: string;
  potassiumMg: number;
  phosphorusMg: number;
  sodiumMg: number;
  proteinG: number;
  fluidMl: number;
  benefitSummary: string;
}

export interface FoodCatalogItem {
  id: string;
  name: string;
  category: 'Meal' | 'Drink' | 'Produce' | 'Protein' | 'Snack';
  portion: string;
  potassiumMg: number;
  phosphorusMg: number;
  sodiumMg: number;
  proteinG: number;
  fluidMl: number;
  hasPhosphorusAdditives: boolean;
  prepTip: string;
  tags: FoodFilterTag[];
  swapAlternative?: FoodSwapOption;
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

export type MedicationScheduleFrequency =
  | 'Once Daily'
  | 'Twice Daily'
  | 'With Every Meal'
  | 'Dialysis Days Only'
  | 'Weekly';

export interface MedicationItem {
  id: string;
  patientId: string;
  name: string;
  dose: string;
  frequency: MedicationScheduleFrequency;
  scheduledTimes: string[];
  takenTimesToday: string[];
  reminderEnabled: boolean;
  clinicalNote: string;
  pillsRemaining?: number;
  refillThreshold?: number;
  pillsPerDose?: number;
  pharmacyName?: string;
  refillRequested?: boolean;
  refillRequestedAt?: string;
}

export interface MedicationAdherenceDayPoint {
  dayIndex: number;
  dateLabel: string;
  shortDate: string;
  dayOfWeek: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
  scheduledDoses: number;
  takenDoses: number;
  missedDoses: number;
  adherencePct: number;
  missedContext?: string;
}

export type ClinicalNoteCategory =
  | 'Question for Nephrologist'
  | 'Dietitian Question'
  | 'Symptom Observation'
  | 'Medication / Binder Note';

export interface ClinicalNoteItem {
  id: string;
  patientId: string;
  category: ClinicalNoteCategory;
  content: string;
  createdAtLabel: string;
  addressed: boolean;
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

export interface MonthlyLabPanelEntry {
  id: string;
  patientId: string;
  monthLabel: string;
  recordedDate: string;
  creatinineMgDl: number;
  bunMgDl: number;
  potassiumMeqL: number;
  phosphorusMgDl: number;
  calciumMgDl?: number;
  sodiumMeqL?: number;
  hemoglobinGDl?: number;
  albuminGDl?: number;
  bicarbonateMeqL?: number;
  pthPgMl?: number;
  hba1cPct?: number;
  egfr?: string;
  labNote?: string;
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

export type BillingInvoiceStatus = 'paid' | 'due' | 'overdue' | 'partial';

export interface BillingLineItem {
  description: string;
  cptCode: string;
  amount: number;
}

export interface BillingInvoice {
  id: string;
  patientId: string;
  invoiceNumber: string;
  serviceDate: string;
  dueDate: string;
  title: string;
  providerName: string;
  billedTotal: number;
  insuranceCovered: number;
  patientResponsibility: number;
  amountPaid: number;
  status: BillingInvoiceStatus;
  lineItems: BillingLineItem[];
}

export type PaymentMethodKind = 'card' | 'hsa' | 'ach';

export interface SavedPaymentMethod {
  id: string;
  patientId: string;
  type: PaymentMethodKind;
  label: string;
  last4: string;
  expiry?: string;
  isDefault: boolean;
}

export interface PaymentReceipt {
  id: string;
  patientId: string;
  invoiceId: string;
  invoiceNumber: string;
  amount: number;
  methodLabel: string;
  paidAtLabel: string;
  confirmationCode: string;
  status: 'settled';
  settledAt?: string;
}

export interface CareChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestampLabel: string;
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

export type RecipeMealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';

export interface RecipeIngredient {
  item: string;
  amount: string;
}

export interface RenalRecipe {
  id: string;
  title: string;
  mealType: RecipeMealType;
  prepTimeMinutes: number;
  servingLabel: string;
  summary: string;
  potassiumMg: number;
  phosphorusMg: number;
  sodiumMg: number;
  proteinG: number;
  fluidMl: number;
  calories: number;
  suitableModalities: CareModality[];
  highlights: string[];
  renalPrepNote: string;
  ingredients: RecipeIngredient[];
  instructions: string[];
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

export type AccountEmailType = 'welcome' | 'login_alert' | 'password_reset' | 'security_change';

export interface EmailDeliveryOutcome {
  ok: boolean;
  configured: boolean;
  status: 'sent' | 'skipped' | 'failed';
  detail: string;
}

export interface EmailNotificationLogItem {
  id: string;
  emailType: AccountEmailType;
  recipientEmail: string;
  subject: string;
  status: 'sent' | 'skipped' | 'failed';
  detail: string;
  createdAt: string;
}

export interface EmailNotificationSettingsResponse {
  emailDeliveryConfigured: boolean;
  fromAddress: string;
  loginAlertsEnabled: boolean;
  recentEmails: EmailNotificationLogItem[];
}

export interface HdCareProfileInput {
  displayName?: string;
  modality?: CareModality;
  age?: number;
  weightKg?: number;
  bloodType?: BloodType;
  diabeticStatus?: DiabeticStatus;
  hypertension?: boolean;
  residualUrineMl?: number;
  schedule:
    | 'Mon / Wed / Fri'
    | 'Tue / Thu / Sat'
    | 'Nocturnal HD · 3x/wk'
    | 'Home HD · 4-5x/wk'
    | 'Daily APD / CAPD'
    | 'Non-Dialysis CKD Follow-up';
  accessType:
    | 'AV Fistula'
    | 'AV Graft'
    | 'Tunneled Catheter'
    | 'PD Peritoneal Catheter'
    | 'No Dialysis Access';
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
    creatinineMgDl?: number;
    bunMgDl?: number;
    potassiumMeqL?: number;
    phosphorusMgDl?: number;
    calciumMgDl?: number;
    sodiumMeqL?: number;
    hemoglobinGDl?: number;
    albuminGDl?: number;
    bicarbonateMeqL?: number;
    pthPgMl?: number;
    hba1cPct?: number;
    egfr?: string;
    labNote?: string;
  };
  automationPreferences?: {
    whatsappPhone?: string;
    telegramChatId?: string;
    enableMedicationReminders?: boolean;
    enableLabAlerts?: boolean;
    enableDialysisCheckin?: boolean;
    enableDailyDigest?: boolean;
  };
}

export interface PatientWorkspaceRecords {
  logs: DailyLogEntry[];
  medications: MedicationItem[];
  clinicalNotes: ClinicalNoteItem[];
  monthlyLabs: MonthlyLabPanelEntry[];
  invoices: BillingInvoice[];
  paymentMethods: SavedPaymentMethod[];
  receipts: PaymentReceipt[];
  favoriteRecipeIds: string[];
}

export interface AuthSessionResponse {
  token: string;
  account: UserAccount;
  profiles: PatientProfile[];
  quickContactsByProfileId: Record<string, PatientQuickContacts>;
  createdProfile?: PatientProfile | null;
  isNewAccount?: boolean;
  welcomeEmailStatus?: EmailDeliveryOutcome;
  loginEmailStatus?: EmailDeliveryOutcome;
}

export interface AccountMeResponse {
  account: UserAccount;
  profiles: PatientProfile[];
  quickContactsByProfileId: Record<string, PatientQuickContacts>;
}

export interface CreateHdProfileResponse {
  profile: PatientProfile;
  quickContacts: PatientQuickContacts;
  profiles: PatientProfile[];
  quickContactsByProfileId: Record<string, PatientQuickContacts>;
}

export interface UpdateAccountResponse {
  token: string;
  account: UserAccount;
  emailChanged: boolean;
  emailNoticeStatus?: EmailDeliveryOutcome;
  message: string;
}

export interface ChangePasswordResponse {
  ok: boolean;
  account: UserAccount;
  emailNoticeStatus?: EmailDeliveryOutcome;
  message: string;
}

export type FcmPlatform = 'android' | 'ios' | 'web';
export type FcmDispatchCategory = 'medication' | 'binder' | 'hemodialysis';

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

export interface FcmDialysisSchedule {
  id: string;
  profileId: string;
  enabled: boolean;
  modality: string;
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
  status: 'sent' | 'partial' | 'skipped' | 'failed';
  sentCount: number;
  targetCount: number;
  detail: string;
  category?: FcmDispatchCategory;
  createdAt: string;
}

export interface FcmStatusResponse {
  fcmConfigured: boolean;
  projectIdConfigured: boolean;
  devices: FcmRegisteredDevice[];
  recentDispatches: FcmDispatchLogItem[];
  dialysisSchedule?: FcmDialysisSchedule | null;
}

export interface FcmTriggerResponse extends FcmStatusResponse {
  ok: boolean;
  sentCount: number;
  targetCount: number;
  logEntry: FcmDispatchLogItem;
}

export type MessagingChannel = 'whatsapp' | 'telegram';
export type AutomationChannelTarget = 'whatsapp' | 'telegram' | 'fcm';
export type AutomationRuleType =
  | 'med_reminder'
  | 'lab_threshold_alert'
  | 'dialysis_checkin'
  | 'fluid_cap_warning'
  | 'daily_digest';

export interface MessagingConnection {
  id: string;
  profileId: string;
  channel: MessagingChannel;
  destinationPreview: string;
  displayLabel: string;
  verified: boolean;
  linkCode: string | null;
  enabled: boolean;
  lastInboundAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AutomationRule {
  id: string;
  profileId: string;
  ruleType: AutomationRuleType;
  title: string;
  description: string;
  enabled: boolean;
  scheduleTime: string;
  channels: AutomationChannelTarget[];
  lastTriggeredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AutomationExecutionLog {
  id: string;
  profileId: string;
  ruleId: string;
  ruleType: string;
  channel: string;
  recipientPreview: string;
  status: 'sent' | 'skipped' | 'failed';
  messagePreview: string;
  detail: string;
  createdAt: string;
}

export interface AutomationsStateResponse {
  whatsappConfigured: boolean;
  whatsappPhoneNumberIdSet: boolean;
  whatsappWebhookVerifySet: boolean;
  telegramConfigured: boolean;
  telegramBotUsername: string | null;
  connections: MessagingConnection[];
  rules: AutomationRule[];
  logs: AutomationExecutionLog[];
}

