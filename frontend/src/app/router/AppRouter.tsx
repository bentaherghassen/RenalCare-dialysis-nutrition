import React from 'react';
import { Lock } from 'lucide-react';
import { useCareContext } from '../providers/CareContextProvider';
import { ProfileSwitchPage } from '../../features/auth/presentation/pages/ProfileSwitchPage';
import { AssistantPage } from '../../features/home/presentation/pages/AssistantPage';
import { AutomationsPage } from '../../features/home/presentation/pages/AutomationsPage';
import { BillingPage } from '../../features/home/presentation/pages/BillingPage';
import { CareSummaryPage } from '../../features/home/presentation/pages/CareSummaryPage';
import { DashboardPage } from '../../features/home/presentation/pages/DashboardPage';
import { MealCheckPage } from '../../features/home/presentation/pages/MealCheckPage';
import { RecipesPage } from '../../features/home/presentation/pages/RecipesPage';
import { AboutPage } from '../../features/marketing/presentation/pages/AboutPage';
import { LandingPage } from '../../features/marketing/presentation/pages/LandingPage';
import { PricingPage } from '../../features/marketing/presentation/pages/PricingPage';
import { ResourcePage } from '../../features/marketing/presentation/pages/ResourcePage';

export const AppRouter: React.FC = () => {
  const { activeRoute, isAuthenticated, navigateTo, t } = useCareContext();

  if (activeRoute === 'landing') {
    return <LandingPage />;
  }
  if (activeRoute === 'about') {
    return <AboutPage />;
  }
  if (activeRoute === 'pricing') {
    return <PricingPage />;
  }
  if (
    activeRoute === 'privacy' ||
    activeRoute === 'terms' ||
    activeRoute === 'medical-notes' ||
    activeRoute === 'support'
  ) {
    return <ResourcePage kind={activeRoute} />;
  }
  if (activeRoute === 'profile') {
    return <ProfileSwitchPage />;
  }

  if (!isAuthenticated) {
    return (
      <div className="space-y-6">
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-primary-tint)] p-5">
          <div className="flex items-start gap-3">
            <Lock
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--rc-primary)]"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-[17px] font-semibold text-[var(--rc-ink)]">
                {t.authGate.title}
              </h2>
              <p className="text-[14px] text-[var(--rc-body-muted)]">
                {t.authGate.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('landing')}
            className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
          >
            {t.authGate.backToHome}
          </button>
        </section>
        <ProfileSwitchPage />
      </div>
    );
  }

  switch (activeRoute) {
    case 'meal-check':
      return <MealCheckPage />;
    case 'recipes':
      return <RecipesPage />;
    case 'care-summary':
      return <CareSummaryPage />;
    case 'billing':
      return <BillingPage />;
    case 'assistant':
      return <AssistantPage />;
    case 'automations':
      return <AutomationsPage />;
    case 'dashboard':
    default:
      return <DashboardPage />;
  }
};

