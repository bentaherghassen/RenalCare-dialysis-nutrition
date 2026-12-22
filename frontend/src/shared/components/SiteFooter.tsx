import React from 'react';
import { Clock, Mail, Moon, Phone, Sun } from 'lucide-react';
import { useCareContext } from '../../app/providers/CareContextProvider';
import { AppLanguage } from '../i18n/translations';

const LANGUAGES: AppLanguage[] = ['en', 'fr', 'ar'];

// Placeholder store links — replace with your live App Store & Google Play URLs before publishing
const APPLE_APP_STORE_URL = 'https://apps.apple.com/app/renalcare-placeholder';
const GOOGLE_PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.renalcare.app.placeholder';

export const SiteFooter: React.FC = () => {
  const {
    isAuthenticated,
    navigateTo,
    theme,
    toggleTheme,
    language,
    setLanguage,
    t,
  } = useCareContext();

  return (
    <footer className="no-print border-t border-[var(--rc-hairline)] bg-[var(--rc-canvas)]">
      <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-12">
          {/* Column 1: Brand & Mobile App Downloads */}
          <div className="space-y-5 lg:col-span-4">
            <div className="space-y-1.5">
              <p className="text-[17px] font-semibold tracking-tight text-[var(--rc-ink)]">
                {t.brand.name}
              </p>
              <p className="text-[13px] font-medium text-[var(--rc-secondary-teal)]">
                {t.brand.subtitle}
              </p>
              <p className="max-w-[38ch] pt-1 text-[14px] leading-[1.55] text-[var(--rc-body-muted)]">
                {t.footer.tagline}
              </p>
            </div>

            <div className="space-y-2.5">
              <p className="text-[13px] font-semibold text-[var(--rc-ink)]">
                {t.footer.appsHeading}
              </p>
              <p className="text-[13px] text-[var(--rc-text-subtle)]">
                {t.footer.appsSubtitle}
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <a
                  href={APPLE_APP_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-store-link="apple-app-store"
                  className="inline-flex min-h-[46px] shrink-0 items-center gap-2.5 rounded-[12px] border border-[#24292f] bg-[#16191d] px-3.5 py-2 text-white transition-colors hover:bg-[#232830] dark:border-[var(--rc-border-strong)] dark:bg-[var(--rc-surface-elevated)] dark:text-[var(--rc-ink)] dark:hover:bg-[var(--rc-surface-subtle)]"
                >
                  <svg
                    className="h-5 w-5 shrink-0"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
                  </svg>
                  <span className="flex flex-col text-start leading-tight">
                    <span className="whitespace-nowrap text-[10px] font-medium opacity-80">
                      {t.footer.appleBadgeTop}
                    </span>
                    <span className="whitespace-nowrap text-[14px] font-semibold tracking-tight">
                      {t.footer.appleBadgeBottom}
                    </span>
                  </span>
                </a>

                <a
                  href={GOOGLE_PLAY_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-store-link="google-play"
                  className="inline-flex min-h-[46px] shrink-0 items-center gap-2.5 rounded-[12px] border border-[#24292f] bg-[#16191d] px-3.5 py-2 text-white transition-colors hover:bg-[#232830] dark:border-[var(--rc-border-strong)] dark:bg-[var(--rc-surface-elevated)] dark:text-[var(--rc-ink)] dark:hover:bg-[var(--rc-surface-subtle)]"
                >
                  <svg
                    className="h-5 w-5 shrink-0"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      fill="#34A853"
                      d="M3.609 1.814L13.792 12 3.61 22.186a1.75 1.75 0 0 1-.609-1.335V3.149c0-.517.224-.998.609-1.335z"
                    />
                    <path
                      fill="#4285F4"
                      d="M17.22 8.572L13.792 12l3.428 3.428 3.876-2.208c.823-.47.823-1.67 0-2.14l-3.876-2.508z"
                    />
                    <path
                      fill="#FBBC04"
                      d="M3.609 22.186L13.792 12l3.428 3.428-11.86 6.762c-.638.364-1.367.299-1.751-.004z"
                    />
                    <path
                      fill="#EA4335"
                      d="M17.22 8.572L5.36 1.81c-.384-.303-1.113-.368-1.751.004L13.792 12l3.428-3.428z"
                    />
                  </svg>
                  <span className="flex flex-col text-start leading-tight">
                    <span className="whitespace-nowrap text-[10px] font-medium opacity-80">
                      {t.footer.googleBadgeTop}
                    </span>
                    <span className="whitespace-nowrap text-[14px] font-semibold tracking-tight">
                      {t.footer.googleBadgeBottom}
                    </span>
                  </span>
                </a>
              </div>
            </div>
          </div>

          {/* Column 2: Platform Links */}
          <nav aria-label={t.footer.platformHeading} className="space-y-3 lg:col-span-2">
            <h2 className="text-[14px] font-semibold text-[var(--rc-ink)]">
              {t.footer.platformHeading}
            </h2>
            <ul className="space-y-2.5">
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('landing')}
                  className="text-[14px] font-medium text-[var(--rc-body-muted)] transition-colors hover:text-[var(--rc-ink)] hover:underline"
                >
                  {t.navigation.landing}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('about')}
                  className="text-[14px] font-medium text-[var(--rc-body-muted)] transition-colors hover:text-[var(--rc-ink)] hover:underline"
                >
                  {t.navigation.about}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('pricing')}
                  className="text-[14px] font-medium text-[var(--rc-body-muted)] transition-colors hover:text-[var(--rc-ink)] hover:underline"
                >
                  {t.navigation.pricing}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo(isAuthenticated ? 'dashboard' : 'profile')}
                  className="text-[14px] font-semibold text-[var(--rc-primary)] hover:underline"
                >
                  {isAuthenticated ? t.navigation.workspace : t.navigation.signInCta}
                </button>
              </li>
            </ul>
          </nav>

          {/* Column 3: Legal, Policies & Medical Notes Quick Links */}
          <nav aria-label={t.footer.resourcesHeading} className="space-y-3 lg:col-span-3">
            <h2 className="text-[14px] font-semibold text-[var(--rc-ink)]">
              {t.footer.resourcesHeading}
            </h2>
            <ul className="space-y-2.5">
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('privacy')}
                  className="text-start text-[14px] font-medium text-[var(--rc-body-muted)] transition-colors hover:text-[var(--rc-ink)] hover:underline"
                >
                  {t.footer.privacyPolicy}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('terms')}
                  className="text-start text-[14px] font-medium text-[var(--rc-body-muted)] transition-colors hover:text-[var(--rc-ink)] hover:underline"
                >
                  {t.footer.termsOfUse}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('medical-notes')}
                  className="text-start text-[14px] font-medium text-[var(--rc-body-muted)] transition-colors hover:text-[var(--rc-ink)] hover:underline"
                >
                  {t.footer.medicalNotes}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('support')}
                  className="text-start text-[14px] font-medium text-[var(--rc-body-muted)] transition-colors hover:text-[var(--rc-ink)] hover:underline"
                >
                  {t.footer.supportCenter}
                </button>
              </li>
            </ul>
          </nav>

          {/* Column 4: Patient & Clinic Support Contacts (Dummy) */}
          <div className="space-y-3 lg:col-span-3">
            <h2 className="text-[14px] font-semibold text-[var(--rc-ink)]">
              {t.footer.supportHeading}
            </h2>
            <div className="space-y-2.5 text-[14px]">
              <div className="space-y-0.5">
                <p className="text-[12px] text-[var(--rc-text-subtle)]">{t.footer.emailLabel}</p>
                <a
                  href={`mailto:${t.footer.emailValue}`}
                  className="inline-flex items-center gap-2 font-medium text-[var(--rc-primary)] hover:underline"
                >
                  <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="break-all">{t.footer.emailValue}</span>
                </a>
              </div>

              <div className="space-y-0.5">
                <p className="text-[12px] text-[var(--rc-text-subtle)]">{t.footer.phoneLabel}</p>
                <a
                  href={`tel:${t.footer.phoneValue.replace(/[^\d+]/g, '')}`}
                  className="tabular-nums-strict inline-flex items-center gap-2 font-medium text-[var(--rc-ink)] hover:text-[var(--rc-primary)]"
                >
                  <Phone
                    className="h-4 w-4 shrink-0 text-[var(--rc-secondary-teal)]"
                    aria-hidden="true"
                  />
                  <span dir="ltr">{t.footer.phoneValue}</span>
                </a>
              </div>

              <div className="space-y-0.5">
                <p className="text-[12px] text-[var(--rc-text-subtle)]">
                  {t.footer.nurseLineLabel}
                </p>
                <a
                  href={`tel:${t.footer.nurseLineValue.replace(/[^\d+]/g, '')}`}
                  className="tabular-nums-strict inline-flex items-center gap-2 font-medium text-[var(--rc-ink)] hover:text-[var(--rc-primary)]"
                >
                  <Phone
                    className="h-4 w-4 shrink-0 text-[var(--rc-secondary-teal)]"
                    aria-hidden="true"
                  />
                  <span dir="ltr">{t.footer.nurseLineValue}</span>
                </a>
              </div>

              <div className="flex items-center gap-2 pt-0.5 text-[13px] text-[var(--rc-text-subtle)]">
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {t.footer.hoursLabel}: {t.footer.hoursValue}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Legal Notice & Theme / Language Preferences */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--rc-hairline)] pt-6">
          <div className="space-y-1">
            <p className="text-[13px] font-medium text-[var(--rc-ink)]">
              {t.footer.copyrightLine}
            </p>
            <p className="text-[12px] text-[var(--rc-text-subtle)]">
              {t.footer.nonEmergencyLine}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={theme === 'dark'}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-ink)] transition-colors hover:border-[var(--rc-border-strong)]"
            >
              {theme === 'dark' ? (
                <Sun
                  className="h-3.5 w-3.5 shrink-0 text-[var(--rc-status-caution)]"
                  aria-hidden="true"
                />
              ) : (
                <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {theme === 'dark' ? t.controls.lightLabel : t.controls.darkLabel}
              </span>
            </button>

            <div
              role="group"
              aria-label={t.controls.languageAria}
              className="inline-flex rounded-[10px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] p-0.5"
            >
              {LANGUAGES.map((code) => {
                const selected = language === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLanguage(code)}
                    aria-pressed={selected}
                    className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-[8px] px-2.5 text-[13px] font-semibold transition-colors ${
                      selected
                        ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                        : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
                    }`}
                  >
                    {t.controls.languages[code]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
