import React from 'react';
import { WifiOff } from 'lucide-react';
import { useCareContext } from '../../app/providers/CareContextProvider';

export const OfflineCacheBanner: React.FC = () => {
  const { isOffline, pendingSyncCount, t } = useCareContext();

  if (!isOffline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print mb-6 flex flex-wrap items-start justify-between gap-3 rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-status-caution-bg)] px-4 py-3 text-[var(--rc-status-caution)]"
    >
      <div className="flex items-start gap-2.5">
        <WifiOff className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="text-[14px] font-semibold text-[var(--rc-ink)]">
            {t.offline.title}
          </p>
          <p className="text-[13px] text-[var(--rc-body)]">
            {t.offline.subtitle}
          </p>
        </div>
      </div>

      {pendingSyncCount > 0 && (
        <span className="tabular-nums-strict shrink-0 rounded-[8px] bg-[var(--rc-canvas)] px-3 py-1 text-[13px] font-semibold text-[var(--rc-ink)]">
          {pendingSyncCount}{' '}
          {pendingSyncCount === 1
            ? t.offline.changeSingular
            : t.offline.changePlural}
        </span>
      )}
    </div>
  );
};
