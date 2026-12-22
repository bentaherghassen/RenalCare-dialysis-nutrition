import React, { useMemo, useState } from 'react';
import { Check, Copy, FileDown, Printer } from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { renalDataService } from '../../../../core/network/renalDataService';
import { RENAL_COPY } from '../../../../data/renalCopy';
import { ModalityBadge } from '../../../../shared/components/ModalityBadge';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';
import { DailyLogEntry, PatientProfile } from '../../../auth/domain/types';
import { buildSixMonthClinicalSummary } from '../../domain/clinicalSummary6M';
import { NutrientBudgetStatus } from '../hooks/useRenalBudget';
import {
  exportSixMonthClinicalSummaryPdf,
  exportVisitReportPdf,
} from '../utils/exportVisitReportPdf';

interface CareTeamSummaryReportProps {
  profile: PatientProfile;
  cadenceLabel: string;
  nutrientStatuses: NutrientBudgetStatus[];
  latestWeightEntry?: DailyLogEntry;
}

type ReportScope = 'visit' | 'clinical_6m';

export const CareTeamSummaryReport: React.FC<CareTeamSummaryReportProps> = ({
  profile,
  cadenceLabel,
  nutrientStatuses,
  latestWeightEntry,
}) => {
  const {
    activeProfileLogs,
    activeProfileMedications,
    activeProfileClinicalNotes,
    activeProfileMonthlyLabs,
    activeProfileQuickContacts,
  } = useCareContext();

  const [reportScope, setReportScope] = useState<ReportScope>('visit');
  const [copied, setCopied] = useState(false);
  const [exportedFile, setExportedFile] = useState<string | null>(null);

  const adherenceHistory = useMemo(
    () => renalDataService.getMedicationAdherenceHistory(profile.id),
    [profile.id],
  );

  const sixMonthSummary = useMemo(
    () =>
      buildSixMonthClinicalSummary({
        profile,
        monthlyLabs: activeProfileMonthlyLabs,
        adherenceHistory,
        latestWeightEntry,
      }),
    [profile, activeProfileMonthlyLabs, adherenceHistory, latestWeightEntry],
  );

  const handleDownloadVisitPdf = () => {
    const filename = exportVisitReportPdf({
      profile,
      cadenceLabel,
      nutrientStatuses,
      logs: activeProfileLogs,
      medications: activeProfileMedications,
      clinicalNotes: activeProfileClinicalNotes,
      latestWeightEntry,
    });
    setExportedFile(filename);
    setTimeout(() => setExportedFile(null), 4000);
  };

  const handleDownloadSixMonthPdf = () => {
    const filename = exportSixMonthClinicalSummaryPdf({
      profile,
      cadenceLabel,
      nutrientStatuses,
      monthlyLabs: activeProfileMonthlyLabs,
      medications: activeProfileMedications,
      adherenceHistory,
      clinicalNotes: activeProfileClinicalNotes,
      latestWeightEntry,
      quickContacts: activeProfileQuickContacts,
    });
    setExportedFile(filename);
    setTimeout(() => setExportedFile(null), 4000);
  };

  const handlePrintReport = () => {
    window.print();
  };

  const handleCopySummary = async () => {
    const lines =
      reportScope === 'clinical_6m'
        ? [
            `RenalCare 6-Month Clinical Summary (Physician Review)`,
            `Patient: ${profile.displayName} (${profile.modalityLabel})`,
            `Review Period: ${sixMonthSummary.periodLabel} (${sixMonthSummary.panelCount} lab panels)`,
            `Renal Function: eGFR ${profile.renalFunction.eGFR} ${profile.renalFunction.eGFRUnit} · ${profile.renalFunction.adequacyLabel}: ${profile.renalFunction.adequacyValue}`,
            `Weight & BP: ${sixMonthSummary.weightRangeLabel} (${sixMonthSummary.peakDeltaLabel}) · ${sixMonthSummary.avgBpLabel}`,
            `30-Day Medication Adherence: ${sixMonthSummary.adherencePct}% (${sixMonthSummary.missedDoseDays} days with missed doses)`,
            `Threshold Breaches (6M): ${sixMonthSummary.totalBreachEvents} marker breach event(s)`,
            '',
            '6-Month Lab Trajectory:',
            ...sixMonthSummary.markerSummaries.map(
              (m) =>
                `- ${m.shortLabel}: baseline ${m.baselineValue?.toFixed(m.decimals) ?? '—'} -> latest ${m.latestValue?.toFixed(m.decimals) ?? '—'} ${m.unit} (mean ${m.meanValue?.toFixed(m.decimals) ?? '—'}, safe ${m.safeRangeLabel}, breaches: ${m.breachCount})`,
            ),
            '',
            `Care Team Note: ${profile.clinicianNote}`,
          ]
        : [
            `RenalCare Visit Summary`,
            `Profile: ${profile.displayName} (${profile.modalityLabel})`,
            `Session Context: ${cadenceLabel}`,
            latestWeightEntry?.weightKg && profile.dryWeightKg
              ? `Latest Weight: ${latestWeightEntry.weightKg.toFixed(1)} kg (Dry Weight Target: ${profile.dryWeightKg.toFixed(1)} kg)`
              : `Dry Weight Target: ${profile.dryWeightKg?.toFixed(1) ?? 'N/A'} kg`,
            '',
            'Daily Intake vs. Allowance:',
            ...nutrientStatuses.map(
              (n) =>
                `- ${n.target.label}: ${n.consumed} / ${n.target.dailyLimit} ${n.target.unit} (${n.statusText})`,
            ),
            '',
            `Care Team Note: ${profile.clinicianNote}`,
          ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <section className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-[20px] font-semibold leading-[1.3] tracking-[-0.015em] text-[var(--rc-ink)]">
            {reportScope === 'clinical_6m'
              ? '6-Month Clinical Summary (Physician Review)'
              : RENAL_COPY.careSummary.summaryHeading}
          </h2>
          <p className="tabular-nums-strict text-[14px] text-[var(--rc-body-muted)]">
            {profile.displayName} · {cadenceLabel}
            {reportScope === 'clinical_6m'
              ? ` · ${sixMonthSummary.periodLabel}`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Clinical report scope"
            className="no-print inline-flex rounded-[12px] bg-[var(--rc-surface-subtle)] p-1"
          >
            <button
              type="button"
              onClick={() => setReportScope('visit')}
              aria-pressed={reportScope === 'visit'}
              className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                reportScope === 'visit'
                  ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                  : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
              }`}
            >
              Visit Snapshot
            </button>
            <button
              type="button"
              onClick={() => setReportScope('clinical_6m')}
              aria-pressed={reportScope === 'clinical_6m'}
              className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                reportScope === 'clinical_6m'
                  ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                  : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
              }`}
            >
              6-Month Clinical
            </button>
          </div>
          <ModalityBadge modality={profile.modality} label={profile.modalityLabel} />
        </div>
      </div>

      {reportScope === 'visit' ? (
        <>
          {/* Weight context */}
          {profile.dryWeightKg !== null && (
            <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[var(--rc-divider-soft)] pt-4 sm:grid-cols-2">
              <div>
                <p className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
                  Latest Logged Weight
                </p>
                <p className="tabular-nums-strict mt-1 text-[22px] font-semibold text-[var(--rc-ink)]">
                  {latestWeightEntry?.weightKg
                    ? `${latestWeightEntry.weightKg.toFixed(1)} kg`
                    : 'No weight logged today'}
                </p>
              </div>
              <div>
                <p className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
                  Target Dry Weight
                </p>
                <p className="tabular-nums-strict mt-1 text-[22px] font-semibold text-[var(--rc-ink)]">
                  {profile.dryWeightKg.toFixed(1)} kg
                  {latestWeightEntry?.weightKg != null && (
                    <span className="ml-2 text-[14px] font-normal text-[var(--rc-body-muted)]">
                      (
                      {latestWeightEntry.weightKg - profile.dryWeightKg >= 0 ? '+' : ''}
                      {(latestWeightEntry.weightKg - profile.dryWeightKg).toFixed(1)} kg)
                    </span>
                  )}
                </p>
              </div>
            </div>
          )}

          {/* Daily Nutrient Summary Table */}
          <div className="mt-5 overflow-x-auto border-t border-[var(--rc-divider-soft)] pt-4">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--rc-hairline)] text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
                  <th className="py-2 pr-3">Tracked Factor</th>
                  <th className="py-2 px-3 text-right">Logged</th>
                  <th className="py-2 px-3 text-right">Allowance</th>
                  <th className="py-2 pl-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--rc-divider-soft)] text-[15px]">
                {nutrientStatuses.map((item) => (
                  <tr key={item.target.key}>
                    <td className="py-3 pr-3 font-semibold text-[var(--rc-ink)]">
                      {item.target.label}
                    </td>
                    <td className="tabular-nums-strict py-3 px-3 text-right text-[var(--rc-body)]">
                      {item.consumed.toLocaleString()} {item.target.unit}
                    </td>
                    <td className="tabular-nums-strict py-3 px-3 text-right text-[var(--rc-body-muted)]">
                      {item.target.dailyLimit.toLocaleString()} {item.target.unit}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <StatusIndicator status={item.status} label={item.statusText} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Recent Lab Markers */}
          <div className="mt-5 border-t border-[var(--rc-divider-soft)] pt-4">
            <h3 className="text-[16px] font-semibold text-[var(--rc-ink)]">
              {RENAL_COPY.careSummary.labsHeading}
            </h3>
            <div className="mt-3 divide-y divide-[var(--rc-divider-soft)]">
              {profile.labSnapshots.map((lab) => (
                <div
                  key={lab.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                >
                  <div>
                    <p className="text-[15px] font-semibold text-[var(--rc-ink)]">
                      {lab.label}
                    </p>
                    <p className="text-[13px] text-[var(--rc-text-subtle)]">
                      Ref: {lab.referenceRange} · {lab.recordedDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums-strict text-[16px] font-semibold text-[var(--rc-ink)]">
                      {lab.value} {lab.unit}
                    </span>
                    <StatusIndicator status={lab.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Medication Adherence Summary (included in print/report view) */}
          <div className="mt-5 border-t border-[var(--rc-divider-soft)] pt-4">
            <h3 className="text-[16px] font-semibold text-[var(--rc-ink)]">
              Daily Medications Summary
            </h3>
            {activeProfileMedications.length === 0 ? (
              <p className="mt-2 text-[14px] text-[var(--rc-body-muted)]">
                No daily medications recorded.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-[var(--rc-divider-soft)]">
                {activeProfileMedications.map((med) => (
                  <li
                    key={med.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 text-[14px]"
                  >
                    <div>
                      <span className="font-semibold text-[var(--rc-ink)]">
                        {med.name}
                      </span>{' '}
                      <span className="tabular-nums-strict text-[var(--rc-body-muted)]">
                        ({med.dose} · {med.frequency})
                      </span>
                    </div>
                    <span className="tabular-nums-strict font-semibold text-[var(--rc-body-muted)]">
                      {med.takenTimesToday.length}/{med.scheduledTimes.length} taken today
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      ) : (
        <>
          {/* 6-Month Physician Review Summary Preview */}
          <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-[var(--rc-divider-soft)] pt-4 sm:grid-cols-4">
            <div>
              <dt className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                Lab Panels (6M)
              </dt>
              <dd className="tabular-nums-strict mt-1 text-[20px] font-semibold text-[var(--rc-ink)]">
                {sixMonthSummary.panelCount} draws
              </dd>
            </div>
            <div>
              <dt className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                Threshold Breaches
              </dt>
              <dd
                className={`tabular-nums-strict mt-1 text-[20px] font-semibold ${
                  sixMonthSummary.totalBreachEvents > 0
                    ? 'text-[var(--rc-status-alert)]'
                    : 'text-[var(--rc-status-safe)]'
                }`}
              >
                {sixMonthSummary.totalBreachEvents} events
              </dd>
            </div>
            <div>
              <dt className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                30d Med Adherence
              </dt>
              <dd className="tabular-nums-strict mt-1 text-[20px] font-semibold text-[var(--rc-ink)]">
                {sixMonthSummary.adherencePct}%
              </dd>
            </div>
            <div>
              <dt className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                Weight Range
              </dt>
              <dd className="tabular-nums-strict mt-1 text-[17px] font-semibold text-[var(--rc-ink)]">
                {sixMonthSummary.weightRangeLabel}
              </dd>
            </div>
          </dl>

          {/* 6-Month Lab Trajectory Table */}
          <div className="mt-5 overflow-x-auto border-t border-[var(--rc-divider-soft)] pt-4">
            <h3 className="mb-2 text-[16px] font-semibold text-[var(--rc-ink)]">
              6-Month Laboratory Trajectory &amp; Safe Range Compliance
            </h3>
            <table className="w-full min-w-[540px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--rc-hairline)] text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
                  <th className="py-2 pr-3">Marker (Safe Range)</th>
                  <th className="py-2 px-2 text-right">Baseline</th>
                  <th className="py-2 px-2 text-right">Latest</th>
                  <th className="py-2 px-2 text-right">6M Mean</th>
                  <th className="py-2 px-2 text-right">6M Delta</th>
                  <th className="py-2 pl-2 text-right">Breaches</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--rc-divider-soft)] text-[14px]">
                {sixMonthSummary.markerSummaries.map((m) => (
                  <tr key={m.key}>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-[var(--rc-ink)]">
                        {m.shortLabel} ({m.unit})
                      </p>
                      <p className="tabular-nums-strict text-[12px] text-[var(--rc-text-subtle)]">
                        Safe: {m.safeRangeLabel}
                      </p>
                    </td>
                    <td className="tabular-nums-strict py-2.5 px-2 text-right text-[var(--rc-body-muted)]">
                      {m.baselineValue !== null
                        ? m.baselineValue.toFixed(m.decimals)
                        : '—'}
                    </td>
                    <td
                      className={`tabular-nums-strict py-2.5 px-2 text-right font-semibold ${
                        m.latestBreach
                          ? 'text-[var(--rc-status-alert)]'
                          : 'text-[var(--rc-ink)]'
                      }`}
                    >
                      {m.latestValue !== null
                        ? m.latestValue.toFixed(m.decimals)
                        : '—'}
                    </td>
                    <td className="tabular-nums-strict py-2.5 px-2 text-right text-[var(--rc-body)]">
                      {m.meanValue !== null ? m.meanValue.toFixed(m.decimals) : '—'}
                    </td>
                    <td className="tabular-nums-strict py-2.5 px-2 text-right text-[var(--rc-body-muted)]">
                      {m.netDelta !== null
                        ? `${m.netDelta >= 0 ? '+' : ''}${m.netDelta.toFixed(m.decimals)}`
                        : '—'}
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      <StatusIndicator
                        status={m.breachCount > 0 ? 'alert' : 'safe'}
                        label={
                          m.breachCount > 0
                            ? `${m.breachCount}/${sixMonthSummary.panelCount} out`
                            : 'Within range'
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 30-Day Adherence & Physician Contact Context */}
          <div className="mt-5 space-y-2 border-t border-[var(--rc-divider-soft)] pt-4 text-[14px]">
            <p className="text-[var(--rc-body)]">
              <strong className="font-semibold text-[var(--rc-ink)]">
                Medication Adherence Context:
              </strong>{' '}
              <span className="tabular-nums-strict">
                {sixMonthSummary.adherencePct}% over {sixMonthSummary.adherenceWindowLabel}
              </span>
              {sixMonthSummary.topMissedContexts.length > 0 &&
                ` · Recurring lapses: ${sixMonthSummary.topMissedContexts.join(', ')}`}
            </p>
            <p className="text-[var(--rc-body)]">
              <strong className="font-semibold text-[var(--rc-ink)]">
                Attending Nephrologist:
              </strong>{' '}
              {activeProfileQuickContacts.nephrologistName} (
              {activeProfileQuickContacts.nephrologistClinic}) ·{' '}
              <span className="tabular-nums-strict">
                {activeProfileQuickContacts.nephrologistPhone}
              </span>
            </p>
          </div>
        </>
      )}

      {/* Clinician Note */}
      <div className="mt-5 border-t border-[var(--rc-divider-soft)] pt-4">
        <p className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
          Care-Team Guidance Note ({profile.careTeamContact})
        </p>
        <p className="mt-1 text-[15px] leading-[1.5] text-[var(--rc-body)]">
          {profile.clinicianNote}
        </p>
      </div>

      {exportedFile && (
        <p
          role="status"
          className="no-print mt-4 rounded-[12px] bg-[var(--rc-status-safe-bg)] px-4 py-2.5 text-[14px] font-semibold text-[var(--rc-status-safe)]"
        >
          Downloaded PDF report: {exportedFile}
        </p>
      )}

      <div className="no-print mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-[var(--rc-divider-soft)] pt-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)]"
          >
            {copied ? (
              <Check className="h-4 w-4 shrink-0 text-[var(--rc-status-safe)]" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {copied
                ? RENAL_COPY.careSummary.copiedConfirmation
                : reportScope === 'clinical_6m'
                  ? 'Copy 6-Month Summary'
                  : RENAL_COPY.careSummary.printAction}
            </span>
          </button>

          <button
            type="button"
            onClick={handlePrintReport}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)]"
          >
            <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Print</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadVisitPdf}
            className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] px-4 py-2 text-[14px] font-semibold transition-colors ${
              reportScope === 'visit'
                ? 'bg-[var(--rc-primary)] text-[var(--rc-on-primary)] hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)]'
                : 'border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]'
            }`}
          >
            <FileDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Visit PDF</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadSixMonthPdf}
            className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] px-4 py-2 text-[14px] font-semibold transition-colors ${
              reportScope === 'clinical_6m'
                ? 'bg-[var(--rc-primary)] text-[var(--rc-on-primary)] hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)]'
                : 'border border-[var(--rc-primary)] bg-[var(--rc-primary-tint)] text-[var(--rc-primary)] hover:bg-[var(--rc-primary)] hover:text-[var(--rc-on-primary)]'
            }`}
          >
            <FileDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>6-Month Clinical PDF</span>
          </button>
        </div>
      </div>
    </section>
  );
};
