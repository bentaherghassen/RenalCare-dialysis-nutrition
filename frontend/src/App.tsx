/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { CareContextProvider, useCareContext } from './app/providers/CareContextProvider';
import { AppRouter } from './app/router/AppRouter';
import { OnboardingWizardModal } from './features/auth/presentation/components/OnboardingWizardModal';
import { OfflineCacheBanner } from './shared/components/OfflineCacheBanner';
import { SiteFooter } from './shared/components/SiteFooter';
import { TopBar } from './shared/components/TopBar';
import { useSeoMetadata } from './shared/seo/useSeoMetadata';

const AppShell: React.FC = () => {
  const { activeRoute, language } = useCareContext();
  useSeoMetadata(activeRoute, language);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--rc-canvas-warm)] text-[var(--rc-body)]">
      <TopBar />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <OfflineCacheBanner />
        <AppRouter />
      </main>
      <SiteFooter />
      <OnboardingWizardModal />
    </div>
  );
};

export default function App() {
  return (
    <CareContextProvider>
      <AppShell />
    </CareContextProvider>
  );
}
