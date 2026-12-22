import React, { useState } from 'react';
import { Save, X } from 'lucide-react';
import {
  BloodType,
  CareModality,
  DiabeticStatus,
  HdCareProfileInput,
  PatientProfile,
  PatientQuickContacts,
} from '../../domain/types';

interface EditCareProfileModalProps {
  profile: PatientProfile;
  quickContacts?: PatientQuickContacts;
  busy: boolean;
  onClose: () => void;
  onSave: (profileId: string, input: Partial<HdCareProfileInput>) => Promise<PatientProfile>;
}

const BLOOD_TYPES: BloodType[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'];
const DIABETIC_OPTIONS: DiabeticStatus[] = ['No', 'Type 1', 'Type 2', 'Prediabetes'];

function inferScheduleFromLabel(
  modality: CareModality,
  modalityLabel: string,
): HdCareProfileInput['schedule'] {
  if (modalityLabel.includes('Tue / Thu / Sat')) return 'Tue / Thu / Sat';
  if (modalityLabel.includes('Nocturnal')) return 'Nocturnal HD · 3x/wk';
  if (modalityLabel.includes('Home HD')) return 'Home HD · 4-5x/wk';
  if (modality === 'PD' || modalityLabel.includes('APD')) return 'Daily APD / CAPD';
  if (modality === 'CKD' || modalityLabel.includes('Non-Dialysis')) {
    return 'Non-Dialysis CKD Follow-up';
  }
  return 'Mon / Wed / Fri';
}

export const EditCareProfileModal: React.FC<EditCareProfileModalProps> = ({
  profile,
  quickContacts,
  busy,
  onClose,
  onSave,
}) => {
  const defaultTargets =
    profile.targetsByCadence[profile.defaultCadence] ??
    Object.values(profile.targetsByCadence)[0];

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [modality, setModality] = useState<CareModality>(profile.modality);
  const [schedule, setSchedule] = useState<HdCareProfileInput['schedule']>(() =>
    inferScheduleFromLabel(profile.modality, profile.modalityLabel),
  );
  const [accessType, setAccessType] = useState<HdCareProfileInput['accessType']>(
    (profile.demographics?.vascularAccess as HdCareProfileInput['accessType']) ||
      (profile.modality === 'PD'
        ? 'PD Peritoneal Catheter'
        : profile.modality === 'CKD'
          ? 'No Dialysis Access'
          : 'AV Fistula'),
  );
  const [age, setAge] = useState(
    profile.demographics?.age !== undefined ? String(profile.demographics.age) : '',
  );
  const [weightKg, setWeightKg] = useState(
    profile.demographics?.weightKg !== undefined
      ? String(profile.demographics.weightKg)
      : profile.dryWeightKg !== null
        ? String(profile.dryWeightKg)
        : '70',
  );
  const [dryWeightKg, setDryWeightKg] = useState(
    profile.dryWeightKg !== null ? String(profile.dryWeightKg) : '70',
  );
  const [bloodType, setBloodType] = useState<BloodType>(
    profile.demographics?.bloodType ?? 'Unknown',
  );
  const [diabeticStatus, setDiabeticStatus] = useState<DiabeticStatus>(
    profile.demographics?.diabeticStatus ?? 'No',
  );
  const [hypertension, setHypertension] = useState(
    Boolean(profile.demographics?.hypertension),
  );
  const [residualUrineMl, setResidualUrineMl] = useState(
    profile.demographics?.residualUrineMl !== undefined
      ? String(profile.demographics.residualUrineMl)
      : '',
  );

  const [potassiumMg, setPotassiumMg] = useState(
    String(defaultTargets?.potassium.dailyLimit ?? 2200),
  );
  const [phosphorusMg, setPhosphorusMg] = useState(
    String(defaultTargets?.phosphorus.dailyLimit ?? 900),
  );
  const [sodiumMg, setSodiumMg] = useState(
    String(defaultTargets?.sodium.dailyLimit ?? 2000),
  );
  const [proteinG, setProteinG] = useState(
    String(defaultTargets?.protein.dailyLimit ?? 80),
  );
  const [fluidMl, setFluidMl] = useState(
    String(defaultTargets?.fluid.dailyLimit ?? 1100),
  );

  const [nephrologistName, setNephrologistName] = useState(
    quickContacts?.nephrologistName ?? '',
  );
  const [nephrologistClinic, setNephrologistClinic] = useState(
    quickContacts?.nephrologistClinic ?? '',
  );
  const [nephrologistPhone, setNephrologistPhone] = useState(
    quickContacts?.nephrologistPhone ?? '',
  );
  const [emergencyContactName, setEmergencyContactName] = useState(
    quickContacts?.emergencyContactName ?? '',
  );
  const [emergencyPhone, setEmergencyPhone] = useState(
    quickContacts?.emergencyPhone ?? '',
  );
  const [clinicianNote, setClinicianNote] = useState(profile.clinicianNote);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleModalityChange = (nextModality: CareModality) => {
    setModality(nextModality);
    if (nextModality === 'PD') {
      setSchedule('Daily APD / CAPD');
      setAccessType('PD Peritoneal Catheter');
    } else if (nextModality === 'CKD') {
      setSchedule('Non-Dialysis CKD Follow-up');
      setAccessType('No Dialysis Access');
    } else {
      setSchedule('Mon / Wed / Fri');
      setAccessType('AV Fistula');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (displayName.trim().length < 2) {
      setErrorMsg('Profile display name must be at least 2 characters.');
      return;
    }

    try {
      await onSave(profile.id, {
        displayName: displayName.trim(),
        modality,
        schedule,
        accessType,
        age: age.trim() ? Number(age) : undefined,
        weightKg: weightKg.trim() ? Number(weightKg) : undefined,
        dryWeightKg: dryWeightKg.trim() ? Number(dryWeightKg) : undefined,
        bloodType,
        diabeticStatus,
        hypertension,
        residualUrineMl: residualUrineMl.trim() ? Number(residualUrineMl) : undefined,
        potassiumMg: Number(potassiumMg),
        phosphorusMg: Number(phosphorusMg),
        sodiumMg: Number(sodiumMg),
        proteinG: Number(proteinG),
        fluidMl: Number(fluidMl),
        nephrologistName: nephrologistName.trim(),
        nephrologistClinic: nephrologistClinic.trim(),
        nephrologistPhone: nephrologistPhone.trim(),
        emergencyContactName: emergencyContactName.trim(),
        emergencyPhone: emergencyPhone.trim(),
        clinicianNote: clinicianNote.trim(),
      });
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save care profile changes.',
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-profile-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--rc-divider-soft)] pb-4">
          <div>
            <h2
              id="edit-profile-modal-title"
              className="text-[20px] font-semibold text-[var(--rc-ink)]"
            >
              Edit Care Profile: {profile.displayName}
            </h2>
            <p className="mt-0.5 text-[14px] text-[var(--rc-body-muted)]">
              Update demographics, dialysis schedule, nutrient allowances, and clinical contacts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close care profile editor"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--rc-hairline)] text-[var(--rc-body-muted)] hover:bg-[var(--rc-surface-subtle)] hover:text-[var(--rc-ink)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {errorMsg && (
            <p
              role="alert"
              className="rounded-[12px] border border-[var(--rc-status-alert)] bg-[var(--rc-status-alert-bg)] px-4 py-3 text-[14px] font-medium text-[var(--rc-status-alert)]"
            >
              {errorMsg}
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-prof-name"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                Care Profile Name
              </label>
              <input
                id="edit-prof-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-prof-modality"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                Renal Modality
              </label>
              <select
                id="edit-prof-modality"
                value={modality}
                onChange={(e) => handleModalityChange(e.target.value as CareModality)}
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
              >
                <option value="HD">Hemodialysis (HD)</option>
                <option value="PD">Peritoneal Dialysis (PD)</option>
                <option value="CKD">Non-Dialysis CKD</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-prof-schedule"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                Dialysis / Follow-Up Schedule
              </label>
              <select
                id="edit-prof-schedule"
                value={schedule}
                onChange={(e) =>
                  setSchedule(e.target.value as HdCareProfileInput['schedule'])
                }
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
              >
                <option value="Mon / Wed / Fri">Mon / Wed / Fri</option>
                <option value="Tue / Thu / Sat">Tue / Thu / Sat</option>
                <option value="Nocturnal HD · 3x/wk">Nocturnal HD · 3x/wk</option>
                <option value="Home HD · 4-5x/wk">Home HD · 4-5x/wk</option>
                <option value="Daily APD / CAPD">Daily APD / CAPD</option>
                <option value="Non-Dialysis CKD Follow-up">Non-Dialysis CKD Follow-up</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-prof-access"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                Access Type
              </label>
              <select
                id="edit-prof-access"
                value={accessType}
                onChange={(e) =>
                  setAccessType(e.target.value as HdCareProfileInput['accessType'])
                }
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
              >
                <option value="AV Fistula">AV Fistula</option>
                <option value="AV Graft">AV Graft</option>
                <option value="Tunneled Catheter">Tunneled Catheter</option>
                <option value="PD Peritoneal Catheter">PD Peritoneal Catheter</option>
                <option value="No Dialysis Access">No Dialysis Access</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-[var(--rc-divider-soft)] pt-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="edit-prof-age"
                className="block text-[13px] font-semibold text-[var(--rc-ink)]"
              >
                Age
              </label>
              <input
                id="edit-prof-age"
                type="number"
                min={1}
                max={120}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="tabular-nums-strict mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="edit-prof-weight"
                className="block text-[13px] font-semibold text-[var(--rc-ink)]"
              >
                Current Weight (kg)
              </label>
              <input
                id="edit-prof-weight"
                type="number"
                step="0.1"
                min={20}
                max={300}
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="tabular-nums-strict mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="edit-prof-dry-weight"
                className="block text-[13px] font-semibold text-[var(--rc-ink)]"
              >
                Target Dry Weight (kg)
              </label>
              <input
                id="edit-prof-dry-weight"
                type="number"
                step="0.1"
                min={25}
                max={250}
                value={dryWeightKg}
                onChange={(e) => setDryWeightKg(e.target.value)}
                className="tabular-nums-strict mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-prof-blood"
                className="block text-[13px] font-semibold text-[var(--rc-ink)]"
              >
                Blood Type
              </label>
              <select
                id="edit-prof-blood"
                value={bloodType}
                onChange={(e) => setBloodType(e.target.value as BloodType)}
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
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
                htmlFor="edit-prof-diabetic"
                className="block text-[13px] font-semibold text-[var(--rc-ink)]"
              >
                Diabetic Status
              </label>
              <select
                id="edit-prof-diabetic"
                value={diabeticStatus}
                onChange={(e) => setDiabeticStatus(e.target.value as DiabeticStatus)}
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
              >
                {DIABETIC_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-prof-urine"
                className="block text-[13px] font-semibold text-[var(--rc-ink)]"
              >
                Residual Urine (mL/24h)
              </label>
              <input
                id="edit-prof-urine"
                type="number"
                min={0}
                max={5000}
                value={residualUrineMl}
                onChange={(e) => setResidualUrineMl(e.target.value)}
                className="tabular-nums-strict mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[15px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-[14px] font-medium text-[var(--rc-ink)]">
            <input
              type="checkbox"
              checked={hypertension}
              onChange={(e) => setHypertension(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--rc-border-strong)] text-[var(--rc-primary)]"
            />
            <span>Hypertension tracked in care plan</span>
          </label>

          <div className="border-t border-[var(--rc-divider-soft)] pt-4">
            <h3 className="mb-3 text-[14px] font-semibold text-[var(--rc-ink)]">
              Daily Nutrient Limits
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div>
                <label
                  htmlFor="edit-lim-k"
                  className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                >
                  Potassium (mg)
                </label>
                <input
                  id="edit-lim-k"
                  type="number"
                  min={800}
                  max={5000}
                  value={potassiumMg}
                  onChange={(e) => setPotassiumMg(e.target.value)}
                  className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[15px] text-[var(--rc-ink)]"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-lim-p"
                  className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                >
                  Phosphorus (mg)
                </label>
                <input
                  id="edit-lim-p"
                  type="number"
                  min={400}
                  max={2500}
                  value={phosphorusMg}
                  onChange={(e) => setPhosphorusMg(e.target.value)}
                  className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[15px] text-[var(--rc-ink)]"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-lim-na"
                  className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                >
                  Sodium (mg)
                </label>
                <input
                  id="edit-lim-na"
                  type="number"
                  min={800}
                  max={4500}
                  value={sodiumMg}
                  onChange={(e) => setSodiumMg(e.target.value)}
                  className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[15px] text-[var(--rc-ink)]"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-lim-pro"
                  className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                >
                  Protein (g)
                </label>
                <input
                  id="edit-lim-pro"
                  type="number"
                  min={30}
                  max={180}
                  value={proteinG}
                  onChange={(e) => setProteinG(e.target.value)}
                  className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[15px] text-[var(--rc-ink)]"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-lim-fl"
                  className="block text-[12px] font-semibold text-[var(--rc-text-subtle)]"
                >
                  Fluid (mL)
                </label>
                <input
                  id="edit-lim-fl"
                  type="number"
                  min={400}
                  max={4000}
                  value={fluidMl}
                  onChange={(e) => setFluidMl(e.target.value)}
                  className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[15px] text-[var(--rc-ink)]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-[var(--rc-divider-soft)] pt-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-neph-name"
                className="block text-[13px] font-semibold text-[var(--rc-ink)]"
              >
                Nephrologist Name
              </label>
              <input
                id="edit-neph-name"
                type="text"
                maxLength={80}
                value={nephrologistName}
                onChange={(e) => setNephrologistName(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
              />
            </div>
            <div>
              <label
                htmlFor="edit-neph-clinic"
                className="block text-[13px] font-semibold text-[var(--rc-ink)]"
              >
                Clinic / Dialysis Center
              </label>
              <input
                id="edit-neph-clinic"
                type="text"
                maxLength={80}
                value={nephrologistClinic}
                onChange={(e) => setNephrologistClinic(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
              />
            </div>
            <div>
              <label
                htmlFor="edit-neph-phone"
                className="block text-[13px] font-semibold text-[var(--rc-ink)]"
              >
                Clinic Phone
              </label>
              <input
                id="edit-neph-phone"
                type="tel"
                maxLength={30}
                value={nephrologistPhone}
                onChange={(e) => setNephrologistPhone(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
              />
            </div>
            <div>
              <label
                htmlFor="edit-emerg-phone"
                className="block text-[13px] font-semibold text-[var(--rc-ink)]"
              >
                Emergency Contact &amp; Phone
              </label>
              <div className="mt-1 grid grid-cols-2 gap-2">
                <input
                  type="text"
                  maxLength={80}
                  value={emergencyContactName}
                  onChange={(e) => setEmergencyContactName(e.target.value)}
                  placeholder="Contact name"
                  aria-label="Emergency contact name"
                  className="min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                />
                <input
                  type="tel"
                  maxLength={30}
                  value={emergencyPhone}
                  onChange={(e) => setEmergencyPhone(e.target.value)}
                  placeholder="Phone"
                  aria-label="Emergency contact phone"
                  className="min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)]"
                />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-clinician-note"
              className="block text-[13px] font-semibold text-[var(--rc-ink)]"
            >
              Clinician / Care Plan Note
            </label>
            <textarea
              id="edit-clinician-note"
              rows={2}
              maxLength={360}
              value={clinicianNote}
              onChange={(e) => setClinicianNote(e.target.value)}
              className="mt-1 w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] p-3 text-[14px] text-[var(--rc-ink)] focus:border-[var(--rc-primary)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--rc-divider-soft)] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-5 py-2.5 text-[14px] font-semibold text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] bg-[var(--rc-primary)] px-5 py-2.5 text-[14px] font-semibold text-[var(--rc-on-primary)] hover:bg-[var(--rc-primary-hover)] disabled:opacity-60"
            >
              <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{busy ? 'Saving...' : 'Save Profile Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
