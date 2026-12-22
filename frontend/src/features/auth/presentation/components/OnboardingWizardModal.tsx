import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BellRing,
  Check,
  FileUp,
  HeartPulse,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import {
  BloodType,
  CareModality,
  DayCadence,
  DiabeticStatus,
  HdCareProfileInput,
} from '../../domain/types';

type WizardStep = 1 | 2 | 3;

const BLOOD_TYPES: BloodType[] = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
  'Unknown',
];

const DIABETIC_OPTIONS: DiabeticStatus[] = [
  'No',
  'Type 1',
  'Type 2',
  'Prediabetes',
];

const SCHEDULES_BY_MODALITY: Record<
  CareModality,
  Array<HdCareProfileInput['schedule']>
> = {
  HD: [
    'Mon / Wed / Fri',
    'Tue / Thu / Sat',
    'Nocturnal HD · 3x/wk',
    'Home HD · 4-5x/wk',
  ],
  PD: ['Daily APD / CAPD'],
  CKD: ['Non-Dialysis CKD Follow-up'],
};

const ACCESS_BY_MODALITY: Record<
  CareModality,
  Array<HdCareProfileInput['accessType']>
> = {
  HD: ['AV Fistula', 'AV Graft', 'Tunneled Catheter'],
  PD: ['PD Peritoneal Catheter'],
  CKD: ['No Dialysis Access'],
};

function computeSuggestedTargets(params: {
  modality: CareModality;
  weightKg: number;
  hypertension: boolean;
  residualUrineMl: number;
  potassiumMeqL?: number;
  phosphorusMgDl?: number;
}): {
  potassiumMg: number;
  phosphorusMg: number;
  sodiumMg: number;
  proteinG: number;
  fluidMl: number;
  defaultCadence: DayCadence;
  rationale: string[];
} {
  const {
    modality,
    weightKg,
    hypertension,
    residualUrineMl,
    potassiumMeqL,
    phosphorusMgDl,
  } = params;

  const safeWeight = Math.min(200, Math.max(35, weightKg || 70));
  const safeUrine = Math.min(3000, Math.max(0, residualUrineMl || 0));

  let potassiumMg = modality === 'HD' ? 2200 : modality === 'PD' ? 2600 : 2500;
  const rationale: string[] = [];

  if (potassiumMeqL !== undefined && potassiumMeqL > 5.2) {
    potassiumMg = 1800;
    rationale.push(
      `Serum potassium (${potassiumMeqL.toFixed(1)} mEq/L) is above 5.2 — tightened daily K+ cap to 1,800 mg.`,
    );
  } else if (potassiumMeqL !== undefined && potassiumMeqL >= 4.8) {
    potassiumMg = 2000;
    rationale.push(
      `Serum potassium (${potassiumMeqL.toFixed(1)} mEq/L) is borderline — set daily K+ cap to 2,000 mg.`,
    );
  }

  let phosphorusMg = modality === 'CKD' ? 1000 : 900;
  if (phosphorusMgDl !== undefined && phosphorusMgDl > 5.5) {
    phosphorusMg = 800;
    rationale.push(
      `Serum phosphorus (${phosphorusMgDl.toFixed(1)} mg/dL) is elevated — tightened phosphorus cap to 800 mg.`,
    );
  }

  const sodiumMg = hypertension ? 1500 : 2000;
  if (hypertension) {
    rationale.push(
      'Hypertension noted — suggested stricter 1,500 mg sodium limit.',
    );
  }

  const proteinG =
    modality === 'HD'
      ? Math.min(130, Math.max(55, Math.round(safeWeight * 1.2)))
      : modality === 'PD'
        ? Math.min(140, Math.max(60, Math.round(safeWeight * 1.25)))
        : Math.min(90, Math.max(40, Math.round(safeWeight * 0.8)));

  const fluidMl =
    modality === 'HD'
      ? Math.min(2500, Math.max(800, Math.round(750 + safeUrine)))
      : modality === 'PD'
        ? Math.min(2800, Math.max(1000, Math.round(1000 + safeUrine)))
        : Math.min(3000, Math.max(1400, Math.round(1500 + safeUrine * 0.5)));

  const defaultCadence: DayCadence =
    modality === 'HD'
      ? 'dialysis_day'
      : modality === 'PD'
        ? 'daily_pd'
        : 'standard_ckd';

  rationale.push(
    `Protein (${proteinG} g) and fluid (${fluidMl} mL) scaled for ${modality} at ${safeWeight.toFixed(1)} kg with ${safeUrine} mL/day urine output.`,
  );

  return {
    potassiumMg,
    phosphorusMg,
    sodiumMg,
    proteinG,
    fluidMl,
    defaultCadence,
    rationale,
  };
}

function readFileAsBase64(file: File): Promise<{ fileBase64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
      if (!base64) {
        reject(new Error('Selected file could not be read.'));
        return;
      }
      resolve({
        fileBase64: base64,
        mimeType: file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'),
      });
    };
    reader.onerror = () => reject(new Error('Failed to read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export const OnboardingWizardModal: React.FC = () => {
  const {
    onboardingModalOpen,
    closeOnboardingModal,
    isAuthenticated,
    currentAccount,
    authBusy,
    extractBilanFromFile,
    createHdCareProfile,
    navigateTo,
  } = useCareContext();

  const [step, setStep] = useState<WizardStep>(1);

  // Step 1: Patient demographics, conditions & modality
  const [displayName, setDisplayName] = useState('');
  const [age, setAge] = useState('56');
  const [weightKg, setWeightKg] = useState('72.0');
  const [dryWeightKg, setDryWeightKg] = useState('70.5');
  const [bloodType, setBloodType] = useState<BloodType>('O+');
  const [diabeticStatus, setDiabeticStatus] = useState<DiabeticStatus>('No');
  const [hypertension, setHypertension] = useState(true);
  const [residualUrineMl, setResidualUrineMl] = useState('400');
  const [modality, setModality] = useState<CareModality>('HD');
  const [schedule, setSchedule] =
    useState<HdCareProfileInput['schedule']>('Mon / Wed / Fri');
  const [accessType, setAccessType] =
    useState<HdCareProfileInput['accessType']>('AV Fistula');

  // Step 2: Baseline bloodwork (Bilan) + AI extraction
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [extractingBilan, setExtractingBilan] = useState(false);
  const [bilanUploadStatus, setBilanUploadStatus] = useState<string | null>(null);
  const [bilanUploadError, setBilanUploadError] = useState<string | null>(null);

  const [recordedDate, setRecordedDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [creatinineMgDl, setCreatinineMgDl] = useState('');
  const [bunMgDl, setBunMgDl] = useState('');
  const [potassiumMeqL, setPotassiumMeqL] = useState('');
  const [phosphorusMgDl, setPhosphorusMgDl] = useState('');
  const [calciumMgDl, setCalciumMgDl] = useState('');
  const [sodiumMeqL, setSodiumMeqL] = useState('');
  const [hemoglobinGDl, setHemoglobinGDl] = useState('');
  const [albuminGDl, setAlbuminGDl] = useState('');
  const [bicarbonateMeqL, setBicarbonateMeqL] = useState('');
  const [pthPgMl, setPthPgMl] = useState('');
  const [hba1cPct, setHba1cPct] = useState('');
  const [egfr, setEgfr] = useState('');
  const [labNote, setLabNote] = useState('');

  // Step 3: Suggested limits, contacts & automations
  const [targetsManuallyEdited, setTargetsManuallyEdited] = useState(false);
  const [defaultCadence, setDefaultCadence] = useState<DayCadence>('dialysis_day');
  const [potassiumMg, setPotassiumMg] = useState(2200);
  const [phosphorusMg, setPhosphorusMg] = useState(900);
  const [sodiumMg, setSodiumMg] = useState(1500);
  const [proteinG, setProteinG] = useState(86);
  const [fluidMl, setFluidMl] = useState(1150);
  const [rationaleNotes, setRationaleNotes] = useState<string[]>([]);

  const [nephrologistName, setNephrologistName] = useState('');
  const [nephrologistClinic, setNephrologistClinic] = useState('');
  const [nephrologistPhone, setNephrologistPhone] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [clinicianNote, setClinicianNote] = useState('');

  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [telegramChatId, setTelegramChatId] = useState('');
  const [enableMedicationReminders, setEnableMedicationReminders] = useState(true);
  const [enableLabAlerts, setEnableLabAlerts] = useState(true);
  const [enableDialysisCheckin, setEnableDialysisCheckin] = useState(true);
  const [enableDailyDigest, setEnableDailyDigest] = useState(false);

  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!onboardingModalOpen) return;
    setStep(1);
    setSubmitError(null);
    setBilanUploadError(null);
    setBilanUploadStatus(null);
    setTargetsManuallyEdited(false);
    setDisplayName((prev) => prev || currentAccount?.fullName || '');
  }, [onboardingModalOpen, currentAccount?.fullName]);

  useEffect(() => {
    if (!onboardingModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !authBusy && !extractingBilan) {
        closeOnboardingModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onboardingModalOpen, authBusy, extractingBilan, closeOnboardingModal]);

  if (!onboardingModalOpen || !isAuthenticated) {
    return null;
  }

  const handleModalityChange = (nextModality: CareModality) => {
    setModality(nextModality);
    setSchedule(SCHEDULES_BY_MODALITY[nextModality][0]);
    setAccessType(ACCESS_BY_MODALITY[nextModality][0]);
    setDefaultCadence(
      nextModality === 'HD'
        ? 'dialysis_day'
        : nextModality === 'PD'
          ? 'daily_pd'
          : 'standard_ckd',
    );
    setEnableDialysisCheckin(nextModality !== 'CKD');
  };

  const handleBilanFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBilanUploadError(null);
    setBilanUploadStatus(null);

    if (file.size > 8 * 1024 * 1024) {
      setBilanUploadError('Please upload a PDF or photo under 8 MB.');
      return;
    }

    setExtractingBilan(true);
    try {
      const encoded = await readFileAsBase64(file);
      const result = await extractBilanFromFile(encoded);

      if (result.recordedDate) setRecordedDate(result.recordedDate);
      if (result.creatinineMgDl !== null) setCreatinineMgDl(String(result.creatinineMgDl));
      if (result.bunMgDl !== null) setBunMgDl(String(result.bunMgDl));
      if (result.potassiumMeqL !== null) setPotassiumMeqL(String(result.potassiumMeqL));
      if (result.phosphorusMgDl !== null) setPhosphorusMgDl(String(result.phosphorusMgDl));
      if (result.calciumMgDl !== null) setCalciumMgDl(String(result.calciumMgDl));
      if (result.sodiumMeqL !== null) setSodiumMeqL(String(result.sodiumMeqL));
      if (result.hemoglobinGDl !== null) setHemoglobinGDl(String(result.hemoglobinGDl));
      if (result.albuminGDl !== null) setAlbuminGDl(String(result.albuminGDl));
      if (result.bicarbonateMeqL !== null) {
        setBicarbonateMeqL(String(result.bicarbonateMeqL));
      }
      if (result.pthPgMl !== null) setPthPgMl(String(result.pthPgMl));
      if (result.hba1cPct !== null) setHba1cPct(String(result.hba1cPct));
      if (result.egfr) setEgfr(result.egfr);
      if (result.patientNote) setLabNote(result.patientNote);

      if (!result.isReadableBilan && result.detectedMarkersCount === 0) {
        setBilanUploadError(
          result.confidenceNote ||
            'Could not read lab values clearly from this file. Please try a clearer scan or enter numbers manually.',
        );
      } else {
        setBilanUploadStatus(
          `Extracted ${result.detectedMarkersCount} lab marker(s) from ${file.name}. ${result.confidenceNote}`,
        );
      }
    } catch (err: unknown) {
      setBilanUploadError(
        err instanceof Error
          ? err.message
          : 'Unable to analyze your bilan file right now.',
      );
    } finally {
      setExtractingBilan(false);
    }
  };

  const advanceToStep3 = () => {
    const parsedWeight = Number(weightKg) || 70;
    const parsedUrine = Number(residualUrineMl) || 0;
    const parsedK = potassiumMeqL.trim() ? Number(potassiumMeqL) : undefined;
    const parsedP = phosphorusMgDl.trim() ? Number(phosphorusMgDl) : undefined;

    const suggestion = computeSuggestedTargets({
      modality,
      weightKg: parsedWeight,
      hypertension,
      residualUrineMl: parsedUrine,
      potassiumMeqL:
        parsedK !== undefined && Number.isFinite(parsedK) ? parsedK : undefined,
      phosphorusMgDl:
        parsedP !== undefined && Number.isFinite(parsedP) ? parsedP : undefined,
    });

    setRationaleNotes(suggestion.rationale);
    if (!targetsManuallyEdited) {
      setPotassiumMg(suggestion.potassiumMg);
      setPhosphorusMg(suggestion.phosphorusMg);
      setSodiumMg(suggestion.sodiumMg);
      setProteinG(suggestion.proteinG);
      setFluidMl(suggestion.fluidMl);
      setDefaultCadence(suggestion.defaultCadence);
    }
    setStep(3);
  };

  const toOptionalPositive = (raw: string): number | undefined => {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    const num = Number(trimmed);
    return Number.isFinite(num) && num > 0 ? num : undefined;
  };

  const handleFinishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const parsedWeight = Number(weightKg);
    const parsedDryWeight = Number(dryWeightKg);
    const parsedAge = Number(age);
    const parsedUrine = Number(residualUrineMl);

    const hasAnyBilanValue = Boolean(
      creatinineMgDl.trim() ||
        bunMgDl.trim() ||
        potassiumMeqL.trim() ||
        phosphorusMgDl.trim() ||
        calciumMgDl.trim() ||
        sodiumMeqL.trim() ||
        hemoglobinGDl.trim() ||
        albuminGDl.trim() ||
        bicarbonateMeqL.trim() ||
        pthPgMl.trim() ||
        hba1cPct.trim() ||
        egfr.trim(),
    );

    const payload: HdCareProfileInput = {
      displayName: displayName.trim() || currentAccount?.fullName || 'My Care Plan',
      modality,
      age:
        Number.isFinite(parsedAge) && parsedAge >= 1 && parsedAge <= 120
          ? Math.round(parsedAge)
          : undefined,
      weightKg:
        Number.isFinite(parsedWeight) && parsedWeight >= 20
          ? Math.round(parsedWeight * 10) / 10
          : undefined,
      bloodType,
      diabeticStatus,
      hypertension,
      residualUrineMl:
        Number.isFinite(parsedUrine) && parsedUrine >= 0
          ? Math.round(parsedUrine)
          : 0,
      schedule,
      accessType,
      dryWeightKg:
        Number.isFinite(parsedDryWeight) && parsedDryWeight >= 25
          ? Math.round(parsedDryWeight * 10) / 10
          : Number.isFinite(parsedWeight) && parsedWeight >= 25
            ? Math.round(parsedWeight * 10) / 10
            : 70,
      defaultCadence,
      potassiumMg,
      phosphorusMg,
      sodiumMg,
      proteinG,
      fluidMl,
      nephrologistName: nephrologistName.trim() || undefined,
      nephrologistClinic: nephrologistClinic.trim() || undefined,
      nephrologistPhone: nephrologistPhone.trim() || undefined,
      emergencyContactName: emergencyContactName.trim() || undefined,
      emergencyPhone: emergencyPhone.trim() || undefined,
      clinicianNote: clinicianNote.trim() || undefined,
      bilanLabs: hasAnyBilanValue
        ? {
            recordedDate: recordedDate || new Date().toISOString().slice(0, 10),
            creatinineMgDl: toOptionalPositive(creatinineMgDl),
            bunMgDl: toOptionalPositive(bunMgDl),
            potassiumMeqL: toOptionalPositive(potassiumMeqL),
            phosphorusMgDl: toOptionalPositive(phosphorusMgDl),
            calciumMgDl: toOptionalPositive(calciumMgDl),
            sodiumMeqL: toOptionalPositive(sodiumMeqL),
            hemoglobinGDl: toOptionalPositive(hemoglobinGDl),
            albuminGDl: toOptionalPositive(albuminGDl),
            bicarbonateMeqL: toOptionalPositive(bicarbonateMeqL),
            pthPgMl: toOptionalPositive(pthPgMl),
            hba1cPct: toOptionalPositive(hba1cPct),
            egfr: egfr.trim() || undefined,
            labNote: labNote.trim() || 'Baseline onboarding bilan',
          }
        : undefined,
      automationPreferences: {
        whatsappPhone: whatsappPhone.trim() || undefined,
        telegramChatId: telegramChatId.trim() || undefined,
        enableMedicationReminders,
        enableLabAlerts,
        enableDialysisCheckin: modality !== 'CKD' ? enableDialysisCheckin : false,
        enableDailyDigest,
      },
    };

    try {
      await createHdCareProfile(payload);
      closeOnboardingModal();
      navigateTo('dashboard');
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to save your care profile. Please review your fields.',
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-wizard-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs sm:p-6"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-[20px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] shadow-2xl">
        {/* Modal Header + Stepper */}
        <div className="border-b border-[var(--rc-divider-soft)] bg-[var(--rc-surface-elevated)] px-5 py-4 sm:px-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--rc-primary)]">
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Step {step} of 3 · Personalized Care Setup</span>
              </div>
              <h2
                id="onboarding-wizard-title"
                className="text-[20px] font-semibold leading-[1.25] text-[var(--rc-ink)] sm:text-[22px]"
              >
                {step === 1 && 'Patient Metrics & Dialysis Regimen'}
                {step === 2 && 'Baseline Bloodwork (Bilan) or AI Upload'}
                {step === 3 && 'Suggested Daily Targets, Contacts & Alerts'}
              </h2>
            </div>

            <button
              type="button"
              disabled={authBusy || extractingBilan}
              onClick={closeOnboardingModal}
              aria-label="Close onboarding setup"
              className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-[10px] border border-[var(--rc-hairline)] text-[var(--rc-body-muted)] transition-colors hover:bg-[var(--rc-surface-subtle)] hover:text-[var(--rc-ink)] disabled:opacity-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {(
              [
                { num: 1, label: '1. Body & Regimen' },
                { num: 2, label: '2. Labs / Bilan' },
                { num: 3, label: '3. Plan & Alerts' },
              ] as const
            ).map((item) => {
              const active = step === item.num;
              const completed = step > item.num;
              return (
                <div
                  key={item.num}
                  className={`rounded-[10px] border px-3 py-2 text-[12px] font-semibold transition-colors sm:text-[13px] ${
                    active
                      ? 'border-[var(--rc-primary)] bg-[var(--rc-primary-tint)] text-[var(--rc-primary)]'
                      : completed
                        ? 'border-[var(--rc-status-safe)] bg-[var(--rc-status-safe-bg)] text-[var(--rc-status-safe)]'
                        : 'border-[var(--rc-hairline)] bg-[var(--rc-canvas)] text-[var(--rc-text-subtle)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {completed && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                    <span>{item.label}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Scrollable Step Body */}
        <form onSubmit={handleFinishSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
            {step === 1 && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="ob-name"
                      className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                    >
                      Care Profile Name
                    </label>
                    <input
                      id="ob-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g., My Dialysis Profile"
                      maxLength={80}
                      className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ob-modality"
                      className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                    >
                      Care / Dialysis Modality
                    </label>
                    <select
                      id="ob-modality"
                      value={modality}
                      onChange={(e) =>
                        handleModalityChange(e.target.value as CareModality)
                      }
                      className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
                    >
                      <option value="HD">Hemodialysis (HD)</option>
                      <option value="PD">Peritoneal Dialysis (PD)</option>
                      <option value="CKD">Non-Dialysis CKD (Stage 3–5)</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="ob-schedule"
                      className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                    >
                      Treatment / Follow-up Schedule
                    </label>
                    <select
                      id="ob-schedule"
                      value={schedule}
                      onChange={(e) =>
                        setSchedule(
                          e.target.value as HdCareProfileInput['schedule'],
                        )
                      }
                      className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
                    >
                      {SCHEDULES_BY_MODALITY[modality].map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="ob-access"
                      className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                    >
                      Dialysis Access Type
                    </label>
                    <select
                      id="ob-access"
                      value={accessType}
                      onChange={(e) =>
                        setAccessType(
                          e.target.value as HdCareProfileInput['accessType'],
                        )
                      }
                      className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
                    >
                      {ACCESS_BY_MODALITY[modality].map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <label
                      htmlFor="ob-age"
                      className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                    >
                      Age (years)
                    </label>
                    <input
                      id="ob-age"
                      type="number"
                      min={1}
                      max={120}
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ob-weight"
                      className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                    >
                      Weight (kg)
                    </label>
                    <input
                      id="ob-weight"
                      type="number"
                      step="0.1"
                      min={20}
                      max={250}
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ob-dry-weight"
                      className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                    >
                      Dry Weight (kg)
                    </label>
                    <input
                      id="ob-dry-weight"
                      type="number"
                      step="0.1"
                      min={20}
                      max={250}
                      value={dryWeightKg}
                      onChange={(e) => setDryWeightKg(e.target.value)}
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ob-urine"
                      className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                    >
                      Urine Output (mL/d)
                    </label>
                    <input
                      id="ob-urine"
                      type="number"
                      min={0}
                      max={3500}
                      step={50}
                      value={residualUrineMl}
                      onChange={(e) => setResidualUrineMl(e.target.value)}
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="ob-bloodtype"
                      className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                    >
                      Blood Type
                    </label>
                    <select
                      id="ob-bloodtype"
                      value={bloodType}
                      onChange={(e) => setBloodType(e.target.value as BloodType)}
                      className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
                    >
                      {BLOOD_TYPES.map((bt) => (
                        <option key={bt} value={bt}>
                          {bt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="ob-diabetic"
                      className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                    >
                      Diabetes Status
                    </label>
                    <select
                      id="ob-diabetic"
                      value={diabeticStatus}
                      onChange={(e) =>
                        setDiabeticStatus(e.target.value as DiabeticStatus)
                      }
                      className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
                    >
                      {DIABETIC_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-3 rounded-[12px] border border-[var(--rc-divider-soft)] bg-[var(--rc-surface-subtle)] p-3.5">
                  <input
                    type="checkbox"
                    checked={hypertension}
                    onChange={(e) => setHypertension(e.target.checked)}
                    className="h-4 w-4 rounded border-[var(--rc-border-strong)] text-[var(--rc-primary)]"
                  />
                  <span className="text-[14px] font-medium text-[var(--rc-ink)]">
                    High Blood Pressure / Hypertension (uses a stricter 1,500 mg daily sodium recommendation)
                  </span>
                </label>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div className="rounded-[14px] border border-[var(--rc-primary)]/40 bg-[var(--rc-primary-tint)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-[15px] font-semibold text-[var(--rc-ink)]">
                        Upload Bilan PDF or Lab Photo for AI Auto-Fill
                      </p>
                      <p className="text-[13px] text-[var(--rc-body-muted)]">
                        Attach a lab report (PDF, JPG, PNG, WebP) and AI will populate Potassium, Phosphorus, Calcium, Creatinine, BUN, Hemoglobin, Albumin, HbA1c, and eGFR below.
                      </p>
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/pdf,image/*"
                      onChange={handleBilanFileSelected}
                      className="sr-only"
                    />
                    <button
                      type="button"
                      disabled={extractingBilan}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] disabled:opacity-60"
                    >
                      {extractingBilan ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <FileUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {extractingBilan ? 'Reading Bilan...' : 'Upload PDF / Photo'}
                      </span>
                    </button>
                  </div>

                  {bilanUploadStatus && (
                    <p
                      role="status"
                      className="mt-3 rounded-[10px] border border-[var(--rc-status-safe)] bg-[var(--rc-status-safe-bg)] px-3 py-2 text-[13px] font-medium text-[var(--rc-status-safe)]"
                    >
                      {bilanUploadStatus}
                    </p>
                  )}

                  {bilanUploadError && (
                    <p
                      role="alert"
                      className="mt-3 rounded-[10px] border border-[var(--rc-status-alert)] bg-[var(--rc-status-alert-bg)] px-3 py-2 text-[13px] font-medium text-[var(--rc-status-alert)]"
                    >
                      {bilanUploadError}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="ob-lab-date"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      Draw Date
                    </label>
                    <input
                      id="ob-lab-date"
                      type="date"
                      value={recordedDate}
                      onChange={(e) => setRecordedDate(e.target.value)}
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ob-k"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      Potassium (mEq/L)
                    </label>
                    <input
                      id="ob-k"
                      type="number"
                      step="0.1"
                      value={potassiumMeqL}
                      onChange={(e) => setPotassiumMeqL(e.target.value)}
                      placeholder="e.g. 4.8"
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ob-p"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      Phosphorus (mg/dL)
                    </label>
                    <input
                      id="ob-p"
                      type="number"
                      step="0.1"
                      value={phosphorusMgDl}
                      onChange={(e) => setPhosphorusMgDl(e.target.value)}
                      placeholder="e.g. 5.1"
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ob-ca"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      Calcium (mg/dL)
                    </label>
                    <input
                      id="ob-ca"
                      type="number"
                      step="0.1"
                      value={calciumMgDl}
                      onChange={(e) => setCalciumMgDl(e.target.value)}
                      placeholder="e.g. 9.0"
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ob-cr"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      Creatinine (mg/dL)
                    </label>
                    <input
                      id="ob-cr"
                      type="number"
                      step="0.1"
                      value={creatinineMgDl}
                      onChange={(e) => setCreatinineMgDl(e.target.value)}
                      placeholder="e.g. 7.4"
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ob-bun"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      BUN / Urea (mg/dL)
                    </label>
                    <input
                      id="ob-bun"
                      type="number"
                      step="1"
                      value={bunMgDl}
                      onChange={(e) => setBunMgDl(e.target.value)}
                      placeholder="e.g. 54"
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ob-na"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      Sodium (mEq/L)
                    </label>
                    <input
                      id="ob-na"
                      type="number"
                      step="1"
                      value={sodiumMeqL}
                      onChange={(e) => setSodiumMeqL(e.target.value)}
                      placeholder="e.g. 138"
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ob-hb"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      Hemoglobin (g/dL)
                    </label>
                    <input
                      id="ob-hb"
                      type="number"
                      step="0.1"
                      value={hemoglobinGDl}
                      onChange={(e) => setHemoglobinGDl(e.target.value)}
                      placeholder="e.g. 11.2"
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ob-alb"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      Albumin (g/dL)
                    </label>
                    <input
                      id="ob-alb"
                      type="number"
                      step="0.1"
                      value={albuminGDl}
                      onChange={(e) => setAlbuminGDl(e.target.value)}
                      placeholder="e.g. 3.8"
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ob-bicarb"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      Bicarbonate (mEq/L)
                    </label>
                    <input
                      id="ob-bicarb"
                      type="number"
                      step="0.5"
                      value={bicarbonateMeqL}
                      onChange={(e) => setBicarbonateMeqL(e.target.value)}
                      placeholder="e.g. 22"
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ob-pth"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      PTH (pg/mL)
                    </label>
                    <input
                      id="ob-pth"
                      type="number"
                      step="1"
                      value={pthPgMl}
                      onChange={(e) => setPthPgMl(e.target.value)}
                      placeholder="e.g. 240"
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ob-hba1c"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      HbA1c (%)
                    </label>
                    <input
                      id="ob-hba1c"
                      type="number"
                      step="0.1"
                      value={hba1cPct}
                      onChange={(e) => setHba1cPct(e.target.value)}
                      placeholder="e.g. 6.4"
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="ob-egfr"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      eGFR (mL/min/1.73m²)
                    </label>
                    <input
                      id="ob-egfr"
                      type="text"
                      value={egfr}
                      onChange={(e) => setEgfr(e.target.value)}
                      placeholder="e.g. 14 or < 15"
                      maxLength={24}
                      className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ob-lab-note"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      Lab Summary Note (optional)
                    </label>
                    <input
                      id="ob-lab-note"
                      type="text"
                      value={labNote}
                      onChange={(e) => setLabNote(e.target.value)}
                      placeholder="e.g. Pre-session outpatient bilan"
                      maxLength={200}
                      className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                {rationaleNotes.length > 0 && (
                  <div className="rounded-[12px] border border-[var(--rc-divider-soft)] bg-[var(--rc-surface-subtle)] p-3.5 text-[13px] text-[var(--rc-body-muted)]">
                    <p className="mb-1 flex items-center gap-1.5 font-semibold text-[var(--rc-ink)]">
                      <HeartPulse className="h-4 w-4 text-[var(--rc-primary)]" aria-hidden="true" />
                      <span>Suggested targets derived from your Step 1 &amp; Step 2 inputs (editable):</span>
                    </p>
                    <ul className="list-disc space-y-0.5 ps-5">
                      {rationaleNotes.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="ob-target-k"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      Potassium Cap (mg)
                    </label>
                    <input
                      id="ob-target-k"
                      type="number"
                      min={800}
                      max={5000}
                      value={potassiumMg}
                      onChange={(e) => {
                        setTargetsManuallyEdited(true);
                        setPotassiumMg(Number(e.target.value));
                      }}
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ob-target-p"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      Phosphorus Cap (mg)
                    </label>
                    <input
                      id="ob-target-p"
                      type="number"
                      min={400}
                      max={2500}
                      value={phosphorusMg}
                      onChange={(e) => {
                        setTargetsManuallyEdited(true);
                        setPhosphorusMg(Number(e.target.value));
                      }}
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ob-target-na"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      Sodium Cap (mg)
                    </label>
                    <input
                      id="ob-target-na"
                      type="number"
                      min={800}
                      max={4500}
                      value={sodiumMg}
                      onChange={(e) => {
                        setTargetsManuallyEdited(true);
                        setSodiumMg(Number(e.target.value));
                      }}
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ob-target-pro"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      Protein Target (g)
                    </label>
                    <input
                      id="ob-target-pro"
                      type="number"
                      min={30}
                      max={180}
                      value={proteinG}
                      onChange={(e) => {
                        setTargetsManuallyEdited(true);
                        setProteinG(Number(e.target.value));
                      }}
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ob-target-fluid"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      Fluid Allowance (mL)
                    </label>
                    <input
                      id="ob-target-fluid"
                      type="number"
                      min={400}
                      max={3500}
                      value={fluidMl}
                      onChange={(e) => {
                        setTargetsManuallyEdited(true);
                        setFluidMl(Number(e.target.value));
                      }}
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ob-cadence"
                      className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                    >
                      Default Day View
                    </label>
                    <select
                      id="ob-cadence"
                      value={defaultCadence}
                      onChange={(e) =>
                        setDefaultCadence(e.target.value as DayCadence)
                      }
                      className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    >
                      {modality === 'HD' && (
                        <>
                          <option value="dialysis_day">Dialysis Day</option>
                          <option value="non_dialysis_day">Non-Dialysis Day</option>
                        </>
                      )}
                      {modality === 'PD' && (
                        <option value="daily_pd">Daily PD Regimen</option>
                      )}
                      {modality === 'CKD' && (
                        <option value="standard_ckd">Standard CKD Plan</option>
                      )}
                    </select>
                  </div>
                </div>

                {/* Care Team & Emergency Contacts */}
                <div className="space-y-3 border-t border-[var(--rc-divider-soft)] pt-4">
                  <p className="text-[14px] font-semibold text-[var(--rc-ink)]">
                    Nephrologist &amp; Emergency Contacts (optional)
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <input
                      type="text"
                      value={nephrologistName}
                      onChange={(e) => setNephrologistName(e.target.value)}
                      placeholder="Nephrologist name"
                      maxLength={80}
                      className="min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                    <input
                      type="text"
                      value={nephrologistClinic}
                      onChange={(e) => setNephrologistClinic(e.target.value)}
                      placeholder="Dialysis clinic / office"
                      maxLength={80}
                      className="min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                    <input
                      type="tel"
                      value={nephrologistPhone}
                      onChange={(e) => setNephrologistPhone(e.target.value)}
                      placeholder="Clinic phone"
                      maxLength={30}
                      className="min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={emergencyContactName}
                      onChange={(e) => setEmergencyContactName(e.target.value)}
                      placeholder="Emergency contact name"
                      maxLength={80}
                      className="min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                    <input
                      type="tel"
                      value={emergencyPhone}
                      onChange={(e) => setEmergencyPhone(e.target.value)}
                      placeholder="Emergency contact phone"
                      maxLength={30}
                      className="min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>
                  <input
                    type="text"
                    value={clinicianNote}
                    onChange={(e) => setClinicianNote(e.target.value)}
                    placeholder="Personal clinic instructions (optional)"
                    maxLength={240}
                    className="min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                  />
                </div>

                {/* Messaging & Automations */}
                <div className="space-y-3 border-t border-[var(--rc-divider-soft)] pt-4">
                  <p className="flex items-center gap-2 text-[14px] font-semibold text-[var(--rc-ink)]">
                    <BellRing className="h-4 w-4 text-[var(--rc-primary)]" aria-hidden="true" />
                    <span>WhatsApp, Telegram &amp; Care Automations (optional)</span>
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="ob-whatsapp"
                        className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                      >
                        WhatsApp Phone (E.164 format)
                      </label>
                      <input
                        id="ob-whatsapp"
                        type="tel"
                        value={whatsappPhone}
                        onChange={(e) => setWhatsappPhone(e.target.value)}
                        placeholder="+15551234567"
                        maxLength={30}
                        className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="ob-telegram"
                        className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                      >
                        Telegram Chat ID (or pair later in Automations)
                      </label>
                      <input
                        id="ob-telegram"
                        type="text"
                        value={telegramChatId}
                        onChange={(e) => setTelegramChatId(e.target.value)}
                        placeholder="e.g. 123456789"
                        maxLength={40}
                        className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[var(--rc-ink)]">
                      <input
                        type="checkbox"
                        checked={enableMedicationReminders}
                        onChange={(e) => setEnableMedicationReminders(e.target.checked)}
                        className="h-4 w-4 rounded border-[var(--rc-border-strong)] text-[var(--rc-primary)]"
                      />
                      <span>Scheduled medication reminders</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[var(--rc-ink)]">
                      <input
                        type="checkbox"
                        checked={enableLabAlerts}
                        onChange={(e) => setEnableLabAlerts(e.target.checked)}
                        className="h-4 w-4 rounded border-[var(--rc-border-strong)] text-[var(--rc-primary)]"
                      />
                      <span>High potassium / phosphorus alerts</span>
                    </label>
                    {modality !== 'CKD' && (
                      <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[var(--rc-ink)]">
                        <input
                          type="checkbox"
                          checked={enableDialysisCheckin}
                          onChange={(e) => setEnableDialysisCheckin(e.target.checked)}
                          className="h-4 w-4 rounded border-[var(--rc-border-strong)] text-[var(--rc-primary)]"
                        />
                        <span>Morning dialysis check-in prompt</span>
                      </label>
                    )}
                    <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[var(--rc-ink)]">
                      <input
                        type="checkbox"
                        checked={enableDailyDigest}
                        onChange={(e) => setEnableDailyDigest(e.target.checked)}
                        className="h-4 w-4 rounded border-[var(--rc-border-strong)] text-[var(--rc-primary)]"
                      />
                      <span>Evening daily nutrition &amp; fluid summary</span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {submitError && (
              <p
                role="alert"
                className="rounded-[10px] border border-[var(--rc-status-alert)] bg-[var(--rc-status-alert-bg)] px-4 py-3 text-[14px] font-medium text-[var(--rc-status-alert)]"
              >
                {submitError}
              </p>
            )}
          </div>

          {/* Modal Footer Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--rc-divider-soft)] bg-[var(--rc-surface-elevated)] px-5 py-4 sm:px-6">
            <div>
              {step > 1 ? (
                <button
                  type="button"
                  disabled={authBusy || extractingBilan}
                  onClick={() => setStep((prev) => (prev === 3 ? 2 : 1))}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)] disabled:opacity-50"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                  <span>Back</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={closeOnboardingModal}
                  className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-[12px] px-3 py-2 text-[14px] font-semibold text-[var(--rc-body-muted)] transition-colors hover:text-[var(--rc-ink)]"
                >
                  Skip for now
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              {step === 1 && (
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2 text-[14px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)]"
                >
                  <span>Continue to Step 2</span>
                  <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                </button>
              )}

              {step === 2 && (
                <button
                  type="button"
                  disabled={extractingBilan}
                  onClick={advanceToStep3}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2 text-[14px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] disabled:opacity-60"
                >
                  <span>Review Suggested Plan</span>
                  <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                </button>
              )}

              {step === 3 && (
                <button
                  type="submit"
                  disabled={authBusy}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2 text-[14px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] disabled:opacity-60"
                >
                  <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{authBusy ? 'Saving Care Profile...' : 'Save & Open My Plan'}</span>
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
