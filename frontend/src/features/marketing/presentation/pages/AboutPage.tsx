import React, { useState } from 'react';
import { ArrowRight, Stethoscope } from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';

const ABOUT_IMAGE_PATH = '/src/assets/images/about_care_team_1796659707520.jpg';

export const AboutPage: React.FC = () => {
  const { isAuthenticated, navigateTo, t } = useCareContext();
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="space-y-10 pb-6">
      {/* Editorial Split */}
      <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-[20px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-6 shadow-[var(--rc-shadow-card)] sm:p-10 lg:col-span-6">
          <div className="space-y-4">
            <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--rc-secondary-teal)]">
              {t.about.kicker}
            </p>
            <h1 className="text-[clamp(2rem,3.6vw,2.85rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-[var(--rc-ink)] [text-wrap:balance]">
              {t.about.title}
            </h1>
            <p className="text-[16px] leading-[1.6] text-[var(--rc-body-muted)]">
              {t.about.p1}
            </p>
            <p className="text-[16px] leading-[1.6] text-[var(--rc-body-muted)]">
              {t.about.p2}
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigateTo(isAuthenticated ? 'dashboard' : 'profile')}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2.5 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)]"
            >
              <span>
                {isAuthenticated ? t.about.ctaAuthenticated : t.about.ctaGuest}
              </span>
              <ArrowRight
                className="h-4 w-4 shrink-0 rtl:rotate-180"
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={() => navigateTo('pricing')}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-5 py-2.5 text-[15px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)]"
            >
              {t.about.ctaPricing}
            </button>
          </div>
        </div>

        <div className="relative min-h-[280px] overflow-hidden rounded-[20px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] shadow-[var(--rc-shadow-card)] lg:col-span-6">
          {!imgFailed ? (
            <img
              src={ABOUT_IMAGE_PATH}
              alt="Renal dietitian reviewing personalized daily nutrition targets and lab records with a patient in a bright clinic room"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover lg:h-full"
            />
          ) : (
            <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 bg-[var(--rc-secondary-teal-tint)] p-8 text-center">
              <Stethoscope
                className="h-10 w-10 text-[var(--rc-secondary-teal)]"
                aria-hidden="true"
              />
              <p className="text-[17px] font-semibold text-[var(--rc-ink)]">
                {t.about.fallbackTitle}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Clinical Pillars */}
      <section className="space-y-5">
        <h2 className="text-[24px] font-semibold tracking-[-0.02em] text-[var(--rc-ink)]">
          {t.about.pillarsHeading}
        </h2>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {t.about.pillars.map((pillar) => (
            <article
              key={pillar.index}
              className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-6 shadow-[var(--rc-shadow-card)]"
            >
              <p className="tabular-nums-strict text-[14px] font-semibold text-[var(--rc-primary)]">
                {pillar.index}
              </p>
              <h3 className="mt-2 text-[18px] font-semibold text-[var(--rc-ink)]">
                {pillar.title}
              </h3>
              <p className="mt-2 text-[15px] leading-[1.55] text-[var(--rc-body-muted)]">
                {pillar.body}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Boundary & Safety Notice */}
      <section className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] p-6">
        <h2 className="text-[17px] font-semibold text-[var(--rc-ink)]">
          {t.about.scopeTitle}
        </h2>
        <p className="mt-2 max-w-[78ch] text-[15px] leading-[1.55] text-[var(--rc-body-muted)]">
          {t.about.scopeBody}
        </p>
      </section>
    </div>
  );
};
