import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';

type BillingCadence = 'monthly' | 'annual';

export const PricingPage: React.FC = () => {
  const { isAuthenticated, navigateTo, t } = useCareContext();
  const [cadence, setCadence] = useState<BillingCadence>('annual');
  const [selectedPlanName, setSelectedPlanName] = useState<string | null>(null);

  const handleSelectPlan = (tierName: string) => {
    if (isAuthenticated) {
      setSelectedPlanName(tierName);
      return;
    }
    navigateTo('profile');
  };

  return (
    <div className="space-y-10 pb-6">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="space-y-2">
          <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--rc-secondary-teal)]">
            {t.pricing.kicker}
          </p>
          <h1 className="text-[clamp(2rem,3.6vw,2.85rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-[var(--rc-ink)] [text-wrap:balance]">
            {t.pricing.title}
          </h1>
          <p className="max-w-[64ch] text-[16px] leading-[1.55] text-[var(--rc-body-muted)]">
            {t.pricing.subtitle}
          </p>
        </div>

        {/* Interactive Billing Cadence Switcher (in Pricing header, never TopBar) */}
        <div
          role="group"
          aria-label="Billing interval"
          className="inline-flex rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] p-1"
        >
          <button
            type="button"
            onClick={() => setCadence('monthly')}
            className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-[10px] px-4 text-[14px] font-semibold transition-colors ${
              cadence === 'monthly'
                ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
            }`}
          >
            {t.pricing.monthly}
          </button>
          <button
            type="button"
            onClick={() => setCadence('annual')}
            className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-[10px] px-4 text-[14px] font-semibold transition-colors ${
              cadence === 'annual'
                ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
            }`}
          >
            {t.pricing.annual}
          </button>
        </div>
      </header>

      {selectedPlanName && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--rc-status-safe)] bg-[var(--rc-status-safe-bg)] px-4 py-3 text-[14px] font-medium text-[var(--rc-status-safe)]"
        >
          <span>
            {selectedPlanName} {t.pricing.selectedNoticeSuffix}
          </span>
          <button
            type="button"
            onClick={() => navigateTo('billing')}
            className="shrink-0 whitespace-nowrap font-semibold underline"
          >
            {t.pricing.openBilling}
          </button>
        </div>
      )}

      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
        {t.pricing.tiers.map((tier) => {
          const displayedPrice =
            cadence === 'annual' ? tier.annualMonthlyPrice : tier.monthlyPrice;

          return (
            <article
              key={tier.id}
              className={`flex flex-col justify-between rounded-[16px] bg-[var(--rc-surface-elevated)] p-6 shadow-[var(--rc-shadow-card)] ${
                tier.featured
                  ? 'border-2 border-[var(--rc-primary)]'
                  : 'border border-[var(--rc-hairline)]'
              }`}
            >
              <div>
                <p className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
                  {tier.featured ? t.pricing.popularBadge : t.pricing.standardBadge}
                </p>
                <h2 className="mt-1 text-[21px] font-semibold text-[var(--rc-ink)]">
                  {tier.name}
                </h2>
                <p className="mt-1.5 text-[14px] leading-[1.5] text-[var(--rc-body-muted)]">
                  {tier.subtitle}
                </p>

                <div className="mt-6 border-t border-[var(--rc-divider-soft)] pt-5">
                  <div className="flex items-baseline gap-1.5">
                    <span className="tabular-nums-strict text-[36px] font-semibold leading-none tracking-[-0.02em] text-[var(--rc-ink)]">
                      ${displayedPrice}
                    </span>
                    <span className="text-[14px] text-[var(--rc-body-muted)]">
                      {t.pricing.perMonth}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[13px] text-[var(--rc-text-subtle)]">
                    {tier.unitLabel}
                  </p>
                </div>

                <ul className="mt-6 space-y-3 border-t border-[var(--rc-divider-soft)] pt-5">
                  {tier.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 text-[14px] leading-[1.45] text-[var(--rc-body)]"
                    >
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--rc-secondary-teal)]"
                        aria-hidden="true"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleSelectPlan(tier.name)}
                className={`mt-8 inline-flex min-h-[44px] w-full shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] px-5 py-2.5 text-[15px] font-semibold transition-colors ${
                  tier.featured
                    ? 'bg-[var(--rc-primary)] text-[var(--rc-on-primary)] hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)]'
                    : 'border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]'
                }`}
              >
                {isAuthenticated ? t.pricing.manageBilling : tier.ctaLabel}
              </button>
            </article>
          );
        })}
      </section>

      <section className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-6 shadow-[var(--rc-shadow-card)]">
        <h2 className="text-[18px] font-semibold text-[var(--rc-ink)]">
          {t.pricing.faqHeading}
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
          {t.pricing.faqs.map((item) => (
            <div key={item.q}>
              <h3 className="text-[15px] font-semibold text-[var(--rc-ink)]">
                {item.q}
              </h3>
              <p className="mt-1 text-[14px] leading-[1.55] text-[var(--rc-body-muted)]">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
