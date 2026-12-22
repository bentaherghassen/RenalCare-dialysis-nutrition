import React from 'react';
import { Globe, Moon, Sun, UserRound } from 'lucide-react';
import { AppRoute, useCareContext } from '../../app/providers/CareContextProvider';
import { AppLanguage } from '../i18n/translations';

const LANGUAGES: AppLanguage[] = ['en', 'fr', 'ar'];

export const TopBar: React.FC = () => {
  const {
    activeRoute,
    navigateTo,
    activeProfile,
    currentAccount,
    isAuthenticated,
    theme,
    toggleTheme,
    language,
    setLanguage,
    t,
  } = useCareContext();

  const publicNavItems: { route: AppRoute; label: string }[] = [
    { route: 'landing', label: t.navigation.landing },
    { route: 'about', label: t.navigation.about },
    { route: 'pricing', label: t.navigation.pricing },
  ];

  const authNavItems: { route: AppRoute; label: string }[] = [
    { route: 'dashboard', label: t.navigation.dashboard },
    { route: 'meal-check', label: t.navigation.mealCheck },
    { route: 'care-summary', label: t.navigation.careSummary },
    { route: 'billing', label: t.navigation.billing },
    { route: 'assistant', label: t.navigation.assistant },
    { route: 'automations', label: t.navigation.automations },
  ];

  const navItems = isAuthenticated ? authNavItems : publicNavItems;

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[var(--rc-hairline)] bg-[var(--rc-canvas)]">
      <div className="mx-auto flex h-[60px] max-w-[1200px] items-center justify-between gap-3 px-4 sm:gap-5 sm:px-6">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => navigateTo(isAuthenticated ? 'dashboard' : 'landing')}
          className="shrink-0 whitespace-nowrap rounded-[8px] px-1 py-1 text-[20px] font-semibold tracking-[-0.02em] text-[var(--rc-ink)] transition-colors hover:text-[var(--rc-primary)]"
        >
          {t.brand.name}
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-4 md:flex lg:gap-5"
        >
          {navItems.map((item) => {
            const isActive = activeRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => navigateTo(item.route)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[44px] shrink-0 whitespace-nowrap border-b-2 px-1 text-[15px] font-semibold transition-colors lg:text-[16px] ${
                  isActive
                    ? 'border-[var(--rc-primary)] text-[var(--rc-primary)]'
                    : 'border-transparent text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language switcher, dark mode toggle, and primary auth/profile CTA */}
        <div className="flex shrink-0 items-center gap-2">
          <label className="relative inline-flex items-center">
            <Globe
              className="pointer-events-none absolute start-2.5 h-3.5 w-3.5 text-[var(--rc-body-muted)]"
              aria-hidden="true"
            />
            <select
              aria-label={t.controls.languageAria}
              value={language}
              onChange={(e) => setLanguage(e.target.value as AppLanguage)}
              className="min-h-[40px] cursor-pointer appearance-none rounded-[10px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] ps-7 pe-2.5 text-[13px] font-semibold text-[var(--rc-ink)] transition-colors hover:border-[var(--rc-border-strong)] focus:border-[var(--rc-primary)] focus:outline-none"
            >
              {LANGUAGES.map((code) => (
                <option key={code} value={code}>
                  {t.controls.languageShort[code]}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === 'dark' ? t.controls.switchToLight : t.controls.switchToDark
            }
            aria-pressed={theme === 'dark'}
            title={
              theme === 'dark' ? t.controls.switchToLight : t.controls.switchToDark
            }
            className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-[10px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] text-[var(--rc-ink)] transition-colors hover:border-[var(--rc-border-strong)] hover:bg-[var(--rc-canvas-warm)]"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 shrink-0 text-[var(--rc-status-caution)]" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          {isAuthenticated && currentAccount ? (
            <button
              type="button"
              onClick={() => navigateTo('profile')}
              aria-current={activeRoute === 'profile' ? 'page' : undefined}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] border px-3 py-1.5 text-[14px] font-semibold transition-colors ${
                activeRoute === 'profile'
                  ? 'border-[var(--rc-primary)] bg-[var(--rc-primary-tint)] text-[var(--rc-primary)]'
                  : 'border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]'
              }`}
            >
              <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="max-w-[110px] truncate sm:max-w-none">
                {activeProfile.initials} · {activeProfile.modality}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigateTo('profile')}
              aria-current={activeRoute === 'profile' ? 'page' : undefined}
              className={`inline-flex min-h-[40px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] px-3.5 py-1.5 text-[14px] font-semibold transition-colors ${
                activeRoute === 'profile'
                  ? 'border border-[var(--rc-primary)] bg-[var(--rc-primary-tint)] text-[var(--rc-primary)]'
                  : 'bg-[var(--rc-primary)] text-[var(--rc-on-primary)] hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)]'
              }`}
            >
              {t.navigation.signInCta}
            </button>
          )}
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav
        aria-label="Mobile navigation"
        className="flex items-center justify-around overflow-x-auto border-t border-[var(--rc-divider-soft)] bg-[var(--rc-canvas)] px-1 md:hidden"
      >
        {navItems.map((item) => {
          const isActive = activeRoute === item.route;
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => navigateTo(item.route)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[42px] shrink-0 whitespace-nowrap border-b-2 px-2 text-[13px] font-semibold transition-colors ${
                isActive
                  ? 'border-[var(--rc-primary)] text-[var(--rc-primary)]'
                  : 'border-transparent text-[var(--rc-body-muted)]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};

