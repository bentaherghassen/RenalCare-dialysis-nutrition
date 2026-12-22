import { useEffect } from 'react';
import type { AppRoute } from '../../app/providers/CareContextProvider';
import type { AppLanguage } from '../i18n/translations';

interface RouteSeoSpec {
  path: string;
  title: string;
  description: string;
  indexable: boolean;
}

export const PUBLIC_ROUTE_PATHS: Partial<Record<AppRoute, string>> = {
  landing: '/',
  about: '/about',
  pricing: '/pricing',
  privacy: '/privacy',
  terms: '/terms',
  'medical-notes': '/medical-notes',
  support: '/support',
};

const ROUTE_SEO_SPECS: Record<AppRoute, RouteSeoSpec> = {
  landing: {
    path: '/',
    title: 'RenalCare – Kidney Nutrition, Lab & Dialysis Support',
    description:
      'Track potassium, phosphorus, sodium, fluid budgets, bloodwork labs, and dialysis schedules with RenalCare. Safe meal checks and smart reminders.',
    indexable: true,
  },
  about: {
    path: '/about',
    title: 'About RenalCare – Clinical Kidney Care Architecture',
    description:
      'Learn how RenalCare supports CKD, hemodialysis, and peritoneal dialysis patients with structured daily nutrition budgets and lab visibility.',
    indexable: true,
  },
  pricing: {
    path: '/pricing',
    title: 'RenalCare Plans & Clinic Pricing',
    description:
      'Compare free patient nutrition and lab tracking against Care Plus and nephrology clinic team plans on RenalCare.',
    indexable: true,
  },
  privacy: {
    path: '/privacy',
    title: 'Privacy Policy – RenalCare Health Support',
    description:
      'Review how RenalCare isolates account credentials, bloodwork bilans, notification tokens, and messaging webhook secrets.',
    indexable: true,
  },
  terms: {
    path: '/terms',
    title: 'Terms of Use & Conditions – RenalCare',
    description:
      'Read RenalCare platform usage terms, acceptable account security practices, and subscription conditions for patients and care teams.',
    indexable: true,
  },
  'medical-notes': {
    path: '/medical-notes',
    title: 'Medical Notes & Clinical Disclaimers – RenalCare',
    description:
      'Important clinical decision-support boundaries, phosphate binder reminder guidance, and emergency care instructions for dialysis patients.',
    indexable: true,
  },
  support: {
    path: '/support',
    title: 'Support & Care Team Contact – RenalCare',
    description:
      'Reach RenalCare technical support, onboarding help for lab bilans, and mobile companion setup documentation.',
    indexable: true,
  },
  profile: {
    path: '/',
    title: 'Account & Care Profiles – RenalCare',
    description:
      'Sign in, switch active CKD/HD/PD profiles, and manage your RenalCare account email, password, and onboarding setup.',
    indexable: false,
  },
  dashboard: {
    path: '/',
    title: 'Daily Nutrition & Labs Dashboard – RenalCare',
    description:
      'Monitor daily potassium, phosphorus, sodium, protein, and fluid budgets plus monthly lab thresholds on RenalCare.',
    indexable: false,
  },
  'meal-check': {
    path: '/',
    title: 'Meal & Nutrition Label Scanner – RenalCare',
    description:
      'Check foods and scan packaged Nutrition Facts labels for hidden phosphate additives against your daily kidney allowances.',
    indexable: false,
  },
  recipes: {
    path: '/',
    title: 'Kidney-Friendly Recipes – RenalCare',
    description:
      'Browse renal-safe meals tailored for hemodialysis, peritoneal dialysis, and CKD care plans with lower-potassium swaps.',
    indexable: false,
  },
  'care-summary': {
    path: '/',
    title: 'Care Summary & Medication Adherence – RenalCare',
    description:
      'Log meals, fluids, weights, phosphate binder doses, and nephrology visit notes in your RenalCare workspace.',
    indexable: false,
  },
  billing: {
    path: '/',
    title: 'Billing & Clinic Statements – RenalCare',
    description:
      'Inspect itemized dialysis statements, manage saved payment methods, and view payment receipts inside RenalCare.',
    indexable: false,
  },
  assistant: {
    path: '/',
    title: 'RenalCare Care Assistant',
    description:
      'Ask kidney nutrition, phosphate binder timing, and care navigation questions personalized to your active RenalCare profile.',
    indexable: false,
  },
  automations: {
    path: '/',
    title: 'Notifications & Messaging Workflows – RenalCare',
    description:
      'Configure Firebase Cloud Messaging push alerts, email notifications, WhatsApp, and Telegram automations for dialysis care.',
    indexable: false,
  },
};

export function resolveInitialRouteFromPathname(pathname: string): AppRoute {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  switch (normalized) {
    case '/about':
      return 'about';
    case '/pricing':
      return 'pricing';
    case '/privacy':
      return 'privacy';
    case '/terms':
      return 'terms';
    case '/medical-notes':
      return 'medical-notes';
    case '/support':
      return 'support';
    default:
      return 'landing';
  }
}

function upsertMetaTag(
  attr: 'name' | 'property',
  key: string,
  content: string,
): void {
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[${attr}="${key}"]`,
  );
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLinkTag(rel: string, href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function useSeoMetadata(route: AppRoute, language: AppLanguage): void {
  useEffect(() => {
    const spec = ROUTE_SEO_SPECS[route] ?? ROUTE_SEO_SPECS.landing;
    const origin = window.location.origin;
    const canonicalUrl = `${origin}${spec.path}`;
    const absoluteOgImage = `${origin}/og-renalcare.jpg`;

    document.documentElement.lang = language;
    document.title = spec.title;

    upsertMetaTag('name', 'description', spec.description);
    upsertMetaTag(
      'name',
      'robots',
      spec.indexable
        ? 'index, follow, max-image-preview:large'
        : 'noindex, nofollow',
    );

    upsertLinkTag('canonical', canonicalUrl);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('property', 'og:title', spec.title);
    upsertMetaTag('property', 'og:description', spec.description);
    upsertMetaTag('property', 'og:image', absoluteOgImage);

    upsertMetaTag('name', 'twitter:title', spec.title);
    upsertMetaTag('name', 'twitter:description', spec.description);
    upsertMetaTag('name', 'twitter:image', absoluteOgImage);
  }, [route, language]);
}
