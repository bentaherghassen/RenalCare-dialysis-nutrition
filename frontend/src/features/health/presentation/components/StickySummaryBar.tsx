import React from 'react';
import { SemanticStatus } from '../../../auth/domain/types';
import { RENAL_COPY } from '../../../../data/renalCopy';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';

interface StickySummaryBarProps {
  selectedCount: number;
  potassiumMg: number;
  phosphorusMg: number;
  sodiumMg: number;
  fluidMl: number;
  status: SemanticStatus;
  onLogSelected: () => void;
}

export const StickySummaryBar: React.FC<StickySummaryBarProps> = ({
  selectedCount,
  potassiumMg,
  phosphorusMg,
  sodiumMg,
  fluidMl,
  status,
  onLogSelected,
}) => {
  if (selectedCount === 0) return null;

  return (
    <div
      role="region"
      aria-label="Selected meal impact summary"
      className="sticky bottom-0 z-20 border-t border-[var(--rc-hairline)] bg-[var(--rc-canvas)] px-4 py-3 shadow-[var(--rc-shadow-sticky)] sm:px-6"
    >
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <div className="flex items-center gap-2.5">
            <span className="tabular-nums-strict text-[16px] font-semibold text-[var(--rc-ink)]">
              {selectedCount} {selectedCount === 1 ? 'item' : 'items'}
            </span>
            <StatusIndicator status={status} />
          </div>

          <div className="tabular-nums-strict flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-[var(--rc-body-muted)]">
            <span>+{potassiumMg} mg K</span>
            <span>+{phosphorusMg} mg Phos</span>
            <span>+{sodiumMg} mg Na</span>
            <span>+{fluidMl} mL Fluid</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogSelected}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2.5 text-[16px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)]"
        >
          {RENAL_COPY.mealCheck.stickyLogAction}
        </button>
      </div>
    </div>
  );
};
