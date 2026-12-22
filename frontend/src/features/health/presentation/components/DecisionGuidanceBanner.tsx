import React from 'react';
import { SemanticStatus } from '../../../auth/domain/types';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';

interface DecisionGuidanceBannerProps {
  status: SemanticStatus;
  headline: string;
  detail: string;
  actionLabel?: string;
  onAction?: () => void;
}

const BANNER_SURFACE: Record<SemanticStatus, string> = {
  safe: 'bg-[var(--rc-status-safe-bg)]',
  caution: 'bg-[var(--rc-status-caution-bg)]',
  alert: 'bg-[var(--rc-status-alert-bg)]',
  info: 'bg-[var(--rc-status-info-bg)]',
};

export const DecisionGuidanceBanner: React.FC<DecisionGuidanceBannerProps> = ({
  status,
  headline,
  detail,
  actionLabel,
  onAction,
}) => {
  return (
    <section
      aria-live="polite"
      className={`rounded-[16px] border border-[var(--rc-hairline)] p-5 ${BANNER_SURFACE[status]}`}
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <StatusIndicator status={status} />
          <h2 className="text-[20px] font-semibold leading-[1.3] tracking-[-0.015em] text-[var(--rc-ink)]">
            {headline}
          </h2>
          <p className="max-w-[72ch] text-[16px] leading-[1.5] text-[var(--rc-body)]">
            {detail}
          </p>
        </div>

        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2.5 text-[16px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)]"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </section>
  );
};
