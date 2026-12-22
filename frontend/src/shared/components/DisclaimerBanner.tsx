import React from 'react';
import { Info } from 'lucide-react';
import { useCareContext } from '../../app/providers/CareContextProvider';

export const DisclaimerBanner: React.FC = () => {
  const { t } = useCareContext();

  return (
    <aside
      aria-label={t.disclaimer.title}
      className="rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <Info
          className="mt-0.5 h-5 w-5 shrink-0 text-[var(--rc-primary)]"
          aria-hidden={true}
        />
        <div className="space-y-1">
          <h2 className="text-[14px] font-semibold leading-[1.4] text-[var(--rc-ink)]">
            {t.disclaimer.title}
          </h2>
          <p className="text-[14px] leading-[1.45] text-[var(--rc-body-muted)]">
            {t.disclaimer.body}
          </p>
        </div>
      </div>
    </aside>
  );
};
