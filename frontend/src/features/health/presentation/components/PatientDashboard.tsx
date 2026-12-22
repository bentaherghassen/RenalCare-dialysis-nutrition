import React, { useState } from 'react';
import { FileDown } from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { RENAL_COPY } from '../../../../data/renalCopy';
import { ModalityBadge } from '../../../../shared/components/ModalityBadge';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';
import { DailyLogEntry, PatientProfile } from '../../../auth/domain/types';
import { useRenalBudget } from '../hooks/useRenalBudget';
import { exportVisitReportPdf } from '../utils/exportVisitReportPdf';

interface PatientDashboardProps {
  profile?: PatientProfile;
  latestWeightEntry?: DailyLogEntry;
  onOpenSummary?: () => void;
  onSwitchProfile?: () => void;
}

export const PatientDashboard: React.FC<PatientDashboardProps> = ({
  profile: profileProp,
  latestWeightEntry: weightProp,
  onOpenSummary,
  onSwitchProfile,
}) => {
  const {
    navigateTo,
    activeProfileMedications,
    activeProfileClinicalNotes,
  } = useCareContext();
  const {
    activeProfile,
    activeCadence,
    activeProfileLogs,
    nutrientStatuses,
    latestWeightEntry: contextWeight,
  } = useRenalBudget();
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);

  const profile = profileProp ?? activeProfile;
  const latestWeight = weightProp ?? contextWeight;
  const { renalFunction } = profile;

  const weightDelta =
    latestWeight?.weightKg != null && profile.dryWeightKg != null
      ? latestWeight.weightKg - profile.dryWeightKg
      : null;

  const handleOpenSummary = onOpenSummary ?? (() => navigateTo('care-summary'));
  const handleSwitchProfile = onSwitchProfile ?? (() => navigateTo('profile'));
  const handleExportPdf = () => {
    const filename = exportVisitReportPdf({
      profile,
      cadenceLabel: RENAL_COPY.dashboard.cadenceOptions[activeCadence],
      nutrientStatuses,
      logs: activeProfileLogs,
      medications: activeProfileMedications,
      clinicalNotes: activeProfileClinicalNotes,
      latestWeightEntry: latestWeight,
    });
    setPdfNotice(`Exported ${filename}`);
    setTimeout(() => setPdfNotice(null), 3500);
  };

  return (
    <section
      aria-label="Patient renal function and dialysis status"
      className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6"
    >
      {/* Top Row: Patient Identity, Modality Status, and Overall Status */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[22px] font-semibold leading-[1.3] tracking-[-0.015em] text-[var(--rc-ink)]">
              {profile.displayName}
            </h2>
            <ModalityBadge
              modality={profile.modality}
              label={profile.modalityLabel}
            />
          </div>
          <p className="text-[15px] text-[var(--rc-body-muted)]">
            {renalFunction.dialysisStatusLabel}
            <span aria-hidden="true"> · </span>
            <span>{renalFunction.nextSessionOrReview}</span>
          </p>
        </div>

        <StatusIndicator
          status={renalFunction.status}
          label={renalFunction.statusText}
        />
      </div>

      {/* Primary Renal Function & Health Metrics Grid */}
      <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-4 border-t border-[var(--rc-divider-soft)] pt-5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
            Current Renal Function (eGFR)
          </dt>
          <dd className="tabular-nums-strict mt-1 text-[24px] font-semibold leading-[1.2] text-[var(--rc-ink)]">
            {renalFunction.eGFR}{' '}
            <span className="text-[14px] font-normal text-[var(--rc-body-muted)]">
              {renalFunction.eGFRUnit}
            </span>
          </dd>
          <p className="mt-1 text-[14px] text-[var(--rc-body-muted)]">
            {renalFunction.stageOrStatus}
          </p>
        </div>

        <div>
          <dt className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
            {renalFunction.adequacyLabel}
          </dt>
          <dd className="tabular-nums-strict mt-1 text-[24px] font-semibold leading-[1.2] text-[var(--rc-ink)]">
            {renalFunction.adequacyValue}
          </dd>
          <p className="mt-1 text-[14px] text-[var(--rc-body-muted)]">
            {profile.regimenSummary}
          </p>
        </div>

        <div>
          <dt className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
            Residual Urine &amp; BP
          </dt>
          <dd className="tabular-nums-strict mt-1 text-[24px] font-semibold leading-[1.2] text-[var(--rc-ink)]">
            {renalFunction.residualUrineOutput}
          </dd>
          <p className="tabular-nums-strict mt-1 text-[14px] text-[var(--rc-body-muted)]">
            BP: {renalFunction.bloodPressure}
          </p>
        </div>

        <div>
          <dt className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
            Weight vs. Dry Target
          </dt>
          <dd className="tabular-nums-strict mt-1 text-[24px] font-semibold leading-[1.2] text-[var(--rc-ink)]">
            {latestWeight?.weightKg != null
              ? `${latestWeight.weightKg.toFixed(1)} kg`
              : profile.dryWeightKg != null
                ? `${profile.dryWeightKg.toFixed(1)} kg`
                : 'N/A'}
          </dd>
          <p className="tabular-nums-strict mt-1 text-[14px] text-[var(--rc-body-muted)]">
            {profile.dryWeightKg != null
              ? weightDelta != null
                ? `Target ${profile.dryWeightKg.toFixed(1)} kg (${weightDelta >= 0 ? '+' : ''}${weightDelta.toFixed(1)} kg)`
                : `Target dry weight: ${profile.dryWeightKg.toFixed(1)} kg`
              : 'No dry weight set'}
          </p>
        </div>
      </dl>

      {/* Lab Snapshot Strip */}
      <div className="mt-5 border-t border-[var(--rc-divider-soft)] pt-5">
        <h3 className="text-[16px] font-semibold text-[var(--rc-ink)]">
          Recent Renal Lab Markers (Sample)
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {profile.labSnapshots.map((lab) => (
            <div
              key={lab.id}
              className="flex items-start justify-between gap-3 border-b border-[var(--rc-divider-soft)] pb-3 sm:border-b-0 sm:pb-0"
            >
              <div>
                <p className="text-[14px] font-semibold text-[var(--rc-ink)]">
                  {lab.label}
                </p>
                <p className="tabular-nums-strict mt-0.5 text-[18px] font-semibold text-[var(--rc-ink)]">
                  {lab.value}{' '}
                  <span className="text-[13px] font-normal text-[var(--rc-body-muted)]">
                    {lab.unit}
                  </span>
                </p>
                <p className="tabular-nums-strict text-[13px] text-[var(--rc-text-subtle)]">
                  Ref {lab.referenceRange} · {lab.recordedDate}
                </p>
              </div>
              <StatusIndicator status={lab.status} />
            </div>
          ))}
        </div>
      </div>

      {/* Care Note & Quick Actions */}
      <div className="mt-5 flex flex-col justify-between gap-4 border-t border-[var(--rc-divider-soft)] pt-4 lg:flex-row lg:items-center">
        <p className="max-w-[72ch] text-[14px] leading-[1.45] text-[var(--rc-body-muted)]">
          <strong className="font-semibold text-[var(--rc-ink)]">
            {profile.careTeamContact}:
          </strong>{' '}
          {profile.clinicianNote}
        </p>

        <div className="no-print flex shrink-0 flex-wrap items-center gap-3">
          {pdfNotice && (
            <span
              role="status"
              className="text-[13px] font-semibold text-[var(--rc-status-safe)]"
            >
              {pdfNotice}
            </span>
          )}
          <button
            type="button"
            onClick={handleSwitchProfile}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] px-4 py-2 text-[15px] font-semibold text-[var(--rc-primary)] transition-colors hover:bg-[var(--rc-primary-tint)]"
          >
            Switch Patient
          </button>
          <button
            type="button"
            onClick={handleOpenSummary}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-4 py-2 text-[15px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)]"
          >
            Open Summary &amp; Trends
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-4 py-2 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)]"
          >
            <FileDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>
    </section>
  );
};
