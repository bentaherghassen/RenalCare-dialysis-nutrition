import React from 'react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { DisclaimerBanner } from '../../../../shared/components/DisclaimerBanner';
import { CareTeamSummaryReport } from '../../../health/presentation/components/CareTeamSummaryReport';
import { ClinicalNotes } from '../../../health/presentation/components/ClinicalNotes';
import { HealthTrends } from '../../../health/presentation/components/HealthTrends';
import { LabDashboard } from '../../../health/presentation/components/LabDashboard';
import { MedicationAdherenceReport } from '../../../health/presentation/components/MedicationAdherenceReport';
import { QuickLogPanel } from '../../../health/presentation/components/QuickLogPanel';
import { WeeklySummary } from '../../../health/presentation/components/WeeklySummary';
import { useRenalBudget } from '../../../health/presentation/hooks/useRenalBudget';

export const CareSummaryPage: React.FC = () => {
  const { t } = useCareContext();
  const {
    activeProfile,
    activeCadence,
    activeProfileLogs,
    nutrientStatuses,
    latestWeightEntry,
    addLogEntry,
    removeLogEntry,
  } = useRenalBudget();

  return (
    <div className="space-y-6">
      <header className="space-y-2 border-b border-[var(--rc-divider-soft)] pb-5">
        <h1 className="text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] text-[var(--rc-ink)] sm:text-[32px] [text-wrap:balance]">
          {t.careSummary.pageTitle}
        </h1>
        <p className="max-w-[72ch] text-[17px] leading-[1.5] text-[var(--rc-body-muted)]">
          {t.careSummary.pageSubtitle}
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 print:block">
        <div className="no-print lg:col-span-5">
          <QuickLogPanel
            logs={activeProfileLogs}
            onAddLog={addLogEntry}
            onRemoveLog={removeLogEntry}
          />
        </div>

        <div className="lg:col-span-7 print:w-full">
          <CareTeamSummaryReport
            profile={activeProfile}
            cadenceLabel={t.dashboard.cadenceOptions[activeCadence]}
            nutrientStatuses={nutrientStatuses}
            latestWeightEntry={latestWeightEntry}
          />
        </div>
      </div>

      <WeeklySummary
        profile={activeProfile}
        cadence={activeCadence}
        logs={activeProfileLogs}
        latestWeightEntry={latestWeightEntry}
      />

      <HealthTrends
        profile={activeProfile}
        latestWeightEntry={latestWeightEntry}
      />

      <MedicationAdherenceReport profile={activeProfile} />

      <LabDashboard />

      <ClinicalNotes />

      <DisclaimerBanner />
    </div>
  );
};
