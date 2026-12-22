import React from 'react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { DisclaimerBanner } from '../../../../shared/components/DisclaimerBanner';
import { ModalityBadge } from '../../../../shared/components/ModalityBadge';
import { RenalRecipeBook } from '../../../health/presentation/components/RenalRecipeBook';
import { useRenalBudget } from '../../../health/presentation/hooks/useRenalBudget';

export const RecipesPage: React.FC = () => {
  const { navigateTo, t } = useCareContext();
  const { activeProfile, nutrientStatuses } = useRenalBudget();

  return (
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
              className="min-h-[40px] shrink-0 whitespace-nowrap rounded-[8px] px-3.5 py-1.5 text-[14px] font-semibold text-[var(--rc-body-muted)] transition-colors hover:text-[var(--rc-ink)]"
            >
              Food &amp; Label Check
            </button>
            <button
              type="button"
              onClick={() => navigateTo('recipes')}
              aria-pressed={true}
              className="min-h-[40px] shrink-0 whitespace-nowrap rounded-[8px] bg-[var(--rc-canvas)] px-3.5 py-1.5 text-[14px] font-semibold text-[var(--rc-primary)] shadow-sm"
            >
              Renal Recipe Book
            </button>
          </div>
        </div>

        <h1 className="text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] text-[var(--rc-ink)] sm:text-[32px] [text-wrap:balance]">
          {t.recipes.pageTitle}
        </h1>
        <p className="max-w-[70ch] text-[17px] leading-[1.5] text-[var(--rc-body-muted)]">
          {t.recipes.pageSubtitle}
        </p>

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

      <RenalRecipeBook />

      <DisclaimerBanner />
    </div>
  );
};
