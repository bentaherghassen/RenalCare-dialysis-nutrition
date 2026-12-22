import React from 'react';
import { ArrowLeft, Mail, Phone, ShieldCheck } from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';

export type ResourcePageKind = 'privacy' | 'terms' | 'medical-notes' | 'support';

interface ResourcePageProps {
  kind: ResourcePageKind;
}

export const ResourcePage: React.FC<ResourcePageProps> = ({ kind }) => {
  const { isAuthenticated, navigateTo, t } = useCareContext();
  const page = t.legalPages.pages[kind];

  const tabs: Array<{ id: ResourcePageKind; label: string }> = [
    { id: 'privacy', label: t.footer.privacyPolicy },
    { id: 'terms', label: t.footer.termsOfUse },
    { id: 'medical-notes', label: t.footer.medicalNotes },
    { id: 'support', label: t.footer.supportCenter },
  ];

  return (
    <div className="space-y-8 pb-8">
      {/* Top Breadcrumb + Section Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigateTo(isAuthenticated ? 'dashboard' : 'landing')}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[10px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] px-3.5 py-2 text-[14px] font-semibold text-[var(--rc-ink)] transition-colors hover:border-[var(--rc-border-strong)]"
        >
          <ArrowLeft className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
          <span>{t.legalPages.backHome}</span>
        </button>

        <nav
          aria-label={t.footer.resourcesHeading}
          className="flex flex-wrap items-center gap-1.5 rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] p-1"
        >
          {tabs.map((tab) => {
            const active = tab.id === kind;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateTo(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                    : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Header */}
      <header className="rounded-[20px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-6 shadow-[var(--rc-shadow-card)] sm:p-10">
        <div className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-[var(--rc-secondary-teal)]">
          <span>{page.kicker}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[var(--rc-text-subtle)]">
            {t.legalPages.lastUpdatedLabel}: {t.legalPages.lastUpdatedDate}
          </span>
        </div>
        <h1 className="mt-3 max-w-3xl text-[clamp(1.9rem,3.4vw,2.65rem)] font-semibold leading-[1.15] tracking-[-0.02em] text-[var(--rc-ink)] [text-wrap:balance]">
          {page.title}
        </h1>
        <p className="mt-3 max-w-[72ch] text-[16px] leading-[1.6] text-[var(--rc-body-muted)]">
          {page.subtitle}
        </p>
      </header>

      {/* Main Content Sections */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {page.sections.map((section) => (
            <section
              key={section.heading}
              className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-6 shadow-[var(--rc-shadow-card)] sm:p-7"
            >
              <h2 className="text-[19px] font-semibold tracking-[-0.01em] text-[var(--rc-ink)]">
                {section.heading}
              </h2>
              <div className="mt-3 space-y-3">
                {section.body.map((paragraph, idx) => (
                  <p
                    key={idx}
                    className="text-[15px] leading-[1.65] text-[var(--rc-body-muted)]"
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
              {section.bullets && section.bullets.length > 0 && (
                <ul className="mt-4 space-y-2.5 border-t border-[var(--rc-hairline)] pt-4">
                  {section.bullets.map((bullet, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-[15px] leading-[1.55] text-[var(--rc-ink)]"
                    >
                      <span
                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--rc-primary)]"
                        aria-hidden="true"
                      />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        {/* Support Sidebar */}
        <aside className="space-y-5 lg:col-span-4">
          <div className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] p-6">
            <div className="flex items-center gap-2.5">
              <ShieldCheck
                className="h-5 w-5 shrink-0 text-[var(--rc-primary)]"
                aria-hidden="true"
              />
              <h2 className="text-[16px] font-semibold text-[var(--rc-ink)]">
                {t.legalPages.contactCtaTitle}
              </h2>
            </div>
            <p className="mt-2 text-[14px] leading-[1.55] text-[var(--rc-body-muted)]">
              {t.legalPages.contactCtaBody}
            </p>

            <div className="mt-5 space-y-3 border-t border-[var(--rc-hairline)] pt-4">
              <a
                href={`mailto:${t.footer.emailValue}`}
                className="flex items-center gap-2.5 text-[14px] font-medium text-[var(--rc-primary)] hover:underline"
              >
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{t.footer.emailValue}</span>
              </a>
              <a
                href={`tel:${t.footer.phoneValue.replace(/[^\d+]/g, '')}`}
                className="flex items-center gap-2.5 text-[14px] font-medium text-[var(--rc-ink)] hover:text-[var(--rc-primary)]"
              >
                <Phone className="h-4 w-4 shrink-0 text-[var(--rc-secondary-teal)]" aria-hidden="true" />
                <span className="tabular-nums-strict">{t.footer.phoneValue}</span>
              </a>
              <p className="text-[12px] text-[var(--rc-text-subtle)]">
                {t.footer.hoursLabel}: {t.footer.hoursValue}
              </p>
            </div>

            {kind !== 'support' && (
              <button
                type="button"
                onClick={() => navigateTo('support')}
                className="mt-5 inline-flex min-h-[42px] w-full items-center justify-center whitespace-nowrap rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-elevated)]"
              >
                {t.legalPages.openSupportPage}
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
