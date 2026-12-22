import React, { useState } from 'react';
import { ArrowRight, Bookmark, CheckCircle2, Plus } from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { RENAL_COPY } from '../../../../data/renalCopy';
import { DisclaimerBanner } from '../../../../shared/components/DisclaimerBanner';
import { ModalityBadge } from '../../../../shared/components/ModalityBadge';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';
import { DecisionGuidanceBanner } from '../../../health/presentation/components/DecisionGuidanceBanner';
import { FluidTracker } from '../../../health/presentation/components/FluidTracker';
import { LabThresholdAlertBanner } from '../../../health/presentation/components/LabThresholdAlertBanner';
import { MedicationTracker } from '../../../health/presentation/components/MedicationTracker';
import { NutrientLimitCard } from '../../../health/presentation/components/NutrientLimitCard';
import { NutritionalTracker } from '../../../health/presentation/components/NutritionalTracker';
import { PatientDashboard } from '../../../health/presentation/components/PatientDashboard';
import { QuickActions } from '../../../health/presentation/components/QuickActions';
import { QuickContact } from '../../../health/presentation/components/QuickContact';
import { useRenalBudget } from '../../../health/presentation/hooks/useRenalBudget';
import { useRenalRecipes } from '../../../health/presentation/hooks/useRenalRecipes';

export const DashboardPage: React.FC = () => {
  const {
    navigateTo,
    activeLabThresholdAlert,
    isNewLabAlert,
    dismissLabThresholdAlert,
    isAuthenticated,
    profiles,
    openOnboardingModal,
    t,
  } = useCareContext();
  const {
    activeProfile,
    activeCadence,
    setActiveCadence,
    availableCadences,
    activeProfileLogs,
    nutrientStatuses,
    overallGuidance,
    latestWeightEntry,
  } = useRenalBudget();
  const {
    evaluatedRecipes,
    toggleFavoriteRecipe,
    logRecipeToTracker,
  } = useRenalRecipes();
  const [quickLoggedRecipeId, setQuickLoggedRecipeId] = useState<string | null>(
    null,
  );
  const topSuggestedRecipes = evaluatedRecipes.slice(0, 3);

  return (
    <div className="space-y-6 pb-20">
      {isAuthenticated && profiles.length === 0 && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[var(--rc-primary)]/40 bg-[var(--rc-primary-tint)] p-5 shadow-[var(--rc-shadow-card)]">
          <div className="space-y-1">
            <h2 className="text-[18px] font-semibold text-[var(--rc-ink)]">
              Finish your 3-step RenalCare onboarding
            </h2>
            <p className="text-[14px] text-[var(--rc-body-muted)]">
              Add your weight, blood type, dialysis regimen, and baseline bilan labs (or upload a PDF/photo for AI auto-fill) to unlock personalized limits.
            </p>
          </div>
          <button
            type="button"
            onClick={openOnboardingModal}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2.5 text-[14px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)]"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Start 3-Step Setup</span>
          </button>
        </section>
      )}

      {/* Page header & modality / session context */}
      <header className="flex flex-col justify-between gap-4 border-b border-[var(--rc-divider-soft)] pb-5 lg:flex-row lg:items-end">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <ModalityBadge
              modality={activeProfile.modality}
              label={activeProfile.modalityLabel}
            />
            <button
              type="button"
              onClick={() => navigateTo('profile')}
              className="min-h-[40px] whitespace-nowrap rounded-[8px] px-2 text-[14px] font-semibold text-[var(--rc-primary)] transition-colors hover:bg-[var(--rc-primary-tint)]"
            >
              {t.dashboard.switchProfile}
            </button>
          </div>
          <h1 className="text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] text-[var(--rc-ink)] sm:text-[32px] [text-wrap:balance]">
            {t.dashboard.pageTitle}
          </h1>
          <p className="max-w-[70ch] text-[17px] leading-[1.5] text-[var(--rc-body-muted)]">
            {t.dashboard.pageSubtitle}
          </p>
        </div>

        {/* Dialysis cadence selector when multiple cadences apply (e.g. HD on/off day) */}
        <div className="flex flex-col gap-1.5 sm:items-end">
          <span className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
            {t.dashboard.cadenceLabel}
          </span>
          {availableCadences.length > 1 ? (
            <div
              role="group"
              aria-label={t.dashboard.cadenceLabel}
              className="inline-flex rounded-[12px] bg-[var(--rc-surface-subtle)] p-1"
            >
              {availableCadences.map((cadence) => {
                const selected = cadence === activeCadence;
                return (
                  <button
                    key={cadence}
                    type="button"
                    onClick={() => setActiveCadence(cadence)}
                    aria-pressed={selected}
                    className={`min-h-[40px] whitespace-nowrap rounded-[8px] px-3.5 py-1.5 text-[14px] font-semibold transition-colors ${
                      selected
                        ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                        : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
                    }`}
                  >
                    {t.dashboard.cadenceOptions[cadence]}
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="text-[15px] font-semibold text-[var(--rc-ink)]">
              {t.dashboard.cadenceOptions[activeCadence]}
            </span>
          )}
        </div>
      </header>

      {/* Primary decision answer banner */}
      <DecisionGuidanceBanner
        status={overallGuidance.status}
        headline={overallGuidance.headline}
        detail={overallGuidance.detail}
        actionLabel={t.dashboard.checkMealCta}
        onAction={() => navigateTo('meal-check')}
      />

      {/* Active Lab Threshold Breach Notification */}
      {activeLabThresholdAlert && (
        <LabThresholdAlertBanner
          evaluation={activeLabThresholdAlert}
          isNewlySubmitted={isNewLabAlert}
          onDismiss={
            activeLabThresholdAlert.panelId
              ? () =>
                  dismissLabThresholdAlert(activeLabThresholdAlert.panelId!)
              : undefined
          }
          onReviewLabs={() => navigateTo('care-summary')}
        />
      )}

      {/* Patient Renal Function & Dialysis Modality Status */}
      <PatientDashboard
        profile={activeProfile}
        latestWeightEntry={latestWeightEntry}
      />

      {/* Protein, Potassium & Phosphorus Calculation Tracker */}
      <NutritionalTracker
        profile={activeProfile}
        cadence={activeCadence}
        logs={activeProfileLogs}
      />

      {/* Physician-Prescribed Daily Fluid Allowance Gauge & Quick Log */}
      <FluidTracker
        profile={activeProfile}
        cadence={activeCadence}
        logs={activeProfileLogs}
      />

      {/* Daily Nutrient & Fluid Allowance Cards */}
      <section aria-label="Daily nutrient and fluid budgets" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[22px] font-semibold leading-[1.3] tracking-[-0.015em] text-[var(--rc-ink)]">
            Daily Allowances &amp; Remaining Room
          </h2>
          <button
            type="button"
            onClick={() => navigateTo('care-summary')}
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[8px] px-2.5 text-[15px] font-semibold text-[var(--rc-primary)] transition-colors hover:bg-[var(--rc-primary-tint)]"
          >
            <span>{RENAL_COPY.dashboard.logEntryCta}</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {nutrientStatuses.map((item) => (
            <NutrientLimitCard key={item.target.key} item={item} />
          ))}
        </div>
      </section>

      {/* Suggested Kidney-Friendly Recipes Matched to Active Limits */}
      <section
        aria-label="Suggested recipes for your daily limits"
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[22px] font-semibold leading-[1.3] tracking-[-0.015em] text-[var(--rc-ink)]">
              Renal Recipe Suggestions
            </h2>
            <p className="text-[14px] text-[var(--rc-body-muted)]">
              Matched to your active {activeProfile.modality} limits and remaining room today
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('recipes')}
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[8px] px-2.5 text-[15px] font-semibold text-[var(--rc-primary)] transition-colors hover:bg-[var(--rc-primary-tint)]"
          >
            <span>Open Renal Recipe Book</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {topSuggestedRecipes.map((item) => {
            const loggedNow = quickLoggedRecipeId === item.recipe.id;
            return (
              <article
                key={item.recipe.id}
                className="flex flex-col justify-between rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)]"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="tabular-nums-strict text-[13px] font-semibold text-[var(--rc-text-subtle)]">
                      {item.recipe.mealType} · {item.recipe.prepTimeMinutes} min
                    </span>
                    <StatusIndicator status={item.fitStatus} />
                  </div>

                  <h3 className="text-[17px] font-semibold leading-[1.35] text-[var(--rc-ink)]">
                    {item.recipe.title}
                  </h3>

                  <p className="tabular-nums-strict text-[13px] font-medium text-[var(--rc-body-muted)]">
                    {item.scaled.potassiumMg} mg K · {item.scaled.phosphorusMg} mg P ·{' '}
                    {item.scaled.sodiumMg} mg Na · {item.scaled.fluidMl} mL
                  </p>

                  <p className="text-[14px] leading-[1.45] text-[var(--rc-body-muted)]">
                    {item.clinicalAlignmentNote}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--rc-divider-soft)] pt-3">
                  <button
                    type="button"
                    onClick={() => toggleFavoriteRecipe(item.recipe.id)}
                    aria-pressed={item.isFavorite}
                    className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[10px] border px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                      item.isFavorite
                        ? 'border-[var(--rc-primary)] bg-[var(--rc-primary-tint)] text-[var(--rc-primary)]'
                        : 'border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]'
                    }`}
                  >
                    <Bookmark
                      className={`h-3.5 w-3.5 shrink-0 ${item.isFavorite ? 'fill-current' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{item.isFavorite ? 'Saved' : 'Save'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      logRecipeToTracker(item);
                      setQuickLoggedRecipeId(item.recipe.id);
                    }}
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[var(--rc-primary)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)]"
                  >
                    {loggedNow ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{loggedNow ? 'Logged' : 'Log to Intake'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Medications & Recent Logs */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <MedicationTracker />
        </div>

        <section className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] lg:col-span-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[18px] font-semibold leading-[1.35] text-[var(--rc-ink)]">
              {RENAL_COPY.dashboard.recentLogsTitle}
            </h2>
            <button
              type="button"
              onClick={() => navigateTo('care-summary')}
              className="min-h-[40px] whitespace-nowrap rounded-[8px] px-2.5 text-[14px] font-semibold text-[var(--rc-primary)] hover:bg-[var(--rc-primary-tint)]"
            >
              Manage logs
            </button>
          </div>

          {activeProfileLogs.length === 0 ? (
            <p className="mt-3 text-[16px] text-[var(--rc-body-muted)]">
              {RENAL_COPY.dashboard.emptyLogsMessage}
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--rc-divider-soft)]">
              {activeProfileLogs.slice(0, 5).map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[16px] font-semibold text-[var(--rc-ink)]">
                      {entry.title}
                    </p>
                    <p className="text-[14px] text-[var(--rc-text-subtle)]">
                      <span className="tabular-nums-strict">{entry.timestampLabel}</span>
                      {' · '}
                      <span className="tabular-nums-strict">{entry.portionOrAmount}</span>
                    </p>
                  </div>

                  <span className="tabular-nums-strict shrink-0 text-[14px] font-semibold text-[var(--rc-body-muted)]">
                    {entry.type === 'weight'
                      ? `${entry.weightKg?.toFixed(1)} kg`
                      : `${entry.potassiumMg} mg K · ${entry.fluidMl} mL`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <QuickContact />

      <DisclaimerBanner />

      <QuickActions />
    </div>
  );
};
