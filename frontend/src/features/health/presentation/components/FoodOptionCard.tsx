import React from 'react';
import { ArrowRightLeft, Check } from 'lucide-react';
import {
  FoodCatalogItem,
  SemanticStatus,
} from '../../../auth/domain/types';
import { RENAL_COPY } from '../../../../data/renalCopy';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';

interface FoodOptionCardProps {
  food: FoodCatalogItem;
  selectionMode?: 'original' | 'swap';
  fitEvaluation: { status: SemanticStatus; reason: string };
  swapFitEvaluation?: { status: SemanticStatus; reason: string };
  onToggleSelect: (foodId: string) => void;
  onToggleSwap: (foodId: string) => void;
}

export const FoodOptionCard: React.FC<FoodOptionCardProps> = ({
  food,
  selectionMode,
  fitEvaluation,
  swapFitEvaluation,
  onToggleSelect,
  onToggleSwap,
}) => {
  const isSelected = Boolean(selectionMode);
  const usingSwap = selectionMode === 'swap' && Boolean(food.swapAlternative);

  const displayedItem = usingSwap && food.swapAlternative ? food.swapAlternative : food;
  const activeFit =
    usingSwap && swapFitEvaluation ? swapFitEvaluation : fitEvaluation;

  return (
    <article
      className={`rounded-[16px] bg-[var(--rc-canvas)] p-4 sm:p-5 transition-colors ${
        isSelected
          ? 'border-2 border-[var(--rc-primary)] shadow-[var(--rc-shadow-card)]'
          : 'border border-[var(--rc-hairline)] shadow-[var(--rc-shadow-card)]'
      }`}
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[14px] text-[var(--rc-body-muted)]">
            <span>{food.category}</span>
            <span aria-hidden="true">·</span>
            <span>{displayedItem.portion}</span>
            {usingSwap && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[var(--rc-secondary-teal)]">
                  Lower-impact swap active
                </span>
              </>
            )}
          </div>

          <h3 className="text-[18px] font-semibold leading-[1.35] tracking-[-0.01em] text-[var(--rc-ink)]">
            {displayedItem.name}
          </h3>
        </div>

        <StatusIndicator status={activeFit.status} />
      </div>

      {/* Tabular nutrient breakdown */}
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[var(--rc-divider-soft)] pt-4 sm:grid-cols-5">
        <div>
          <dt className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
            Potassium
          </dt>
          <dd className="tabular-nums-strict mt-0.5 text-[16px] font-semibold text-[var(--rc-ink)]">
            {displayedItem.potassiumMg} mg
          </dd>
        </div>
        <div>
          <dt className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
            Phosphorus
          </dt>
          <dd className="tabular-nums-strict mt-0.5 text-[16px] font-semibold text-[var(--rc-ink)]">
            {displayedItem.phosphorusMg} mg
          </dd>
        </div>
        <div>
          <dt className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
            Sodium
          </dt>
          <dd className="tabular-nums-strict mt-0.5 text-[16px] font-semibold text-[var(--rc-ink)]">
            {displayedItem.sodiumMg} mg
          </dd>
        </div>
        <div>
          <dt className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
            Protein
          </dt>
          <dd className="tabular-nums-strict mt-0.5 text-[16px] font-semibold text-[var(--rc-ink)]">
            {displayedItem.proteinG} g
          </dd>
        </div>
        <div>
          <dt className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
            Fluid
          </dt>
          <dd className="tabular-nums-strict mt-0.5 text-[16px] font-semibold text-[var(--rc-ink)]">
            {displayedItem.fluidMl} mL
          </dd>
        </div>
      </dl>

      <div className="mt-4 space-y-1.5 text-[14px] leading-[1.45] text-[var(--rc-body-muted)]">
        <p className="font-semibold text-[var(--rc-ink)]">{activeFit.reason}</p>
        <p>{food.prepTip}</p>
      </div>

      {/* Inline swap & selection controls separated by hairline divider */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--rc-divider-soft)] pt-4">
        {food.swapAlternative ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => onToggleSwap(food.id)}
              className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] border px-4 py-2 text-[14px] font-semibold transition-colors ${
                usingSwap
                  ? 'border-[var(--rc-secondary-teal)] bg-[var(--rc-secondary-teal-tint)] text-[var(--rc-secondary-teal)]'
                  : 'border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]'
              }`}
            >
              <ArrowRightLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {usingSwap
                  ? 'Revert to Original Item'
                  : RENAL_COPY.mealCheck.useSwapCta}
              </span>
            </button>
            {!usingSwap && (
              <span className="text-[14px] text-[var(--rc-secondary-teal)]">
                Try: {food.swapAlternative.name} ({food.swapAlternative.benefitSummary})
              </span>
            )}
          </div>
        ) : (
          <span className="text-[14px] text-[var(--rc-text-subtle)]">
            No swap needed for typical single serving
          </span>
        )}

        <button
          type="button"
          onClick={() => onToggleSelect(food.id)}
          className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] px-5 py-2.5 text-[16px] font-semibold transition-colors ${
            isSelected
              ? 'bg-[var(--rc-primary)] text-[var(--rc-on-primary)] hover:bg-[var(--rc-primary-hover)]'
              : 'border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]'
          }`}
        >
          {isSelected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
          <span>
            {isSelected
              ? RENAL_COPY.mealCheck.selectedStateCta
              : RENAL_COPY.mealCheck.addToCheckCta}
          </span>
        </button>
      </div>
    </article>
  );
};
