import crypto from 'crypto';
import { db, type DbCareProfileRow } from '../../db/sqlite.ts';
import {
  clampFloat,
  clampInt,
  computeInitials,
  optPositiveFloat,
  sanitizeText,
} from '../../shared/sanitize.ts';

export interface HdProfileInputBody {
  displayName?: string;
  modality?: 'HD' | 'PD' | 'CKD';
  age?: number | string;
  weightKg?: number | string;
  bloodType?: string;
  diabeticStatus?: string;
  hypertension?: boolean;
  residualUrineMl?: number | string;
  schedule?: string;
  accessType?: string;
  dryWeightKg?: number | string;
  defaultCadence?: 'dialysis_day' | 'non_dialysis_day' | 'daily_pd' | 'standard_ckd';
  potassiumMg?: number | string;
  phosphorusMg?: number | string;
  sodiumMg?: number | string;
  proteinG?: number | string;
  fluidMl?: number | string;
  nephrologistName?: string;
  nephrologistClinic?: string;
  nephrologistPhone?: string;
  emergencyContactName?: string;
  emergencyPhone?: string;
  clinicianNote?: string;
  bilanLabs?: {
    recordedDate?: string;
    creatinineMgDl?: number | string;
    bunMgDl?: number | string;
    potassiumMeqL?: number | string;
    phosphorusMgDl?: number | string;
    calciumMgDl?: number | string;
    sodiumMeqL?: number | string;
    hemoglobinGDl?: number | string;
    albuminGDl?: number | string;
    bicarbonateMeqL?: number | string;
    pthPgMl?: number | string;
    hba1cPct?: number | string;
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

const ALLOWED_HD_SCHEDULES = new Set([
  'Mon / Wed / Fri',
  'Tue / Thu / Sat',
  'Nocturnal HD · 3x/wk',
  'Home HD · 4-5x/wk',
  'Daily APD / CAPD',
  'Non-Dialysis CKD Follow-up',
]);

const ALLOWED_HD_ACCESS_TYPES = new Set([
  'AV Fistula',
  'AV Graft',
  'Tunneled Catheter',
  'PD Peritoneal Catheter',
  'No Dialysis Access',
]);

const ALLOWED_BLOOD_TYPES = new Set([
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
  'Unknown',
]);

const ALLOWED_DIABETIC_STATUSES = new Set([
  'No',
  'Type 1',
  'Type 2',
  'Prediabetes',
]);

export function listAccountProfiles(accountId: string) {
  const stmt = db.prepare(
    'SELECT id, account_id, profile_json, quick_contacts_json, created_at FROM care_profiles WHERE account_id = ? ORDER BY created_at DESC',
  );
  const rows = stmt.all(accountId) as unknown as DbCareProfileRow[];
  const profiles: Record<string, unknown>[] = [];
  const quickContactsByProfileId: Record<string, Record<string, unknown>> = {};

  for (const row of rows) {
    try {
      const profile = JSON.parse(row.profile_json) as Record<string, unknown>;
      profiles.push(profile);
      if (row.quick_contacts_json) {
        quickContactsByProfileId[row.id] = JSON.parse(
          row.quick_contacts_json,
        ) as Record<string, unknown>;
      }
    } catch {
      // Skip malformed row safely
    }
  }

  return { profiles, quickContactsByProfileId };
}

export function buildHdCareProfile(
  accountId: string,
  accountFullName: string,
  input: HdProfileInputBody,
) {
  const displayName = sanitizeText(input.displayName, 80) || accountFullName;
  const modality: 'HD' | 'PD' | 'CKD' =
    input.modality === 'PD' || input.modality === 'CKD' ? input.modality : 'HD';

  const rawSchedule = sanitizeText(input.schedule, 40);
  const defaultSchedule =
    modality === 'PD'
      ? 'Daily APD / CAPD'
      : modality === 'CKD'
        ? 'Non-Dialysis CKD Follow-up'
        : 'Mon / Wed / Fri';
  const schedule = ALLOWED_HD_SCHEDULES.has(rawSchedule) ? rawSchedule : defaultSchedule;

  const rawAccess = sanitizeText(input.accessType, 40);
  const defaultAccess =
    modality === 'PD'
      ? 'PD Peritoneal Catheter'
      : modality === 'CKD'
        ? 'No Dialysis Access'
        : 'AV Fistula';
  const accessType = ALLOWED_HD_ACCESS_TYPES.has(rawAccess) ? rawAccess : defaultAccess;

  const weightKg = optPositiveFloat(input.weightKg, 20, 300);
  const dryWeightKg = clampFloat(input.dryWeightKg ?? weightKg, 70.0, 25, 250);
  const age = optPositiveFloat(input.age, 1, 120);
  const rawBlood = sanitizeText(input.bloodType, 12);
  const bloodType = ALLOWED_BLOOD_TYPES.has(rawBlood) ? rawBlood : 'Unknown';
  const rawDiabetic = sanitizeText(input.diabeticStatus, 24);
  const diabeticStatus = ALLOWED_DIABETIC_STATUSES.has(rawDiabetic) ? rawDiabetic : 'No';
  const hypertension = Boolean(input.hypertension);
  const residualUrineMl = optPositiveFloat(input.residualUrineMl, 0, 5000);

  const defaultCadence =
    modality === 'PD'
      ? 'daily_pd'
      : modality === 'CKD'
        ? 'standard_ckd'
        : input.defaultCadence === 'non_dialysis_day'
          ? 'non_dialysis_day'
          : 'dialysis_day';

  const potassiumMg = clampInt(
    input.potassiumMg,
    modality === 'PD' ? 3000 : modality === 'CKD' ? 2400 : 2200,
    800,
    5000,
  );
  const phosphorusMg = clampInt(
    input.phosphorusMg,
    modality === 'CKD' ? 800 : 900,
    400,
    2500,
  );
  const sodiumMg = clampInt(input.sodiumMg, modality === 'CKD' ? 1800 : 2000, 800, 4500);
  const proteinG = clampInt(
    input.proteinG,
    modality === 'PD' ? 90 : modality === 'CKD' ? 55 : 80,
    30,
    180,
  );
  const fluidMl = clampInt(
    input.fluidMl,
    modality === 'CKD' ? 1800 : modality === 'PD' ? 1500 : 1100,
    400,
    4000,
  );

  const nephrologistName =
    sanitizeText(input.nephrologistName, 80) || 'Attending Nephrologist';
  const nephrologistClinic =
    sanitizeText(input.nephrologistClinic, 80) ||
    (modality === 'PD'
      ? 'Home Dialysis Care Clinic'
      : modality === 'CKD'
        ? 'Renal Outpatient Clinic'
        : 'Hemodialysis Care Center');
  const nephrologistPhone = sanitizeText(input.nephrologistPhone, 30) || '';
  const emergencyContactName =
    sanitizeText(input.emergencyContactName, 80) || 'Emergency Contact';
  const emergencyPhone = sanitizeText(input.emergencyPhone, 30) || '';

  const diabeticNote =
    diabeticStatus !== 'No' ? ` · Diabetic (${diabeticStatus}) glycemic-aware plan` : '';
  const clinicianNote =
    sanitizeText(input.clinicianNote, 360) ||
    `Active ${modality} plan (${schedule} · ${accessType})${diabeticNote}. Keep fluid gains aligned around ${dryWeightKg.toFixed(1)} kg target weight.`;

  const profileId = `${modality.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`;

  const targetsByCadence: Record<string, unknown> =
    modality === 'HD'
      ? {
          dialysis_day: {
            potassium: {
              key: 'potassium',
              label: 'Potassium',
              unit: 'mg',
              dailyLimit: potassiumMg,
              mode: 'cap',
              guidanceNote:
                'Dialysis-day potassium budget; avoid concentrated juices and high-potassium produce.',
            },
            phosphorus: {
              key: 'phosphorus',
              label: 'Phosphorus',
              unit: 'mg',
              dailyLimit: phosphorusMg,
              mode: 'cap',
              guidanceNote:
                'Take prescribed phosphate binder with meals and skip "PHOS" label additives.',
            },
            sodium: {
              key: 'sodium',
              label: 'Sodium',
              unit: 'mg',
              dailyLimit: sodiumMg,
              mode: 'cap',
              guidanceNote:
                'Controlling sodium helps minimize thirst and interdialytic fluid gains.',
            },
            protein: {
              key: 'protein',
              label: 'Protein',
              unit: 'g',
              dailyLimit: proteinG,
              mode: 'target',
              guidanceNote:
                'Higher daily protein supports amino acid replacement on HD treatment days.',
            },
            fluid: {
              key: 'fluid',
              label: 'Fluid',
              unit: 'mL',
              dailyLimit: fluidMl,
              mode: 'cap',
              guidanceNote:
                'Includes all beverages, soups, ice chips, and foods liquid at room temperature.',
            },
          },
          non_dialysis_day: {
            potassium: {
              key: 'potassium',
              label: 'Potassium',
              unit: 'mg',
              dailyLimit: Math.max(1200, potassiumMg - 300),
              mode: 'cap',
              guidanceNote: 'Tighter potassium budget between hemodialysis treatments.',
            },
            phosphorus: {
              key: 'phosphorus',
              label: 'Phosphorus',
              unit: 'mg',
              dailyLimit: Math.max(650, phosphorusMg - 50),
              mode: 'cap',
              guidanceNote: 'Pair protein portions with prescribed phosphate binders.',
            },
            sodium: {
              key: 'sodium',
              label: 'Sodium',
              unit: 'mg',
              dailyLimit: Math.max(1200, sodiumMg - 200),
              mode: 'cap',
              guidanceNote: 'Lower sodium helps keep fluid weight steady until your next HD session.',
            },
            protein: {
              key: 'protein',
              label: 'Protein',
              unit: 'g',
              dailyLimit: Math.max(45, proteinG - 8),
              mode: 'target',
              guidanceNote: 'Steady high-biological-value protein across meals.',
            },
            fluid: {
              key: 'fluid',
              label: 'Fluid',
              unit: 'mL',
              dailyLimit: Math.max(600, fluidMl - 150),
              mode: 'cap',
              guidanceNote: 'Stricter fluid allowance on non-dialysis days.',
            },
          },
        }
      : {
          [defaultCadence]: {
            potassium: {
              key: 'potassium',
              label: 'Potassium',
              unit: 'mg',
              dailyLimit: potassiumMg,
              mode: 'cap',
              guidanceNote: `Daily potassium budget tailored for ${modality}.`,
            },
            phosphorus: {
              key: 'phosphorus',
              label: 'Phosphorus',
              unit: 'mg',
              dailyLimit: phosphorusMg,
              mode: 'cap',
              guidanceNote: 'Watch ingredient lists for inorganic phosphate additives ("PHOS").',
            },
            sodium: {
              key: 'sodium',
              label: 'Sodium',
              unit: 'mg',
              dailyLimit: sodiumMg,
              mode: 'cap',
              guidanceNote: 'Supports blood pressure control and steady fluid balance.',
            },
            protein: {
              key: 'protein',
              label: 'Protein',
              unit: 'g',
              dailyLimit: proteinG,
              mode: modality === 'CKD' ? 'cap' : 'target',
              guidanceNote:
                modality === 'CKD'
                  ? 'Moderated daily protein ceiling to protect remaining renal filtration.'
                  : 'Daily protein goal supporting peritoneal dialysate replacement.',
            },
            fluid: {
              key: 'fluid',
              label: 'Fluid',
              unit: 'mL',
              dailyLimit: fluidMl,
              mode: 'cap',
              guidanceNote: 'Daily beverage & room-temperature liquid allowance.',
            },
          },
        };

  const bilan = input.bilanLabs ?? {};
  const recordedDate =
    typeof bilan.recordedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(bilan.recordedDate.trim())
      ? bilan.recordedDate.trim()
      : new Date().toISOString().slice(0, 10);

  const kVal = optPositiveFloat(bilan.potassiumMeqL, 1.5, 9.5);
  const pVal = optPositiveFloat(bilan.phosphorusMgDl, 0.5, 14);
  const caVal = optPositiveFloat(bilan.calciumMgDl, 4, 15);
  const crVal = optPositiveFloat(bilan.creatinineMgDl, 0.2, 25);
  const bunVal = optPositiveFloat(bilan.bunMgDl, 2, 250);
  const albVal = optPositiveFloat(bilan.albuminGDl, 1, 7);
  const hbVal = optPositiveFloat(bilan.hemoglobinGDl, 3, 22);
  const hba1cVal = optPositiveFloat(bilan.hba1cPct, 3, 20);
  const naVal = optPositiveFloat(bilan.sodiumMeqL, 100, 175);
  const bicarbVal = optPositiveFloat(bilan.bicarbonateMeqL, 5, 45);
  const pthVal = optPositiveFloat(bilan.pthPgMl, 5, 3000);
  const egfrText = sanitizeText(bilan.egfr, 24) || (modality === 'CKD' ? 'Tracked' : '< 15');

  const labSnapshots: Array<{
    id: string;
    label: string;
    value: string;
    unit: string;
    referenceRange: string;
    recordedDate: string;
    status: 'safe' | 'caution' | 'alert' | 'info';
  }> = [];

  if (kVal !== undefined) {
    labSnapshots.push({
      id: `${profileId}-lab-k`,
      label: 'Serum Potassium',
      value: kVal.toFixed(1),
      unit: 'mEq/L',
      referenceRange: '3.5 – 5.2 mEq/L',
      recordedDate,
      status: kVal > 5.5 || kVal < 3.1 ? 'alert' : kVal > 5.1 || kVal < 3.5 ? 'caution' : 'safe',
    });
  }
  if (pVal !== undefined) {
    labSnapshots.push({
      id: `${profileId}-lab-p`,
      label: 'Serum Phosphorus',
      value: pVal.toFixed(1),
      unit: 'mg/dL',
      referenceRange: modality === 'CKD' ? '2.7 – 4.6 mg/dL' : '3.0 – 5.5 mg/dL',
      recordedDate,
      status: pVal > 5.8 ? 'alert' : pVal > (modality === 'CKD' ? 4.6 : 5.5) ? 'caution' : 'safe',
    });
  }
  if (caVal !== undefined) {
    labSnapshots.push({
      id: `${profileId}-lab-ca`,
      label: 'Serum Calcium',
      value: caVal.toFixed(1),
      unit: 'mg/dL',
      referenceRange: '8.4 – 10.2 mg/dL',
      recordedDate,
      status: caVal < 8.0 || caVal > 10.5 ? 'alert' : caVal < 8.4 || caVal > 10.2 ? 'caution' : 'safe',
    });
  }
  if (hbVal !== undefined) {
    labSnapshots.push({
      id: `${profileId}-lab-hb`,
      label: 'Hemoglobin',
      value: hbVal.toFixed(1),
      unit: 'g/dL',
      referenceRange: '10.0 – 12.0 g/dL',
      recordedDate,
      status: hbVal < 9.5 ? 'alert' : hbVal < 10.0 || hbVal > 13.0 ? 'caution' : 'safe',
    });
  }
  if (albVal !== undefined) {
    labSnapshots.push({
      id: `${profileId}-lab-alb`,
      label: 'Serum Albumin',
      value: albVal.toFixed(1),
      unit: 'g/dL',
      referenceRange: '3.8 – 4.8 g/dL',
      recordedDate,
      status: albVal < 3.5 ? 'alert' : albVal < 3.8 ? 'caution' : 'safe',
    });
  }
  if (hba1cVal !== undefined) {
    labSnapshots.push({
      id: `${profileId}-lab-a1c`,
      label: 'HbA1c',
      value: hba1cVal.toFixed(1),
      unit: '%',
      referenceRange: '< 7.0%',
      recordedDate,
      status: hba1cVal >= 8.5 ? 'alert' : hba1cVal >= 7.0 ? 'caution' : 'safe',
    });
  }

  const profile = {
    id: profileId,
    accountId,
    displayName,
    initials: computeInitials(displayName),
    modality,
    modalityLabel:
      modality === 'HD'
        ? `Hemodialysis · ${schedule}`
        : modality === 'PD'
          ? `Peritoneal Dialysis · ${schedule}`
          : 'Non-Dialysis CKD Plan',
    regimenSummary: `${modality} Care Plan · ${schedule}${bloodType !== 'Unknown' ? ` · Blood ${bloodType}` : ''}${diabeticStatus !== 'No' ? ` · ${diabeticStatus}` : ''}`,
    defaultCadence,
    dryWeightKg,
    careTeamContact: `${nephrologistName} · ${nephrologistClinic}`,
    clinicianNote,
    demographics: {
      age: age !== undefined ? Math.round(age) : undefined,
      weightKg: weightKg ?? dryWeightKg,
      bloodType,
      diabeticStatus,
      hypertension,
      residualUrineMl: residualUrineMl !== undefined ? Math.round(residualUrineMl) : undefined,
      vascularAccess: accessType,
    },
    renalFunction: {
      stageOrStatus:
        modality === 'HD'
          ? 'ESKD · Hemodialysis'
          : modality === 'PD'
            ? 'ESKD · Peritoneal Dialysis'
            : 'CKD · Conservative Care',
      eGFR: egfrText,
      eGFRUnit: 'mL/min/1.73m²',
      residualUrineOutput:
        residualUrineMl !== undefined ? `${Math.round(residualUrineMl)} mL / 24h` : 'Tracked daily',
      adequacyLabel: modality === 'PD' ? 'Weekly Kt/V' : modality === 'HD' ? 'Single-Pool Kt/V' : 'Serum Creatinine',
      adequacyValue: crVal !== undefined && modality === 'CKD' ? `${crVal.toFixed(1)} mg/dL` : modality === 'CKD' ? 'Tracked' : 'Target',
      dialysisStatusLabel: `${modality} · ${accessType}`,
      nextSessionOrReview: `Schedule: ${schedule}`,
      bloodPressure: hypertension ? 'Monitored HTN' : 'Baseline tracked',
      status: 'safe' as const,
      statusText: `${modality} profile active`,
    },
    weeklyTrends: [],
    targetsByCadence,
    labSnapshots,
  };

  const quickContacts = {
    nephrologistName,
    nephrologistClinic,
    nephrologistPhone,
    nephrologistHours: 'Mon–Fri 08:00 AM – 05:00 PM',
    emergencyContactName,
    emergencyRelationship: 'Emergency Contact',
    emergencyPhone,
  };

  const initialMonthlyLabs =
    crVal !== undefined || bunVal !== undefined || kVal !== undefined || pVal !== undefined
      ? [
          {
            id: `mlab-${crypto.randomUUID().slice(0, 8)}`,
            patientId: profileId,
            monthLabel: new Date(`${recordedDate}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short' }),
            recordedDate,
            creatinineMgDl: crVal ?? 1.2,
            bunMgDl: bunVal !== undefined ? Math.round(bunVal) : 20,
            potassiumMeqL: kVal ?? 4.5,
            phosphorusMgDl: pVal ?? 4.2,
            calciumMgDl: caVal,
            sodiumMeqL: naVal !== undefined ? Math.round(naVal) : undefined,
            hemoglobinGDl: hbVal,
            albuminGDl: albVal,
            bicarbonateMeqL: bicarbVal,
            pthPgMl: pthVal !== undefined ? Math.round(pthVal) : undefined,
            hba1cPct: hba1cVal,
            egfr: bilan.egfr ? sanitizeText(bilan.egfr, 24) : undefined,
            labNote: sanitizeText(bilan.labNote, 180) || 'Initial onboarding bilan panel',
          },
        ]
      : [];

  return { profile, quickContacts, initialMonthlyLabs };
}

export function updateHdCareProfile(
  accountId: string,
  profileId: string,
  input: HdProfileInputBody,
) {
  const row = db
    .prepare(
      'SELECT id, account_id, profile_json, quick_contacts_json, created_at FROM care_profiles WHERE id = ? AND account_id = ?',
    )
    .get(profileId, accountId) as DbCareProfileRow | undefined;

  if (!row) {
    return null;
  }

  let existingProfile: Record<string, unknown> = {};
  let existingContacts: Record<string, unknown> = {};
  try {
    existingProfile = JSON.parse(row.profile_json) as Record<string, unknown>;
  } catch {
    existingProfile = {};
  }
  try {
    if (row.quick_contacts_json) {
      existingContacts = JSON.parse(row.quick_contacts_json) as Record<string, unknown>;
    }
  } catch {
    existingContacts = {};
  }

  const existingModality =
    existingProfile.modality === 'PD' || existingProfile.modality === 'CKD'
      ? (existingProfile.modality as 'PD' | 'CKD')
      : ('HD' as const);
  const existingDemographics = (existingProfile.demographics ?? {}) as Record<string, unknown>;
  const existingTargetsByCadence = (existingProfile.targetsByCadence ?? {}) as Record<
    string,
    Record<string, { dailyLimit?: number }>
  >;
  const existingDefaultCadenceKey =
    typeof existingProfile.defaultCadence === 'string' &&
    existingTargetsByCadence[existingProfile.defaultCadence]
      ? existingProfile.defaultCadence
      : Object.keys(existingTargetsByCadence)[0] || 'dialysis_day';
  const existingTargets = existingTargetsByCadence[existingDefaultCadenceKey] ?? {};

  const existingModalityLabel =
    typeof existingProfile.modalityLabel === 'string' ? existingProfile.modalityLabel : '';
  let existingSchedule = 'Mon / Wed / Fri';
  for (const sched of ALLOWED_HD_SCHEDULES) {
    if (existingModalityLabel.includes(sched)) {
      existingSchedule = sched;
      break;
    }
  }

  const modality: 'HD' | 'PD' | 'CKD' =
    input.modality === 'HD' || input.modality === 'PD' || input.modality === 'CKD'
      ? input.modality
      : existingModality;

  const mergedInput: HdProfileInputBody = {
    displayName:
      input.displayName !== undefined
        ? input.displayName
        : typeof existingProfile.displayName === 'string'
          ? existingProfile.displayName
          : '',
    modality,
    schedule:
      input.schedule !== undefined
        ? input.schedule
        : modality === existingModality
          ? existingSchedule
          : undefined,
    accessType:
      input.accessType !== undefined
        ? input.accessType
        : modality === existingModality && typeof existingDemographics.vascularAccess === 'string'
          ? existingDemographics.vascularAccess
          : undefined,
    age:
      input.age !== undefined
        ? input.age
        : typeof existingDemographics.age === 'number'
          ? existingDemographics.age
          : undefined,
    weightKg:
      input.weightKg !== undefined
        ? input.weightKg
        : typeof existingDemographics.weightKg === 'number'
          ? existingDemographics.weightKg
          : undefined,
    dryWeightKg:
      input.dryWeightKg !== undefined
        ? input.dryWeightKg
        : typeof existingProfile.dryWeightKg === 'number'
          ? existingProfile.dryWeightKg
          : undefined,
    bloodType:
      input.bloodType !== undefined
        ? input.bloodType
        : typeof existingDemographics.bloodType === 'string'
          ? existingDemographics.bloodType
          : 'Unknown',
    diabeticStatus:
      input.diabeticStatus !== undefined
        ? input.diabeticStatus
        : typeof existingDemographics.diabeticStatus === 'string'
          ? existingDemographics.diabeticStatus
          : 'No',
    hypertension:
      input.hypertension !== undefined
        ? input.hypertension
        : Boolean(existingDemographics.hypertension),
    residualUrineMl:
      input.residualUrineMl !== undefined
        ? input.residualUrineMl
        : typeof existingDemographics.residualUrineMl === 'number'
          ? existingDemographics.residualUrineMl
          : undefined,
    defaultCadence:
      input.defaultCadence !== undefined
        ? input.defaultCadence
        : (existingProfile.defaultCadence as HdProfileInputBody['defaultCadence']),
    potassiumMg:
      input.potassiumMg !== undefined
        ? input.potassiumMg
        : existingTargets.potassium?.dailyLimit,
    phosphorusMg:
      input.phosphorusMg !== undefined
        ? input.phosphorusMg
        : existingTargets.phosphorus?.dailyLimit,
    sodiumMg:
      input.sodiumMg !== undefined
        ? input.sodiumMg
        : existingTargets.sodium?.dailyLimit,
    proteinG:
      input.proteinG !== undefined
        ? input.proteinG
        : existingTargets.protein?.dailyLimit,
    fluidMl:
      input.fluidMl !== undefined
        ? input.fluidMl
        : existingTargets.fluid?.dailyLimit,
    nephrologistName:
      input.nephrologistName !== undefined
        ? input.nephrologistName
        : typeof existingContacts.nephrologistName === 'string'
          ? existingContacts.nephrologistName
          : undefined,
    nephrologistClinic:
      input.nephrologistClinic !== undefined
        ? input.nephrologistClinic
        : typeof existingContacts.nephrologistClinic === 'string'
          ? existingContacts.nephrologistClinic
          : undefined,
    nephrologistPhone:
      input.nephrologistPhone !== undefined
        ? input.nephrologistPhone
        : typeof existingContacts.nephrologistPhone === 'string'
          ? existingContacts.nephrologistPhone
          : undefined,
    emergencyContactName:
      input.emergencyContactName !== undefined
        ? input.emergencyContactName
        : typeof existingContacts.emergencyContactName === 'string'
          ? existingContacts.emergencyContactName
          : undefined,
    emergencyPhone:
      input.emergencyPhone !== undefined
        ? input.emergencyPhone
        : typeof existingContacts.emergencyPhone === 'string'
          ? existingContacts.emergencyPhone
          : undefined,
    clinicianNote:
      input.clinicianNote !== undefined
        ? input.clinicianNote
        : typeof existingProfile.clinicianNote === 'string'
          ? existingProfile.clinicianNote
          : undefined,
  };

  const fallbackName =
    typeof existingProfile.displayName === 'string' && existingProfile.displayName.trim()
      ? existingProfile.displayName
      : 'RenalCare Patient';
  const rebuilt = buildHdCareProfile(accountId, fallbackName, mergedInput);

  const updatedProfile = {
    ...rebuilt.profile,
    id: profileId,
    accountId,
    weeklyTrends: Array.isArray(existingProfile.weeklyTrends)
      ? existingProfile.weeklyTrends
      : rebuilt.profile.weeklyTrends,
    labSnapshots: Array.isArray(existingProfile.labSnapshots)
      ? existingProfile.labSnapshots
      : rebuilt.profile.labSnapshots,
  };

  const updatedContacts = {
    ...rebuilt.quickContacts,
    nephrologistHours:
      typeof existingContacts.nephrologistHours === 'string'
        ? existingContacts.nephrologistHours
        : rebuilt.quickContacts.nephrologistHours,
    emergencyRelationship:
      typeof existingContacts.emergencyRelationship === 'string'
        ? existingContacts.emergencyRelationship
        : rebuilt.quickContacts.emergencyRelationship,
  };

  const updatedAt = new Date().toISOString();
  const nextScheduleLabel = rebuilt.profile.modalityLabel.includes('·')
    ? rebuilt.profile.modalityLabel.split('·').slice(1).join('·').trim()
    : rebuilt.profile.modalityLabel;

  db.exec('BEGIN');
  try {
    db.prepare(
      'UPDATE care_profiles SET profile_json = ?, quick_contacts_json = ? WHERE id = ? AND account_id = ?',
    ).run(
      JSON.stringify(updatedProfile),
      JSON.stringify(updatedContacts),
      profileId,
      accountId,
    );

    db.prepare(
      'UPDATE fcm_dialysis_schedules SET modality = ?, schedule_label = ?, dry_weight_kg = ?, access_type = ?, updated_at = ? WHERE account_id = ? AND profile_id = ?',
    ).run(
      updatedProfile.modality,
      nextScheduleLabel,
      updatedProfile.dryWeightKg,
      updatedProfile.demographics.vascularAccess,
      updatedAt,
      accountId,
      profileId,
    );

    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback error
    }
    throw err;
  }

  return { profile: updatedProfile, quickContacts: updatedContacts };
}
