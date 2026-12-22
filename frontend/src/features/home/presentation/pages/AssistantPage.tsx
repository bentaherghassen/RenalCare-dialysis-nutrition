import React from 'react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { DisclaimerBanner } from '../../../../shared/components/DisclaimerBanner';
import { CareChatbot } from '../../../health/presentation/components/CareChatbot';

export const AssistantPage: React.FC = () => {
  const { t } = useCareContext();

  return (
    <div className="space-y-6">
      <header className="space-y-2 border-b border-[var(--rc-divider-soft)] pb-5">
        <h1 className="text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] text-[var(--rc-ink)] sm:text-[32px] [text-wrap:balance]">
          {t.assistant.pageTitle}
        </h1>
        <p className="max-w-[72ch] text-[17px] leading-[1.5] text-[var(--rc-body-muted)]">
          {t.assistant.pageSubtitle}
        </p>
      </header>

      <CareChatbot />

      <DisclaimerBanner />
    </div>
  );
};
