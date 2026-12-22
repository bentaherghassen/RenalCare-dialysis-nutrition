import React, { useState } from 'react';
import { ArrowRight, Check, HeartPulse } from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';

const HERO_IMAGE_PATH = '/src/assets/images/hero_renalcare_studio_1796659706408.jpg';

export const LandingPage: React.FC = () => {
  const { isAuthenticated, navigateTo, t } = useCareContext();
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="space-y-12 pb-6">
      {/* Hero Section */}
      <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-[20px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-6 shadow-[var(--rc-shadow-card)] sm:p-10 lg:col-span-6">
          <div className="space-y-5">
            <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--rc-secondary-teal)]">
              {t.landing.kicker}
            </p>
            <h1 className="text-[clamp(2.25rem,4vw,3.35rem)] font-semibold leading-[1.08] tracking-[-0.03em] text-[var(--rc-ink)] [text-wrap:balance]">
              {t.landing.heroTitle}
            </h1>
            <p className="max-w-[58ch] text-[17px] leading-[1.55] text-[var(--rc-body-muted)]">
              {t.landing.heroSubtitle}
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4 pt-4">
            <button
              type="button"
              onClick={() => navigateTo(isAuthenticated ? 'dashboard' : 'profile')}
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-6 py-3 text-[16px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)]"
            >
              <span>
                {isAuthenticated
                  ? t.landing.ctaAuthenticated
                  : t.landing.ctaGuest}
              </span>
              <ArrowRight
                className="h-4 w-4 shrink-0 rtl:rotate-180"
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={() => navigateTo('about')}
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-5 py-3 text-[15px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)]"
            >
              {t.landing.ctaSecondary}
            </button>
          </div>
        </div>

        <div className="relative min-h-[280px] overflow-hidden rounded-[20px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] shadow-[var(--rc-shadow-card)] lg:col-span-6">
          {!heroImgFailed ? (
            <img
              src={HERO_IMAGE_PATH}
              alt="Fresh kidney-friendly berries, steamed green beans, measured water carafe, and hydration chart on a bright kitchen counter"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="h-full w-full object-cover lg:h-full"
            />
          ) : (
            <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 bg-[var(--rc-primary-tint)] p-8 text-center">
              <HeartPulse
                className="h-10 w-10 text-[var(--rc-primary)]"
                aria-hidden="true"
              />
              <p className="text-[17px] font-semibold text-[var(--rc-ink)]">
                {t.landing.fallbackTitle}
              </p>
              <p className="max-w-[34ch] text-[14px] text-[var(--rc-body-muted)]">
                {t.landing.fallbackBody}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Full-Width 4-Column Proof Strip */}
      <section
        aria-label="Clinical platform highlights"
        className="grid grid-cols-1 divide-y divide-[var(--rc-hairline)] rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] shadow-[var(--rc-shadow-card)] sm:grid-cols-2 sm:divide-x sm:divide-y-0 rtl:sm:divide-x-reverse lg:grid-cols-4"
      >
        {t.landing.proofMetrics.map((item) => (
          <div key={item.value} className="p-6">
            <p className="tabular-nums-strict text-[18px] font-semibold tracking-[-0.01em] text-[var(--rc-ink)]">
              {item.value}
            </p>
            <p className="mt-1.5 text-[14px] leading-[1.45] text-[var(--rc-body-muted)]">
              {item.detail}
            </p>
          </div>
        ))}
      </section>

      {/* Asymmetric Bento Capabilities */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="text-[24px] font-semibold leading-[1.2] tracking-[-0.02em] text-[var(--rc-ink)] sm:text-[28px] [text-wrap:balance]">
              {t.landing.capabilitiesHeading}
            </h2>
            <p className="max-w-[66ch] text-[16px] text-[var(--rc-body-muted)]">
              {t.landing.capabilitiesSubheading}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('pricing')}
            className="shrink-0 whitespace-nowrap text-[15px] font-semibold text-[var(--rc-primary)] hover:underline"
          >
            {t.landing.comparePricingCta}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {t.landing.capabilities.map((cap) => (
            <article
              key={cap.index}
              className={`rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-6 shadow-[var(--rc-shadow-card)] ${cap.spanClass}`}
            >
              <p className="tabular-nums-strict text-[14px] font-semibold text-[var(--rc-primary)]">
                {cap.index}
              </p>
              <h3 className="mt-2 text-[19px] font-semibold tracking-[-0.01em] text-[var(--rc-ink)]">
                {cap.title}
              </h3>
              <p className="mt-2 max-w-[62ch] text-[15px] leading-[1.55] text-[var(--rc-body-muted)]">
                {cap.summary}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Conversion & Regimen Fit Section */}
      <section className="rounded-[20px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-6 shadow-[var(--rc-shadow-card)] sm:p-10">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <h2 className="text-[24px] font-semibold leading-[1.2] tracking-[-0.02em] text-[var(--rc-ink)] sm:text-[28px] [text-wrap:balance]">
              {t.landing.conversionTitle}
            </h2>
            <p className="max-w-[60ch] text-[16px] leading-[1.55] text-[var(--rc-body-muted)]">
              {t.landing.conversionSubtitle}
            </p>
            <ul className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
              {t.landing.conversionBullets.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-2 text-[14px] text-[var(--rc-body)]"
                >
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--rc-secondary-teal)]"
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col items-start gap-3 rounded-[16px] bg-[var(--rc-surface-subtle)] p-6 lg:col-span-5">
            <p className="text-[14px] font-semibold text-[var(--rc-ink)]">
              {t.landing.workspaceBoxTitle}
            </p>
            <p className="text-[14px] leading-[1.5] text-[var(--rc-body-muted)]">
              {t.landing.workspaceBoxBody}
            </p>
            <div className="mt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigateTo(isAuthenticated ? 'dashboard' : 'profile')}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2.5 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)]"
              >
                {isAuthenticated
                  ? t.landing.goDashboardCta
                  : t.landing.createAccountCta}
              </button>
              <button
                type="button"
                onClick={() => navigateTo('pricing')}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-4 py-2.5 text-[15px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)]"
              >
                {t.landing.viewPricingCta}
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
