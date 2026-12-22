import React from 'react';
import { CheckCircle2, Search, X } from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { RENAL_COPY } from '../../../../data/renalCopy';
import { DisclaimerBanner } from '../../../../shared/components/DisclaimerBanner';
import { ModalityBadge } from '../../../../shared/components/ModalityBadge';
import { FoodFilterTag } from '../../../auth/domain/types';
import { FilterChipBar } from '../../../health/presentation/components/FilterChipBar';
import { FoodOptionCard } from '../../../health/presentation/components/FoodOptionCard';
import { MacroScanner } from '../../../health/presentation/components/MacroScanner';
import { StickySummaryBar } from '../../../health/presentation/components/StickySummaryBar';
import { useMealChecker } from '../../../health/presentation/hooks/useMealChecker';
import { useRenalBudget } from '../../../health/presentation/hooks/useRenalBudget';

const FILTER_TAGS: FoodFilterTag[] = [
  'Low Potassium',
  'Low Sodium',
  'Fluid-Friendly',
  'Low Phosphorus',
  'Dialysis-Day Fit',
];

export const MealCheckPage: React.FC = () => {
  const { navigateTo, t } = useCareContext();
  const { activeProfile, nutrientStatuses } = useRenalBudget();
  const {
    searchQuery,
    setSearchQuery,
    selectedTags,
    toggleTag,
    clearFilters,
    filteredCatalog,
    selectedMap,
    toggleFoodSelection,
    chooseSwapForFood,
    evaluateSingleItemFit,
    selectedEvaluations,
    combinedImpact,
    logSelectedItems,
    loggedFeedback,
    dismissFeedback,
  } = useMealChecker();

  return (
    <>
      <div className="space-y-6 pb-8">
        <header className="space-y-3 border-b border-[var(--rc-divider-soft)] pb-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ModalityBadge
              modality={activeProfile.modality}
              label={activeProfile.modalityLabel}
            />

            <div
              role="group"
              aria-label="Meal and recipe tools"
              className="inline-flex rounded-[12px] bg-[var(--rc-surface-subtle)] p-1"
            >
              <button
                type="button"
                onClick={() => navigateTo('meal-check')}
                aria-pressed={true}
                className="min-h-[40px] shrink-0 whitespace-nowrap rounded-[8px] bg-[var(--rc-canvas)] px-3.5 py-1.5 text-[14px] font-semibold text-[var(--rc-primary)] shadow-sm"
              >
                Food &amp; Label Check
              </button>
              <button
                type="button"
                onClick={() => navigateTo('recipes')}
                className="min-h-[40px] shrink-0 whitespace-nowrap rounded-[8px] px-3.5 py-1.5 text-[14px] font-semibold text-[var(--rc-body-muted)] transition-colors hover:text-[var(--rc-ink)]"
              >
                Renal Recipe Book
              </button>
            </div>
          </div>
          <h1 className="text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] text-[var(--rc-ink)] sm:text-[32px] [text-wrap:balance]">
            {t.mealCheck.pageTitle}
          </h1>
          <p className="max-w-[70ch] text-[17px] leading-[1.5] text-[var(--rc-body-muted)]">
            {t.mealCheck.pageSubtitle}
          </p>

          {/* Compact remaining room bar for reference while picking meals */}
          <dl className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-5">
            {nutrientStatuses.map((item) => (
              <div
                key={item.target.key}
                className="rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] px-3.5 py-2.5"
              >
                <dt className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
                  {item.target.label} left
                </dt>
                <dd className="tabular-nums-strict mt-0.5 text-[17px] font-semibold text-[var(--rc-ink)]">
                  {item.remaining.toLocaleString()} {item.target.unit}
                </dd>
              </div>
            ))}
          </dl>
        </header>

        {/* Feedback after logging */}
        {loggedFeedback && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-status-safe-bg)] p-4 text-[var(--rc-status-safe)]"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="text-[15px] font-semibold">{loggedFeedback}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigateTo('dashboard')}
                className="min-h-[40px] whitespace-nowrap rounded-[8px] bg-[var(--rc-canvas)] px-3.5 py-1.5 text-[14px] font-semibold text-[var(--rc-primary)] hover:bg-[var(--rc-primary-tint)]"
              >
                View Updated Plan
              </button>
              <button
                type="button"
                onClick={dismissFeedback}
                aria-label="Dismiss notification"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[8px] hover:bg-[var(--rc-canvas)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Camera Nutrition Label Fit Scanner */}
        <MacroScanner />

        {/* Search & Filter Chips */}
        <section aria-label="Search and filter sample foods" className="space-y-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--rc-text-subtle)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={RENAL_COPY.mealCheck.searchPlaceholder}
              aria-label={RENAL_COPY.mealCheck.searchPlaceholder}
              className="min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] py-2.5 pl-11 pr-4 text-[16px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)]"
            />
          </div>

          <FilterChipBar
            availableTags={FILTER_TAGS}
            selectedTags={selectedTags}
            onToggleTag={toggleTag}
            onResetAll={clearFilters}
          />
        </section>

        {/* Food & Swap Cards */}
        {filteredCatalog.length === 0 ? (
          <div className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] p-8 text-center">
            <p className="text-[17px] text-[var(--rc-body-muted)]">
              {RENAL_COPY.mealCheck.noResultsMessage}
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-5 py-2 text-[15px] font-semibold text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
            >
              {RENAL_COPY.mealCheck.clearFiltersCta}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredCatalog.map((food) => {
              const fitEvaluation = evaluateSingleItemFit(food);
              const swapFitEvaluation = food.swapAlternative
                ? evaluateSingleItemFit(food.swapAlternative)
                : undefined;

              return (
                <FoodOptionCard
                  key={food.id}
                  food={food}
                  selectionMode={selectedMap[food.id]}
                  fitEvaluation={fitEvaluation}
                  swapFitEvaluation={swapFitEvaluation}
                  onToggleSelect={toggleFoodSelection}
                  onToggleSwap={chooseSwapForFood}
                />
              );
            })}
          </div>
        )}

        <DisclaimerBanner />
      </div>

      <StickySummaryBar
        selectedCount={selectedEvaluations.length}
        potassiumMg={combinedImpact.potassiumMg}
        phosphorusMg={combinedImpact.phosphorusMg}
        sodiumMg={combinedImpact.sodiumMg}
        fluidMl={combinedImpact.fluidMl}
        status={combinedImpact.status}
        onLogSelected={logSelectedItems}
      />
    </>
  );
};
