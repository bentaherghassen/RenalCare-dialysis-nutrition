import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { NutrientBudgetStatus } from '../hooks/useRenalBudget';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';
import { SemanticStatus } from '../../../auth/domain/types';

interface NutrientLimitCardProps {
  item: NutrientBudgetStatus;
}

const PROGRESS_BAR_COLORS: Record<SemanticStatus, string> = {
  safe: 'bg-[var(--rc-status-safe)]',
  caution: 'bg-[var(--rc-status-caution)]',
  alert: 'bg-[var(--rc-status-alert)]',
  info: 'bg-[var(--rc-status-info)]',
};

export const NutrientLimitCard: React.FC<NutrientLimitCardProps> = ({ item }) => {
  const [expanded, setExpanded] = useState(false);
  const { target, consumed, remaining, percentUsed, status, statusText } = item;

  const isOver = consumed > target.dailyLimit && target.mode === 'cap';
  const clampedWidth = Math.min(100, Math.max(4, percentUsed));

  return (
    <article className="flex flex-col justify-between rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)]">
      <div>
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[18px] font-semibold leading-[1.35] tracking-[-0.01em] text-[var(--rc-ink)]">
            {target.label}
          </h3>
          <StatusIndicator status={status} label={statusText} />
        </div>

        <div className="mt-4">
          <p className="tabular-nums-strict text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] text-[var(--rc-ink)]">
            {isOver
              ? `+${(consumed - target.dailyLimit).toLocaleString()} ${target.unit}`
              : `${remaining.toLocaleString()} ${target.unit}`}
          </p>
          <p className="mt-1 text-[14px] text-[var(--rc-body-muted)]">
            {isOver
              ? 'Over daily allowance'
              : target.mode === 'target'
                ? 'Remaining to daily goal'
                : 'Remaining allowance today'}
          </p>
        </div>

        {/* Visual budget bar */}
        <div className="mt-4">
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-[var(--rc-surface-subtle)]"
            role="progressbar"
            aria-valuenow={consumed}
            aria-valuemin={0}
            aria-valuemax={target.dailyLimit}
            aria-label={`${target.label} intake ${consumed} of ${target.dailyLimit} ${target.unit}`}
          >
            <div
              className={`h-full rounded-full transition-all duration-150 ${PROGRESS_BAR_COLORS[status]}`}
              style={{ width: `${clampedWidth}%` }}
            />
          </div>
          <div className="tabular-nums-strict mt-2 flex items-center justify-between text-[14px] text-[var(--rc-body-muted)]">
            <span>
              Logged: <strong className="font-semibold text-[var(--rc-ink)]">{consumed.toLocaleString()}</strong> {target.unit}
            </span>
            <span>
              {target.mode === 'target' ? 'Goal' : 'Limit'}: {target.dailyLimit.toLocaleString()} {target.unit}
            </span>
          </div>
        </div>
      </div>

      {/* Progressive disclosure guidance note */}
      <div className="mt-4 border-t border-[var(--rc-divider-soft)] pt-3">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex min-h-[40px] w-full items-center justify-between gap-2 rounded-[8px] px-1 text-left text-[14px] font-semibold text-[var(--rc-primary)] transition-colors hover:bg-[var(--rc-primary-tint)]"
        >
          <span>Care-plan note</span>
          {expanded ? (
            <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
        </button>
        {expanded && (
          <p className="mt-2 px-1 text-[14px] leading-[1.45] text-[var(--rc-body-muted)]">
            {target.guidanceNote}
          </p>
        )}
      </div>
    </article>
  );
};
