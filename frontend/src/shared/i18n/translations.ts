export type AppLanguage = 'en' | 'fr' | 'ar';
export type ThemeMode = 'light' | 'dark';

export interface AppTranslations {
  brand: {
    name: string;
    subtitle: string;
  };
  controls: {
    switchToDark: string;
    switchToLight: string;
    darkLabel: string;
    lightLabel: string;
    languageAria: string;
    languages: Record<AppLanguage, string>;
    languageShort: Record<AppLanguage, string>;
  };
  disclaimer: {
    title: string;
    body: string;
  };
  offline: {
    title: string;
    subtitle: string;
    changeSingular: string;
    changePlural: string;
  };
  authGate: {
    title: string;
    subtitle: string;
    backToHome: string;
  };
  navigation: {
    landing: string;
    about: string;
    pricing: string;
    signInCta: string;
    dashboard: string;
    mealCheck: string;
    recipes: string;
    careSummary: string;
    billing: string;
    assistant: string;
    automations: string;
    profileSwitch: string;
    workspace: string;
  };
  landing: {
    kicker: string;
    heroTitle: string;
    heroSubtitle: string;
    ctaAuthenticated: string;
    ctaGuest: string;
    ctaSecondary: string;
    fallbackTitle: string;
    fallbackBody: string;
    proofMetrics: Array<{ value: string; detail: string }>;
    capabilitiesHeading: string;
    capabilitiesSubheading: string;
    comparePricingCta: string;
    capabilities: Array<{ index: string; title: string; summary: string; spanClass: string }>;
    conversionTitle: string;
    conversionSubtitle: string;
    conversionBullets: string[];
    workspaceBoxTitle: string;
    workspaceBoxBody: string;
    createAccountCta: string;
    goDashboardCta: string;
    viewPricingCta: string;
  };
  about: {
    kicker: string;
    title: string;
    p1: string;
    p2: string;
    ctaAuthenticated: string;
    ctaGuest: string;
    ctaPricing: string;
    fallbackTitle: string;
    pillarsHeading: string;
    pillars: Array<{ index: string; title: string; body: string }>;
    scopeTitle: string;
    scopeBody: string;
  };
  pricing: {
    kicker: string;
    title: string;
    subtitle: string;
    monthly: string;
    annual: string;
    perMonth: string;
    popularBadge: string;
    standardBadge: string;
    manageBilling: string;
    selectedNoticeSuffix: string;
    openBilling: string;
    tiers: Array<{
      id: string;
      name: string;
      subtitle: string;
      monthlyPrice: number;
      annualMonthlyPrice: number;
      unitLabel: string;
      featured?: boolean;
      ctaLabel: string;
      features: string[];
    }>;
    faqHeading: string;
    faqs: Array<{ q: string; a: string }>;
  };
  auth: {
    pageTitle: string;
    pageSubtitle: string;
    signedInBadge: string;
    createHdProfileBtn: string;
    openDashboardBtn: string;
    signOutBtn: string;
    registerHeading: string;
    registerSubtitle: string;
    loginHeading: string;
    loginSubtitle: string;
    tabCreateAccount: string;
    tabSignIn: string;
    googleContinueTitle: string;
    googleSignInTitle: string;
    googleContinueDesc: string;
    googleSignInDesc: string;
    googleBtnLabel: string;
    googleConnecting: string;
    orDivider: string;
    fullNameLabel: string;
    emailLabel: string;
    passwordRegLabel: string;
    passwordLoginLabel: string;
    includeHdCheckboxTitle: string;
    includeHdCheckboxDesc: string;
    createAccountHdCta: string;
    createAccountCta: string;
    creatingAccount: string;
    forgotPasswordLink: string;
    signInBtn: string;
    signingIn: string;
    recoveryBadge: string;
    recoveryHeading: string;
    recoverySubtitleRequest: string;
    recoverySubtitleConfirm: string;
    backToSignIn: string;
    sendCodeBtn: string;
    sendingCode: string;
    haveCodeBtn: string;
    codeLabel: string;
    newPasswordLabel: string;
    confirmPasswordLabel: string;
    resendCodeBtn: string;
    resetPasswordBtn: string;
    resettingPassword: string;
    googleRecoveryTitle: string;
    googleRecoveryDesc: string;
    googleVerifyBtn: string;
    accountProfilesHeading: string;
    sampleProfilesHeading: string;
    signInToUse: string;
  };
  dashboard: {
    pageTitle: string;
    pageSubtitle: string;
    switchProfile: string;
    cadenceLabel: string;
    cadenceOptions: {
      dialysis_day: string;
      non_dialysis_day: string;
      daily_pd: string;
      standard_ckd: string;
    };
    checkMealCta: string;
    quickContactTitle: string;
    quickContactSubtitle: string;
    callNephrologist: string;
    callEmergency: string;
    dial911: string;
  };
  mealCheck: {
    pageTitle: string;
    pageSubtitle: string;
  };
  recipes: {
    pageTitle: string;
    pageSubtitle: string;
  };
  careSummary: {
    pageTitle: string;
    pageSubtitle: string;
  };
  billing: {
    pageTitle: string;
    pageSubtitle: string;
  };
  assistant: {
    pageTitle: string;
    pageSubtitle: string;
  };
  statusLabels: {
    safe: string;
    caution: string;
    alert: string;
    info: string;
  };
  footer: {
    tagline: string;
    platformHeading: string;
    resourcesHeading: string;
    supportHeading: string;
    appsHeading: string;
    appsSubtitle: string;
    privacyPolicy: string;
    termsOfUse: string;
    medicalNotes: string;
    supportCenter: string;
    emailLabel: string;
    emailValue: string;
    phoneLabel: string;
    phoneValue: string;
    nurseLineLabel: string;
    nurseLineValue: string;
    hoursLabel: string;
    hoursValue: string;
    appleBadgeTop: string;
    appleBadgeBottom: string;
    googleBadgeTop: string;
    googleBadgeBottom: string;
    copyrightLine: string;
    nonEmergencyLine: string;
  };
  legalPages: {
    backHome: string;
    lastUpdatedLabel: string;
    lastUpdatedDate: string;
    contactCtaTitle: string;
    contactCtaBody: string;
    openSupportPage: string;
    pages: Record<
      'privacy' | 'terms' | 'medical-notes' | 'support',
      {
        kicker: string;
        title: string;
        subtitle: string;
        sections: Array<{
          heading: string;
          body: string[];
          bullets?: string[];
        }>;
      }
    >;
  };
}

export const TRANSLATIONS: Record<AppLanguage, AppTranslations> = {
  en: {
    brand: {
      name: 'RenalCare',
      subtitle: 'Health & nutrition decision support',
    },
    controls: {
      switchToDark: 'Switch to dark mode',
      switchToLight: 'Switch to light mode',
      darkLabel: 'Dark',
      lightLabel: 'Light',
      languageAria: 'Select application language',
      languages: {
        en: 'English',
        fr: 'Français',
        ar: 'العربية',
      },
      languageShort: {
        en: 'EN',
        fr: 'FR',
        ar: 'AR',
      },
    },
    disclaimer: {
      title: 'Clinical Decision-Support Notice',
      body: 'Daily targets and nutrition estimates shown here support personal kidney-care monitoring. Always follow your nephrologist and renal dietitian’s prescribed care plan before changing fluid, mineral, or medication routines.',
    },
    offline: {
      title: 'No internet connection — Offline local cache active',
      subtitle:
        'Your health metrics, lab panels, medication schedules, and clinical notes remain saved locally and editable on this device.',
      changeSingular: 'change saved locally',
      changePlural: 'changes saved locally',
    },
    authGate: {
      title: 'Sign in or create an account to open your care workspace',
      subtitle:
        'Today’s Plan, Meal Check, Log & Summary, Billing, Care Chat, and Automations are available to signed-in users.',
      backToHome: 'Back to Home',
    },
    navigation: {
      landing: 'Home',
      about: 'About',
      pricing: 'Pricing',
      signInCta: 'Sign In',
      dashboard: 'Today’s Plan',
      mealCheck: 'Meal Check',
      recipes: 'Recipes',
      careSummary: 'Log & Summary',
      billing: 'Billing',
      assistant: 'Care Chat',
      automations: 'Automations',
      profileSwitch: 'Care Profile',
      workspace: 'Workspace',
    },
    landing: {
      kicker: 'RenalCare Clinical Decision Support · CKD · Hemodialysis · PD',
      heroTitle: 'Calm daily kidney nutrition and dialysis tracking.',
      heroSubtitle:
        'Know exactly how much potassium, phosphorus, sodium, protein, and fluid room remains today—paired with binder reminders, lab threshold checks, and custom Hemodialysis profiles.',
      ctaAuthenticated: 'Open Today’s Plan',
      ctaGuest: 'Create Account & HD Profile',
      ctaSecondary: 'How RenalCare Works',
      fallbackTitle: 'Daily Fluid & Mineral Guidance',
      fallbackBody:
        'Clear daily targets built around your prescribed CKD, HD, or PD regimen.',
      proofMetrics: [
        {
          value: '5 Minerals & Fluid',
          detail: 'Daily potassium, phosphorus, sodium, protein, and fluid room',
        },
        {
          value: '3 Care Modalities',
          detail: 'Dialysis-day & non-dialysis targets for HD, PD, and CKD',
        },
        {
          value: '6-Month PDFs',
          detail: 'Exportable clinical summaries and lab threshold alerts',
        },
        {
          value: 'Local-First Cache',
          detail: 'Health logs, binders, and clinic contacts stay readable offline',
        },
      ],
      capabilitiesHeading:
        'Built around real clinic visits and between-session decisions',
      capabilitiesSubheading:
        'Every tool inside the patient workspace unlocks when you sign in or create your HD care profile.',
      comparePricingCta: 'Compare Patient & Clinic Plans',
      capabilities: [
        {
          index: '01.',
          title: 'Dialysis-Day & Off-Day Budgets',
          summary:
            'Switch smoothly between Hemodialysis treatment days and interdialytic rest days. Remaining allowances update after every meal, drink, or dry-weight check.',
          spanClass: 'lg:col-span-2',
        },
        {
          index: '02.',
          title: 'Meal Check & Label Scanner',
          summary:
            'Spot hidden phosphate ("PHOS") additives, verify potassium per serving, and choose lower-impact food swaps before ordering or cooking.',
          spanClass: 'lg:col-span-1',
        },
        {
          index: '03.',
          title: 'Medications, Refills & Lab Alerts',
          summary:
            'Track mealtime phosphate binders, monitor remaining pill counts, and receive threshold alerts when serum potassium or phosphorus exceeds target ranges.',
          spanClass: 'lg:col-span-1',
        },
        {
          index: '04.',
          title: 'Physician Summaries & Clinic Billing',
          summary:
            'Generate 6-month clinical PDFs for your nephrologist, keep dietitian questions organized, and review itemized clinic statements in one account.',
          spanClass: 'lg:col-span-2',
        },
      ],
      conversionTitle:
        'Start your personalized Hemodialysis care workspace in under two minutes',
      conversionSubtitle:
        'Set your treatment days, vascular access, dry weight, and clinic allowances once. Access your full daily log, meal checker, recipe book, billing statements, and care assistant anytime.',
      conversionBullets: [
        'Mon / Wed / Fri or Tue / Thu / Sat HD schedules',
        'Automatic non-dialysis-day nutrient caps',
        'Nephrologist & emergency quick-call storage',
        'Switch between multiple care profiles seamlessly',
      ],
      workspaceBoxTitle: 'Patient Access & Account Workspace',
      workspaceBoxBody:
        'Sign in to access Today’s Plan, Meal Check, Log & Summary, Clinic Billing, and Care Chat.',
      createAccountCta: 'Create Account',
      goDashboardCta: 'Go to Dashboard',
      viewPricingCta: 'View Pricing',
    },
    about: {
      kicker: 'About RenalCare · Clinical Design Philosophy',
      title:
        'Designed with renal dietitians for clarity during complex care plans.',
      p1: 'Living with chronic kidney disease or managing three-times-weekly hemodialysis involves hundreds of small daily decisions—how much fluid fits before Wednesday’s treatment, when to take a phosphate binder, and which lab trends to bring up with your nephrologist.',
      p2: 'RenalCare replaces scattered paper sheets with one calm, high-legibility companion built around your prescribed dry weight, mineral caps, and clinic schedule.',
      ctaAuthenticated: 'Return to Dashboard',
      ctaGuest: 'Create Account & HD Profile',
      ctaPricing: 'Explore Pricing',
      fallbackTitle: 'Built for Care-Team Alignment',
      pillarsHeading:
        'How our decision-support model supports patients and clinicians',
      pillars: [
        {
          index: '01.',
          title: 'Regimen-Aware Nutrient Math',
          body: 'Hemodialysis, Peritoneal Dialysis, and non-dialysis Stage 3–5 CKD carry very different protein and fluid rules. RenalCare keeps dialysis-day and rest-day targets distinct so patients never guess from generic diet charts.',
        },
        {
          index: '02.',
          title: 'Additive & Fluid Visibility First',
          body: 'Hidden inorganic phosphate salts absorb nearly twice as fast as natural food phosphorus. Our Meal Check workflow and label scanner call out "PHOS" additives and room-temperature liquid volume before consumption.',
        },
        {
          index: '03.',
          title: 'Offline Continuity Between Clinic Visits',
          body: 'Patients often log fluid intake and questions in waiting rooms or at home without reliable Wi-Fi. Health logs, lab panels, medication refill reminders, and clinical notes stay cached locally and sync cleanly.',
        },
      ],
      scopeTitle: 'Clinical Decision-Support Scope',
      scopeBody:
        'RenalCare organizes daily intake estimates, medication schedules, and clinic notes to support shared conversations with your care team. It does not prescribe medication dosages or replace medical advice from your nephrologist and registered renal dietitian.',
    },
    pricing: {
      kicker: 'Transparent Patient & Clinic Pricing',
      title: 'Simple plans built to keep daily care accessible.',
      subtitle:
        'Core nutrition, fluid, and Hemodialysis profile tracking is free for patients. Upgrade anytime for extended clinical PDFs and clinic coordination.',
      monthly: 'Monthly',
      annual: 'Annual (Save 25%)',
      perMonth: '/ month',
      popularBadge: 'Most Popular for HD Patients',
      standardBadge: 'Care Plan',
      manageBilling: 'Manage in Billing',
      selectedNoticeSuffix:
        'selected. You can manage clinic statements and payment methods inside Billing.',
      openBilling: 'Open Billing',
      tiers: [
        {
          id: 'patient-core',
          name: 'Patient Core',
          subtitle:
            'Essential daily nutrition & fluid tracking for personal kidney care.',
          monthlyPrice: 0,
          annualMonthlyPrice: 0,
          unitLabel: 'Forever free for patients',
          ctaLabel: 'Create Free Account',
          features: [
            '1 custom Hemodialysis (HD) care profile',
            'Daily potassium, phosphorus, sodium, protein & fluid budgets',
            'Can I Eat This? meal check & lower-impact food swaps',
            'Offline-cached logs, binder reminders & quick clinic contacts',
          ],
        },
        {
          id: 'renalcare-plus',
          name: 'RenalCare Plus',
          subtitle:
            'Full clinical summary, label scanning, and multi-profile family support.',
          monthlyPrice: 12,
          annualMonthlyPrice: 9,
          unitLabel: 'per patient / month',
          featured: true,
          ctaLabel: 'Start Plus with HD Profile',
          features: [
            'Unlimited saved HD care profiles in one account',
            'Nutrition Facts camera scanner for "PHOS" additive checks',
            '6-Month Clinical Summary PDF export for physician visits',
            'Lab threshold-breach alerts, refill tracking & Care Chat',
          ],
        },
        {
          id: 'clinic-team',
          name: 'Clinic & Care Team',
          subtitle:
            'Shared tools for nephrology offices and outpatient dialysis dietitians.',
          monthlyPrice: 49,
          annualMonthlyPrice: 39,
          unitLabel: 'per clinician seat / month',
          ctaLabel: 'Set Up Clinic Account',
          features: [
            'Standardized HD, PD & CKD target templates for new patients',
            'Patient billing statements, receipts & HSA/ACH payment workflows',
            '6-month longitudinal creatinine, BUN, K+ & PO4 lab review',
            'Priority onboarding support for clinic staff',
          ],
        },
      ],
      faqHeading: 'Common billing & access questions',
      faqs: [
        {
          q: 'Do I need an account to access the nutrition and billing workspace?',
          a: 'Yes. Today’s Plan, Meal Check, Log & Summary, Clinic Billing, and Care Chat are protected behind sign-in so your personal HD profile and lab notes stay private.',
        },
        {
          q: 'Can I create my Hemodialysis profile when registering?',
          a: 'Yes. During account creation you can set your HD schedule, dry weight, vascular access, and daily allowances so your dashboard opens directly to your plan.',
        },
      ],
    },
    auth: {
      pageTitle: 'Account & Care Profiles',
      pageSubtitle:
        'Create your private RenalCare account, configure your 3-step dialysis plan, and manage saved care profiles.',
      signedInBadge: 'Signed-in Patient Account',
      createHdProfileBtn: 'Create HD Care Profile',
      openDashboardBtn: 'Open Dashboard',
      signOutBtn: 'Sign Out',
      registerHeading: 'Create Patient Account & HD Care Profile',
      registerSubtitle:
        'Save your own Hemodialysis care plan, targets, and clinic contact details directly on the RenalCare server.',
      loginHeading: 'Sign In to Your Account',
      loginSubtitle: 'Access your saved HD care profiles from your account.',
      tabCreateAccount: 'Create Account',
      tabSignIn: 'Sign In',
      googleContinueTitle: 'Continue with Google Account',
      googleSignInTitle: 'Quick Sign-In with Google',
      googleContinueDesc:
        'Creates your account using your Google name and email, including your HD profile settings below if checked.',
      googleSignInDesc: 'Sign in using your connected Google Account.',
      googleBtnLabel: 'Sign in with Google',
      googleConnecting: 'Connecting...',
      orDivider: 'or use email and password',
      fullNameLabel: 'Full Name',
      emailLabel: 'Email Address',
      passwordRegLabel: 'Password (8+ chars)',
      passwordLoginLabel: 'Password',
      includeHdCheckboxTitle: 'Create an HD Care Profile with this account',
      includeHdCheckboxDesc:
        'Configure your Hemodialysis schedule, dry weight, and daily nutrient limits now so your dashboard opens directly into your HD plan.',
      createAccountHdCta: 'Create Account & HD Profile',
      createAccountCta: 'Create Account',
      creatingAccount: 'Creating Account...',
      forgotPasswordLink: 'Forgot password?',
      signInBtn: 'Sign In',
      signingIn: 'Signing In...',
      recoveryBadge: 'Account Recovery',
      recoveryHeading: 'Reset Your Password',
      recoverySubtitleRequest:
        'Request a 6-digit email verification code or verify ownership using Google Sign-In.',
      recoverySubtitleConfirm:
        'Enter the 6-digit code sent to your email and choose a new password.',
      backToSignIn: 'Back to Sign In',
      sendCodeBtn: 'Send Verification Code',
      sendingCode: 'Sending Code...',
      haveCodeBtn: 'Enter Code or Use Google',
      codeLabel: '6-Digit Verification Code',
      newPasswordLabel: 'New Password (8+ chars)',
      confirmPasswordLabel: 'Confirm New Password',
      resendCodeBtn: 'Resend Code',
      resetPasswordBtn: 'Reset Password',
      resettingPassword: 'Resetting Password...',
      googleRecoveryTitle: 'Or verify ownership with Google',
      googleRecoveryDesc:
        'Enter and confirm your new password above, then verify your email directly with Google Sign-In.',
      googleVerifyBtn: 'Verify email with Google',
      accountProfilesHeading: 'Your Account Care Profiles',
      sampleProfilesHeading: 'Sample Care Profiles',
      signInToUse: 'Sign In to Use',
    },
    dashboard: {
      pageTitle: 'Today’s Nutrition & Fluid',
      pageSubtitle:
        'Review your remaining daily room across potassium, phosphorus, sodium, protein, and fluid before deciding on your next meal.',
      switchProfile: 'Switch care profile',
      cadenceLabel: 'Session Context',
      cadenceOptions: {
        dialysis_day: 'Dialysis Day',
        non_dialysis_day: 'Non-Dialysis Day',
        daily_pd: 'Daily PD Regimen',
        standard_ckd: 'Standard CKD Plan',
      },
      checkMealCta: 'Check a Meal or Drink',
      quickContactTitle: 'Quick Contact · Nephrologist & Emergency',
      quickContactSubtitle: 'One-tap calling for kidney care office and urgent family contact.',
      callNephrologist: 'Call Nephrologist',
      callEmergency: 'Call Emergency Contact',
      dial911: 'Dial 911',
    },
    mealCheck: {
      pageTitle: 'Can I Eat This?',
      pageSubtitle:
        'Select a food or drink to see how it fits your remaining daily allowance and view lower-impact alternatives.',
    },
    recipes: {
      pageTitle: 'Renal Recipe Book',
      pageSubtitle:
        'Kidney-friendly recipes ranked to fit your active daily potassium, phosphorus, sodium, protein, and fluid limits.',
    },
    careSummary: {
      pageTitle: 'Quick Log & Care-Team Summary',
      pageSubtitle:
        'Record approximate fluid, meal, or weight entries and prepare a concise snapshot for your renal dietitian or clinic visit.',
    },
    billing: {
      pageTitle: 'Billing & Clinic Payments',
      pageSubtitle:
        'Review itemized dialysis, lab, and clinic statements, manage saved payment methods, and settle balances securely.',
    },
    assistant: {
      pageTitle: 'RenalCare Assistant',
      pageSubtitle:
        'Ask questions about your remaining daily potassium, phosphorus, and fluid budgets, medication refills, or clinic billing.',
    },
    statusLabels: {
      safe: 'Within target',
      caution: 'Near limit',
      alert: 'Above target',
      info: 'Care guidance',
    },
    footer: {
      tagline:
        'Calm daily potassium, phosphorus, sodium, protein, and fluid tracking for CKD, hemodialysis, and peritoneal dialysis patients.',
      platformHeading: 'Platform',
      resourcesHeading: 'Quick Links & Notices',
      supportHeading: 'Patient & Clinic Support',
      appsHeading: 'Get the Mobile App',
      appsSubtitle: 'Sync medication reminders and quick logs across iOS and Android.',
      privacyPolicy: 'Privacy Policy',
      termsOfUse: 'Terms of Use & Conditions',
      medicalNotes: 'Medical Notes & Disclaimers',
      supportCenter: 'Help & Support Desk',
      emailLabel: 'Support Email',
      emailValue: 'support@renalcare-health.example',
      phoneLabel: 'Patient Helpline',
      phoneValue: '+1 (800) 555-0199',
      nurseLineLabel: 'Clinician Support Line',
      nurseLineValue: '+1 (800) 555-0148',
      hoursLabel: 'Hours',
      hoursValue: 'Mon–Fri · 08:00 AM – 06:00 PM',
      appleBadgeTop: 'Download on the',
      appleBadgeBottom: 'App Store',
      googleBadgeTop: 'GET IT ON',
      googleBadgeBottom: 'Google Play',
      copyrightLine: '© 2026 RenalCare Clinical Support. All rights reserved.',
      nonEmergencyLine: 'Decision-support tool only — call 911 or your local emergency number for urgent symptoms.',
    },
    legalPages: {
      backHome: 'Back to Home',
      lastUpdatedLabel: 'Last updated',
      lastUpdatedDate: 'December 2026',
      contactCtaTitle: 'Need assistance with your RenalCare account?',
      contactCtaBody: 'Reach our support desk by email or phone during clinic business hours.',
      openSupportPage: 'View Support Options',
      pages: {
        privacy: {
          kicker: 'Legal · Data Stewardship & Patient Confidentiality',
          title: 'Privacy Policy',
          subtitle:
            'How RenalCare isolates, stores, and protects your demographics, bloodwork bilan records, meal logs, and notification preferences.',
          sections: [
            {
              heading: '01. Strict Per-Account Workspace Isolation',
              body: [
                'Every care profile, daily nutrition log, lab panel, medication schedule, and clinical note is tied exclusively to your authenticated account identifier.',
                'Signed-in users can view, edit, export, and delete only their own care profiles. Cross-account profile requests are rejected at the server boundary.',
              ],
            },
            {
              heading: '02. Information You Provide',
              body: ['RenalCare stores only the clinical context required to calculate daily care allowances:'],
              bullets: [
                'Account details (full name, email address, hashed password credentials, or verified Google OAuth identifier).',
                'Care profile parameters (modality HD/PD/CKD, dialysis schedule, weight, blood type, and clinician-prescribed nutrient ceilings).',
                'Optional bloodwork values (potassium, phosphorus, calcium, creatinine, hemoglobin, albumin) and daily food/fluid entries.',
                'Optional paired WhatsApp phone numbers, Telegram chat identifiers, and Firebase Cloud Messaging (FCM) device tokens for reminders.',
              ],
            },
            {
              heading: '03. AI Label Scanning & Bilan Document Parsing',
              body: [
                'When you upload a nutrition label photo or lab bilan PDF/image, files are transmitted over HTTPS exclusively to the RenalCare server and forwarded to Google Gemini for structured extraction.',
                'Uploaded raw images and PDFs are processed transiently in memory and are not shared across patient accounts.',
              ],
            },
            {
              heading: '04. Security Controls & Retention',
              body: [
                'Passwords and verification codes are salted and hashed with cryptographic scrypt, session tokens are signed via HMAC-SHA256, and webhook requests validate constant-time signatures.',
                'You may delete any care profile at any time from Care Profile settings, which atomically removes associated workspace logs, schedules, and messaging links.',
              ],
            },
          ],
        },
        terms: {
          kicker: 'Legal · Terms of Use & Service Conditions',
          title: 'Terms of Use & Conditions',
          subtitle:
            'Rules governing patient and clinic use of RenalCare web, mobile companion, and messaging automation features.',
          sections: [
            {
              heading: '01. Acceptance & Account Eligibility',
              body: [
                'By creating a RenalCare account or accessing a patient workspace, you agree to provide accurate registration details and safeguard your sign-in credentials.',
                'Accounts are intended for personal kidney-care tracking or authorized caregiver and nephrology team coordination.',
              ],
            },
            {
              heading: '02. Intended Decision-Support Scope',
              body: [
                'RenalCare is a nutrition tracking, medication reminder, and care coordination software tool. Use of this platform does not establish a doctor-patient relationship.',
                'All fluid caps, potassium ceilings, binder timings, and lab alerts must reflect targets confirmed by your licensed nephrologist or renal dietitian.',
              ],
            },
            {
              heading: '03. Acceptable Use & External Messaging',
              body: ['When enabling WhatsApp, Telegram, or push notifications, you agree to:'],
              bullets: [
                'Pair only phone numbers, Telegram chats, and devices you own or are authorized to manage.',
                'Avoid uploading unlawful content or third-party medical files without patient consent.',
                'Refrain from automated scraping, credential stuffing, or probing protected workspace routes.',
              ],
            },
            {
              heading: '04. Subscriptions, Invoices & Availability',
              body: [
                'Core patient tracking remains free. Paid patient or clinic plans and displayed sample billing receipts are governed by the active plan terms shown on the Pricing and Billing pages.',
                'Scheduled maintenance or external carrier outages (WhatsApp, Telegram, Apple/Google push services) may temporarily delay alert delivery; always rely on your prescribed schedule as primary.',
              ],
            },
          ],
        },
        'medical-notes': {
          kicker: 'Clinical Governance · Medical Notes & Safety Boundaries',
          title: 'Medical Notes & Clinical Disclaimers',
          subtitle:
            'Important clinical context behind RenalCare mineral budgets, additive alerts, lab thresholds, and dialysis cadence rules.',
          sections: [
            {
              heading: '01. Not a Substitute for Medical Care or Emergency Services',
              body: [
                'If you experience chest pain, severe shortness of breath, sudden weakness, confusion, dangerously high serum potassium, or dialysis access bleeding, dial 911 (or your local emergency number) immediately.',
                'Do not delay seeking medical attention based on estimates, recipe rankings, or AI Care Chat responses displayed in RenalCare.',
              ],
            },
            {
              heading: '02. Modality & Dialysis-Day Adjustments',
              body: ['Nutrient budgets differ fundamentally across renal care regimens:'],
              bullets: [
                'Hemodialysis (HD): Protein requirements are elevated on dialysis and non-dialysis days to offset dialytic amino acid loss, while fluid and potassium remain tightly capped between sessions.',
                'Peritoneal Dialysis (PD): Often permits higher daily potassium and protein goals depending on peritoneal transport type and residual urine output.',
                'Non-Dialysis CKD: Protein is frequently moderated alongside sodium and phosphorus control to preserve remaining filtration.',
              ],
            },
            {
              heading: '03. Inorganic Phosphate Additives ("PHOS") & Label Limits',
              body: [
                'Inorganic phosphate salts (such as phosphoric acid, sodium phosphate, and pyrophosphates) are absorbed at nearly 90–100% compared with 40–60% for natural food phosphorus, and many nutrition panels omit exact phosphorus milligrams.',
                'RenalCare flags ingredient lists containing "PHOS" terms separately from estimated total milligrams—always check processed meats, colas, baked mixes, and dairy alternatives carefully.',
              ],
            },
            {
              heading: '04. Automated Bilan & Lab Threshold Alerts',
              body: [
                'AI-extracted bilan PDF/photo numbers use standardized SI conversions (e.g., creatinine umol/L to mg/dL, urea mmol/L to BUN mg/dL). Always verify extracted numbers against your laboratory printout before saving.',
                'Default critical alert banners trigger when potassium exceeds 5.5 mEq/L, phosphorus exceeds 5.8 mg/dL, or hemoglobin drops below 9.5 g/dL, unless individualized otherwise by your clinician.',
              ],
            },
          ],
        },
        support: {
          kicker: 'Help Center · Dummy Contact Directory',
          title: 'Patient & Clinic Support',
          subtitle:
            'Dummy support contact details, clinic desk hours, and quick guidance for onboarding, bilan uploads, and mobile app pairing.',
          sections: [
            {
              heading: '01. Support Directory (Placeholder Contact Details)',
              body: [
                'Use the placeholder contact channels below for documentation or update them before production deployment:',
              ],
              bullets: [
                'Email Support: support@renalcare-health.example (24h response target on business days)',
                'Patient Helpline: +1 (800) 555-0199 (Mon–Fri, 08:00 AM – 06:00 PM)',
                'Clinic & Dietitian Onboarding Desk: +1 (800) 555-0148',
                'Clinic Mailing Address (Dummy): 420 Harbor Medical Plaza, Suite 310, Boston, MA 02110',
              ],
            },
            {
              heading: '02. Common Questions',
              body: [
                'Bilan Auto-Fill: Step 2 of account setup accepts PDF blood test files and camera photos up to 8 MB and converts SI units automatically.',
                'Mobile Companion & Push Alerts: Download the iOS or Android companion app from the store links in the footer and sign in with your existing RenalCare account to sync schedules.',
              ],
            },
          ],
        },
      },
    },
  },
  fr: {
    brand: {
      name: 'RenalCare',
      subtitle: 'Aide à la décision nutritionnelle et rénale',
    },
    controls: {
      switchToDark: 'Passer en mode sombre',
      switchToLight: 'Passer en mode clair',
      darkLabel: 'Sombre',
      lightLabel: 'Clair',
      languageAria: 'Choisir la langue de l’application',
      languages: {
        en: 'English',
        fr: 'Français',
        ar: 'العربية',
      },
      languageShort: {
        en: 'EN',
        fr: 'FR',
        ar: 'AR',
      },
    },
    disclaimer: {
      title: 'Avis d’aide à la décision clinique',
      body: 'Les objectifs quotidiens et estimations alimentaires présentés ici facilitent votre suivi personnel. Suivez toujours le protocole prescrit par votre néphrologue et votre diététicien(ne) rénal(e).',
    },
    offline: {
      title: 'Hors ligne — Cache local actif',
      subtitle:
        'Vos mesures de santé, bilans biologiques, rappels de médicaments et notes cliniques restent enregistrés et modifiables sur cet appareil.',
      changeSingular: 'modification locale',
      changePlural: 'modifications locales',
    },
    authGate: {
      title: 'Connectez-vous ou créez un compte pour accéder à votre espace de soin',
      subtitle:
        'Le plan du jour, l’analyse des repas, le journal clinique, la facturation, l’assistant et les automatisations sont réservés aux utilisateurs connectés.',
      backToHome: 'Retour à l’accueil',
    },
    navigation: {
      landing: 'Accueil',
      about: 'À propos',
      pricing: 'Tarifs',
      signInCta: 'Connexion',
      dashboard: 'Plan du jour',
      mealCheck: 'Repas',
      recipes: 'Recettes',
      careSummary: 'Journal & Bilan',
      billing: 'Facturation',
      assistant: 'Assistant',
      automations: 'Automatisations',
      profileSwitch: 'Profil de soin',
      workspace: 'Espace de soin',
    },
    landing: {
      kicker: 'Aide à la décision clinique RenalCare · MRC · Hémodialyse · DP',
      heroTitle: 'Suivi serein de la nutrition rénale et de la dialyse au quotidien.',
      heroSubtitle:
        'Visualisez exactement votre marge restante en potassium, phosphore, sodium, protéines et liquides—avec rappels de chélateurs, alertes biologiques et profils d’hémodialyse personnalisés.',
      ctaAuthenticated: 'Ouvrir le plan du jour',
      ctaGuest: 'Créer un compte & profil HD',
      ctaSecondary: 'Découvrir RenalCare',
      fallbackTitle: 'Repères quotidiens hydriques et minéraux',
      fallbackBody:
        'Des objectifs clairs adaptés à votre protocole MRC, HD ou DP.',
      proofMetrics: [
        {
          value: '5 Minéraux & Eau',
          detail: 'Marge quotidienne potassium, phosphore, sodium, protéines et liquides',
        },
        {
          value: '3 Modalités',
          detail: 'Objectifs jours de dialyse et sans dialyse pour HD, DP et MRC',
        },
        {
          value: 'Bilans PDF 6 mois',
          detail: 'Synthèses cliniques exportables et alertes de seuils biologiques',
        },
        {
          value: 'Cache hors ligne',
          detail: 'Journaux, traitements et contacts restent accessibles sans réseau',
        },
      ],
      capabilitiesHeading:
        'Conçu pour les consultations et les décisions entre deux séances',
      capabilitiesSubheading:
        'Tous les outils de l’espace patient sont accessibles dès votre connexion ou la création de votre profil HD.',
      comparePricingCta: 'Comparer les formules Patient & Clinique',
      capabilities: [
        {
          index: '01.',
          title: 'Budgets Jours de Dialyse & Repos',
          summary:
            'Basculez entre vos jours de séance d’hémodialyse et les jours sans dialyse. Les marges restantes se mettent à jour après chaque repas, boisson ou pesée.',
          spanClass: 'lg:col-span-2',
        },
        {
          index: '02.',
          title: 'Vérificateur & Scanner d’étiquettes',
          summary:
            'Détectez les additifs phosphatés (« PHOS »), vérifiez le potassium par portion et trouvez des alternatives plus douces avant de cuisiner.',
          spanClass: 'lg:col-span-1',
        },
        {
          index: '03.',
          title: 'Médicaments, Renouvellements & Alertes',
          summary:
            'Suivez vos chélateurs de phosphore aux repas, le stock de comprimés restant et recevez une alerte lorsque la kaliémie ou la phosphorémie dépasse la cible.',
          spanClass: 'lg:col-span-1',
        },
        {
          index: '04.',
          title: 'Synthèses Médecin & Facturation',
          summary:
            'Exportez un PDF clinique sur 6 mois pour votre néphrologue, centralisez vos questions diététiques et réglez vos relevés dans un seul compte.',
          spanClass: 'lg:col-span-2',
        },
      ],
      conversionTitle:
        'Démarrez votre espace d’hémodialyse personnalisé en moins de deux minutes',
      conversionSubtitle:
        'Configurez une fois vos jours de séance, votre abord vasculaire, votre poids sec et vos plafonds cliniques pour retrouver tout votre suivi à tout moment.',
      conversionBullets: [
        'Plannings HD Lun / Mer / Ven ou Mar / Jeu / Sam',
        'Plafonds ajustés automatiquement hors dialyse',
        'Appels rapides néphrologue et urgence enregistrés',
        'Navigation fluide entre plusieurs profils de soin',
      ],
      workspaceBoxTitle: 'Accès Patient & Espace Personnel',
      workspaceBoxBody:
        'Connectez-vous pour accéder au Plan du jour, Repas, Journal & Bilan, Facturation et Assistant.',
      createAccountCta: 'Créer un compte',
      goDashboardCta: 'Aller au tableau de bord',
      viewPricingCta: 'Voir les tarifs',
    },
    about: {
      kicker: 'À propos de RenalCare · Philosophie clinique',
      title:
        'Conçu avec des diététiciens rénaux pour clarifier les plans de soin complexes.',
      p1: 'Vivre avec une maladie rénale chronique ou gérer trois séances hebdomadaires d’hémodialyse implique des dizaines de micro-décisions quotidiennes : volume hydrique restant, prise des chélateurs de phosphore et suivi des bilans sanguins.',
      p2: 'RenalCare remplace les feuilles éparses par un compagnon lisible et apaisant centré sur votre poids sec, vos seuils minéraux et votre calendrier de soins.',
      ctaAuthenticated: 'Retour au tableau de bord',
      ctaGuest: 'Créer un compte & profil HD',
      ctaPricing: 'Découvrir les tarifs',
      fallbackTitle: 'Pensé pour la coordination de soin',
      pillarsHeading:
        'Comment notre modèle soutient patients et équipes soignantes',
      pillars: [
        {
          index: '01.',
          title: 'Calculs nutritionnels adaptés au protocole',
          body: 'L’hémodialyse, la dialyse péritonéale et la MRC stades 3–5 sans dialyse imposent des règles distinctes en protéines et liquides. RenalCare sépare clairement les jours avec et sans dialyse.',
        },
        {
          index: '02.',
          title: 'Priorité aux additifs et aux apports hydriques',
          body: 'Les sels de phosphate inorganiques s’absorbent près de deux fois plus vite que le phosphore naturel. Notre vérificateur signale les additifs « PHOS » et le volume liquide réel.',
        },
        {
          index: '03.',
          title: 'Continuité hors ligne entre les visites',
          body: 'Enregistrez vos apports hydriques et questions en salle d’attente ou à domicile même sans Wi-Fi : vos journaux, bilans et notes restent stockés localement.',
        },
      ],
      scopeTitle: 'Périmètre d’aide à la décision clinique',
      scopeBody:
        'RenalCare organise vos estimations d’apports, prises de médicaments et notes de consultation. Il ne prescrit pas de posologies et ne remplace pas l’avis de votre néphrologue.',
    },
    pricing: {
      kicker: 'Tarification transparente Patient & Clinique',
      title: 'Des formules simples pour un suivi accessible au quotidien.',
      subtitle:
        'Le suivi nutritionnel, hydrique et le profil d’hémodialyse de base sont gratuits pour les patients.',
      monthly: 'Mensuel',
      annual: 'Annuel (-25%)',
      perMonth: '/ mois',
      popularBadge: 'Le plus choisi en hémodialyse',
      standardBadge: 'Formule de soin',
      manageBilling: 'Gérer dans Facturation',
      selectedNoticeSuffix:
        'sélectionné. Vous pouvez gérer vos relevés et moyens de paiement dans Facturation.',
      openBilling: 'Ouvrir Facturation',
      tiers: [
        {
          id: 'patient-core',
          name: 'Patient Essentiel',
          subtitle:
            'Suivi nutritionnel et hydrique quotidien pour votre soin rénal personnel.',
          monthlyPrice: 0,
          annualMonthlyPrice: 0,
          unitLabel: 'Gratuit à vie pour les patients',
          ctaLabel: 'Créer un compte gratuit',
          features: [
            '1 profil personnalisé d’hémodialyse (HD)',
            'Budgets potassium, phosphore, sodium, protéines et liquides',
            'Vérificateur de repas et alternatives à moindre impact',
            'Journaux hors ligne, rappels et contacts rapides clinique',
          ],
        },
        {
          id: 'renalcare-plus',
          name: 'RenalCare Plus',
          subtitle:
            'Bilans cliniques complets, scan d’étiquettes et profils familiaux multiples.',
          monthlyPrice: 12,
          annualMonthlyPrice: 9,
          unitLabel: 'par patient / mois',
          featured: true,
          ctaLabel: 'Démarrer Plus avec profil HD',
          features: [
            'Profils d’hémodialyse illimités dans un même compte',
            'Scanner caméra d’étiquettes pour repérer les additifs PHOS',
            'Export PDF Bilan Clinique 6 mois pour le néphrologue',
            'Alertes de seuils biologiques, renouvellements & Assistant',
          ],
        },
        {
          id: 'clinic-team',
          name: 'Clinique & Équipe',
          subtitle:
            'Outils partagés pour cabinets de néphrologie et centres de dialyse.',
          monthlyPrice: 49,
          annualMonthlyPrice: 39,
          unitLabel: 'par praticien / mois',
          ctaLabel: 'Configurer un compte clinique',
          features: [
            'Modèles d’objectifs HD, DP et MRC prêts pour nouveaux patients',
            'Relevés de facturation, reçus et paiements HSA/ACH',
            'Suivi longitudinal 6 mois créatinine, urée, K+ et phosphore',
            'Accompagnement prioritaire des équipes soignantes',
          ],
        },
      ],
      faqHeading: 'Questions fréquentes sur l’accès et la facturation',
      faqs: [
        {
          q: 'Faut-il un compte pour accéder à l’espace nutrition et facturation ?',
          a: 'Oui. Le plan du jour, le vérificateur de repas, le journal clinique, la facturation et l’assistant sont protégés par connexion pour préserver la confidentialité de vos données.',
        },
        {
          q: 'Puis-je créer mon profil d’hémodialyse dès l’inscription ?',
          a: 'Oui. Lors de la création du compte, renseignez votre rythme de séances, votre poids sec, votre abord vasculaire et vos seuils quotidiens.',
        },
      ],
    },
    auth: {
      pageTitle: 'Compte & Profils de soin',
      pageSubtitle:
        'Créez votre compte privé, configurez votre parcours en 3 étapes et gérez vos profils de soin enregistrés.',
      signedInBadge: 'Compte patient connecté',
      createHdProfileBtn: 'Créer un profil HD',
      openDashboardBtn: 'Ouvrir le tableau de bord',
      signOutBtn: 'Se déconnecter',
      registerHeading: 'Créer un compte patient & profil HD',
      registerSubtitle:
        'Enregistrez votre plan d’hémodialyse, vos cibles nutritionnelles et vos contacts médicaux sur le serveur RenalCare.',
      loginHeading: 'Connexion à votre compte',
      loginSubtitle: 'Accédez à vos profils de soin HD enregistrés.',
      tabCreateAccount: 'Créer un compte',
      tabSignIn: 'Connexion',
      googleContinueTitle: 'Continuer avec Google',
      googleSignInTitle: 'Connexion rapide avec Google',
      googleContinueDesc:
        'Crée votre compte avec votre nom et e-mail Google, ainsi que le profil HD ci-dessous si coché.',
      googleSignInDesc: 'Connectez-vous avec votre compte Google associé.',
      googleBtnLabel: 'Se connecter avec Google',
      googleConnecting: 'Connexion...',
      orDivider: 'ou par e-mail et mot de passe',
      fullNameLabel: 'Nom complet',
      emailLabel: 'Adresse e-mail',
      passwordRegLabel: 'Mot de passe (8+ caractères)',
      passwordLoginLabel: 'Mot de passe',
      includeHdCheckboxTitle: 'Créer un profil d’hémodialyse (HD) avec ce compte',
      includeHdCheckboxDesc:
        'Définissez votre planning d’hémodialyse, poids sec et limites quotidiennes dès maintenant.',
      createAccountHdCta: 'Créer le compte & profil HD',
      createAccountCta: 'Créer le compte',
      creatingAccount: 'Création en cours...',
      forgotPasswordLink: 'Mot de passe oublié ?',
      signInBtn: 'Se connecter',
      signingIn: 'Connexion...',
      recoveryBadge: 'Récupération de compte',
      recoveryHeading: 'Réinitialiser le mot de passe',
      recoverySubtitleRequest:
        'Recevez un code de vérification à 6 chiffres par e-mail ou confirmez votre identité via Google.',
      recoverySubtitleConfirm:
        'Saisissez le code à 6 chiffres reçu par e-mail et choisissez un nouveau mot de passe.',
      backToSignIn: 'Retour à la connexion',
      sendCodeBtn: 'Envoyer le code',
      sendingCode: 'Envoi en cours...',
      haveCodeBtn: 'J’ai déjà un code / Google',
      codeLabel: 'Code à 6 chiffres',
      newPasswordLabel: 'Nouveau mot de passe (8+ car.)',
      confirmPasswordLabel: 'Confirmer le mot de passe',
      resendCodeBtn: 'Renvoyer le code',
      resetPasswordBtn: 'Réinitialiser',
      resettingPassword: 'Mise à jour...',
      googleRecoveryTitle: 'Ou vérifier via Google',
      googleRecoveryDesc:
        'Saisissez votre nouveau mot de passe ci-dessus puis validez votre e-mail avec Google.',
      googleVerifyBtn: 'Vérifier l’e-mail avec Google',
      accountProfilesHeading: 'Vos profils de soin enregistrés',
      sampleProfilesHeading: 'Profils de démonstration',
      signInToUse: 'Connectez-vous pour utiliser',
    },
    dashboard: {
      pageTitle: 'Nutrition & Liquides du jour',
      pageSubtitle:
        'Consultez votre marge restante en potassium, phosphore, sodium, protéines et eau avant votre prochain repas.',
      switchProfile: 'Changer de profil',
      cadenceLabel: 'Contexte de séance',
      cadenceOptions: {
        dialysis_day: 'Jour de dialyse',
        non_dialysis_day: 'Jour sans dialyse',
        daily_pd: 'Protocole DP quotidien',
        standard_ckd: 'Plan MRC standard',
      },
      checkMealCta: 'Vérifier un repas ou boisson',
      quickContactTitle: 'Contact rapide · Néphrologue & Urgence',
      quickContactSubtitle: 'Appel direct vers votre centre de néphrologie et contact d’urgence.',
      callNephrologist: 'Appeler le néphrologue',
      callEmergency: 'Appeler l’urgence',
      dial911: 'Appeler le 911',
    },
    mealCheck: {
      pageTitle: 'Puis-je manger ceci ?',
      pageSubtitle:
        'Sélectionnez un aliment ou scannez une étiquette pour vérifier son impact sur vos limites du jour.',
    },
    recipes: {
      pageTitle: 'Carnet de recettes rénales',
      pageSubtitle:
        'Recettes adaptées classées selon vos limites quotidiennes de potassium, phosphore, sodium, protéines et liquides.',
    },
    careSummary: {
      pageTitle: 'Journal rapide & Bilan clinique',
      pageSubtitle:
        'Notez vos apports et préparez une synthèse claire pour votre néphrologue ou diététicien(ne).',
    },
    billing: {
      pageTitle: 'Facturation & Paiements clinique',
      pageSubtitle:
        'Consultez vos relevés détaillés de dialyse et laboratoire, gérez vos moyens de paiement et réglez en ligne.',
    },
    assistant: {
      pageTitle: 'Assistant RenalCare',
      pageSubtitle:
        'Posez vos questions sur vos budgets minéraux, renouvellements de traitements ou relevés de facturation.',
    },
    statusLabels: {
      safe: 'Dans la cible',
      caution: 'Proche limite',
      alert: 'Hors cible',
      info: 'Conseil clinique',
    },
    footer: {
      tagline:
        'Suivi serein du potassium, du phosphore, du sodium, des protéines et des liquides pour les patients MRC, hémodialysés et en dialyse péritonéale.',
      platformHeading: 'Plateforme',
      resourcesHeading: 'Liens rapides & Mentions',
      supportHeading: 'Support Patients & Cliniques',
      appsHeading: 'Application mobile',
      appsSubtitle: 'Synchronisez vos rappels de médicaments et suivis sur iOS et Android.',
      privacyPolicy: 'Politique de confidentialité',
      termsOfUse: 'Conditions d’utilisation',
      medicalNotes: 'Notes médicales & Avertissements',
      supportCenter: 'Centre d’aide & Support',
      emailLabel: 'E-mail support',
      emailValue: 'support@renalcare-health.example',
      phoneLabel: 'Assistance patients',
      phoneValue: '+1 (800) 555-0199',
      nurseLineLabel: 'Ligne équipes soignantes',
      nurseLineValue: '+1 (800) 555-0148',
      hoursLabel: 'Horaires',
      hoursValue: 'Lun–Ven · 08h00 – 18h00',
      appleBadgeTop: 'Télécharger dans',
      appleBadgeBottom: 'l’App Store',
      googleBadgeTop: 'DISPONIBLE SUR',
      googleBadgeBottom: 'Google Play',
      copyrightLine: '© 2026 RenalCare Clinical Support. Tous droits réservés.',
      nonEmergencyLine: 'Outil d’aide à la décision uniquement — appelez le 15 / 112 / 911 en cas d’urgence vitale.',
    },
    legalPages: {
      backHome: 'Retour à l’accueil',
      lastUpdatedLabel: 'Dernière mise à jour',
      lastUpdatedDate: 'Décembre 2026',
      contactCtaTitle: 'Besoin d’aide avec votre compte RenalCare ?',
      contactCtaBody: 'Contactez notre équipe support par e-mail ou par téléphone aux horaires d’ouverture.',
      openSupportPage: 'Voir les contacts support',
      pages: {
        privacy: {
          kicker: 'Juridique · Confidentialité des données de santé',
          title: 'Politique de confidentialité',
          subtitle:
            'Comment RenalCare isole, stocke et protège vos informations cliniques, bilans biologiques, repas et préférences de rappel.',
          sections: [
            {
              heading: '01. Isolation stricte par compte utilisateur',
              body: [
                'Chaque profil de soin, journal alimentaire, bilan mensuel, traitement et note clinique est rattaché exclusivement à votre identifiant de compte authentifié.',
                'Seul l’utilisateur connecté peut consulter, modifier ou supprimer ses propres profils.',
              ],
            },
            {
              heading: '02. Données collectées',
              body: ['RenalCare enregistre uniquement les éléments nécessaires au suivi personnalisé :'],
              bullets: [
                'Identifiants de compte (nom complet, e-mail, mot de passe chiffré par scrypt ou identifiant Google vérifié).',
                'Paramètres cliniques (modalité HD/DP/MRC, rythme de dialyse, poids sec, groupe sanguin, seuils journaliers).',
                'Valeurs biologiques saisies ou extraites (K+, phosphore, calcium, créatinine, hémoglobine, albumine).',
                'Numéro WhatsApp, identifiant Telegram ou jeton FCM renseignés volontairement pour les rappels.',
              ],
            },
            {
              heading: '03. Analyse IA des étiquettes et bilans PDF',
              body: [
                'Les photos d’étiquettes alimentaires et bilans PDF/images sont envoyés via HTTPS au serveur RenalCare pour analyse structurée par Gemini.',
                'Les fichiers importés ne sont pas partagés entre comptes.',
              ],
            },
            {
              heading: '04. Sécurité et suppression',
              body: [
                'Les jetons de session sont signés par HMAC-SHA256 et vérifiés en temps constant. Vous pouvez supprimer un profil à tout moment, effaçant immédiatement ses journaux et liens associés.',
              ],
            },
          ],
        },
        terms: {
          kicker: 'Juridique · Conditions générales d’utilisation',
          title: 'Conditions d’utilisation',
          subtitle:
            'Règles applicables à l’utilisation du portail web, de l’application mobile et des automatisations de messagerie RenalCare.',
          sections: [
            {
              heading: '01. Accès au compte et sécurité',
              body: [
                'En créant un compte RenalCare, vous vous engagez à fournir des informations exactes et à préserver la confidentialité de vos identifiants.',
              ],
            },
            {
              heading: '02. Cadre d’aide à la décision',
              body: [
                'RenalCare est un outil de suivi nutritionnel et d’organisation de soins. Il ne remplace pas une consultation médicale ni la prescription de votre néphrologue ou diététicien(ne).',
              ],
            },
            {
              heading: '03. Messagerie et usage responsable',
              body: ['Lors de l’activation de WhatsApp, Telegram ou des notifications push :'],
              bullets: [
                'Associez uniquement des numéros ou appareils dont vous êtes propriétaire ou mandataire autorisé.',
                'N’importez pas de documents sans l’accord du patient concerné.',
                'Respectez l’intégrité technique des routes API et webhooks.',
              ],
            },
          ],
        },
        'medical-notes': {
          kicker: 'Gouvernance clinique · Notes médicales',
          title: 'Notes médicales & Avertissements',
          subtitle:
            'Précisions cliniques sur les budgets minéraux, les additifs phosphatés (PHOS), les seuils d’alerte et les jours de dialyse.',
          sections: [
            {
              heading: '01. Situations d’urgence',
              body: [
                'En cas de douleur thoracique, essoufflement aigu, faiblesse brutale ou saignement de l’abord vasculaire, appelez immédiatement les secours (15 / 112 / 911).',
              ],
            },
            {
              heading: '02. Différences selon la modalité (HD / DP / MRC)',
              body: ['Les plafonds varient selon votre protocole :'],
              bullets: [
                'Hémodialyse (HD) : apports protéiques augmentés avec limitation stricte des liquides et du potassium entre deux séances.',
                'Dialyse péritonéale (DP) : tolérance hydrique et potassique souvent élargie selon la diurèse résiduelle.',
                'MRC non dialysée : modération protéique, sodique et phosphatée adaptée à la fonction rénale restante.',
              ],
            },
            {
              heading: '03. Additifs phosphatés inorganiques (« PHOS »)',
              body: [
                'Les phosphates ajoutés sont absorbés à près de 90–100 %, bien plus que le phosphore naturel. Vérifiez systématiquement les listes d’ingrédients même si le tableau nutritionnel n’indique pas le phosphore.',
              ],
            },
            {
              heading: '04. Extraction automatique de bilan sanguin',
              body: [
                'Les conversions SI (ex. créatinine µmol/L vers mg/dL, urée mmol/L vers BUN mg/dL) doivent toujours être relues par rapport à votre compte-rendu officiel de laboratoire avant validation.',
              ],
            },
          ],
        },
        support: {
          kicker: 'Centre d’aide · Coordonnées fictives',
          title: 'Support Patients & Cliniques',
          subtitle:
            'Coordonnées d’assistance de démonstration à personnaliser, horaires d’accueil et réponses rapides sur la configuration.',
          sections: [
            {
              heading: '01. Coordonnées de support (modifiables)',
              body: ['Canaux de contact fictifs préconfigurés pour vos tests :'],
              bullets: [
                'E-mail : support@renalcare-health.example',
                'Téléphone Patients : +1 (800) 555-0199 (Lun–Ven, 08h00 – 18h00)',
                'Ligne Équipes Soignantes : +1 (800) 555-0148',
                'Adresse clinique (exemple) : 420 Harbor Medical Plaza, Bureau 310',
              ],
            },
            {
              heading: '02. Application mobile & Bilan IA',
              body: [
                'Utilisez les liens App Store et Google Play du pied de page (liens factices à remplacer par vos URLs publiées) et importez vos bilans PDF jusqu’à 8 Mo dès l’étape 2 de l’inscription.',
              ],
            },
          ],
        },
      },
    },
  },
  ar: {
    brand: {
      name: 'RenalCare',
      subtitle: 'دعم القرار الغذائي والسريري لمرضى الكلى',
    },
    controls: {
      switchToDark: 'التبديل إلى الوضع الداكن',
      switchToLight: 'التبديل إلى الوضع الفاتح',
      darkLabel: 'داكن',
      lightLabel: 'فاتح',
      languageAria: 'اختر لغة التطبيق',
      languages: {
        en: 'English',
        fr: 'Français',
        ar: 'العربية',
      },
      languageShort: {
        en: 'EN',
        fr: 'FR',
        ar: 'AR',
      },
    },
    disclaimer: {
      title: 'تنبيه لدعم القرار السريري',
      body: 'الأهداف اليومية وتقديرات الأطعمة المعروضة هنا لدعم متابعتك الصحية اليومية. التزم دائماً بخطة طبيب الكلى وأخصائي التغذية العلاجية قبل تعديل السوائل أو المعادن أو الأدوية.',
    },
    offline: {
      title: 'لا يوجد اتصال بالإنترنت — التخزين المحلي نشط',
      subtitle:
        'تبقى قياساتك الصحية ونتائج التحاليل وجداول الأدوية والملاحظات السريرية محفوظة وقابلة للتعديل على هذا الجهاز.',
      changeSingular: 'تغيير محفوظ محلياً',
      changePlural: 'تغييرات محفوظة محلياً',
    },
    authGate: {
      title: 'سجّل الدخول أو أنشئ حساباً لفتح مساحة الرعاية الخاصة بك',
      subtitle:
        'تتوفر خطة اليوم وفحص الوجبات والسجل والملخص والفواتير والمساعد والأتمتة للمستخدمين المسجلين.',
      backToHome: 'العودة للرئيسية',
    },
    navigation: {
      landing: 'الرئيسية',
      about: 'حول',
      pricing: 'الأسعار',
      signInCta: 'تسجيل الدخول',
      dashboard: 'خطة اليوم',
      mealCheck: 'فحص الوجبة',
      recipes: 'الوصفات',
      careSummary: 'السجل والملخص',
      billing: 'الفواتير',
      assistant: 'المساعد',
      automations: 'الأتمتة',
      profileSwitch: 'ملف الرعاية',
      workspace: 'مساحة العمل',
    },
    landing: {
      kicker: 'دعم القرار السريري RenalCare · القصور الكلوي · غسيل الكلى الدموي · الغسيل البريتوني',
      heroTitle: 'متابعة يومية هادئة لتغذية الكلى وجلسات الغسيل الكلوي.',
      heroSubtitle:
        'اعرف بدقة المتبقي من حصتك اليومية للبوتاسيوم والفوسفور والصوديوم والبروتين والسوائل، مع تذكيرات رابطات الفوسفات وتنبيهات التحاليل وملفات غسيل الكلى المخصصة.',
      ctaAuthenticated: 'فتح خطة اليوم',
      ctaGuest: 'إنشاء حساب وملف غسيل كلى',
      ctaSecondary: 'كيف يعمل RenalCare',
      fallbackTitle: 'إرشادات السوائل والمعادن اليومية',
      fallbackBody: 'أهداف يومية واضحة مصممة وفق خطة غسيل الكلى أو الرعاية الكلوية.',
      proofMetrics: [
        {
          value: '5 معادن وسوائل',
          detail: 'الرصيد اليومي للبوتاسيوم والفوسفور والصوديوم والبروتين والسوائل',
        },
        {
          value: '3 أنماط رعاية',
          detail: 'أهداف أيام الغسيل وأيام الراحة لغسيل الكلى الدموي والبريتوني',
        },
        {
          value: 'تقارير PDF لـ 6 أشهر',
          detail: 'ملخصات سريرية للطبيب وتنبيهات تجاوز حدود التحاليل',
        },
        {
          value: 'تخزين محلي مستمر',
          detail: 'السجلات والأدوية وأرقام العيادة تبقى متاحة دون إنترنت',
        },
      ],
      capabilitiesHeading: 'مصمم لمواعيد العيادة وقراراتك اليومية بين الجلسات',
      capabilitiesSubheading:
        'تُفتح جميع أدوات مساحة المريض فور تسجيل الدخول أو إنشاء ملف غسيل الكلى الدموي الخاص بك.',
      comparePricingCta: 'مقارنة باقات المرضى والعيادات',
      capabilities: [
        {
          index: '01.',
          title: 'ميزانيات أيام الغسيل وأيام الراحة',
          summary:
            'انتقل بسلاسة بين أيام جلسات الغسيل الدموي وأيام الراحة، مع تحديث فوري للرصيد المتبقي بعد كل وجبة أو مشروب أو قياس وزن.',
          spanClass: 'lg:col-span-2',
        },
        {
          index: '02.',
          title: 'فحص الوجبات وماسح الملصقات الغذائية',
          summary:
            'اكشف إضافات الفوسفات المخفية («PHOS»)، وتأكد من البوتاسيوم لكل حصة، واختر بدائل أقل تأثيراً قبل الأكل.',
          spanClass: 'lg:col-span-1',
        },
        {
          index: '03.',
          title: 'الأدوية وإعادة التعبئة وتنبيهات المختبر',
          summary:
            'تابع رابطات الفوسفات مع الوجبات وعدد الأقراص المتبقي، واحصل على تنبيه فوري عند ارتفاع البوتاسيوم أو الفوسفور.',
          spanClass: 'lg:col-span-1',
        },
        {
          index: '04.',
          title: 'ملخصات الطبيب وفواتير العيادة',
          summary:
            'أنشئ تقريراً سريرياً بصيغة PDF لآخر 6 أشهر، ونظّم أسئلتك لأخصائي التغذية، وراجع الفواتير في حساب واحد.',
          spanClass: 'lg:col-span-2',
        },
      ],
      conversionTitle: 'ابدأ مساحة رعاية غسيل الكلى المخصصة لك في أقل من دقيقتين',
      conversionSubtitle:
        'حدّد أيام الجلسات ونوع المدخل الوعائي والوزن الجاف والحدود اليومية مرة واحدة للوصول إلى خطتك الكاملة في أي وقت.',
      conversionBullets: [
        'جداول الإثنين/الأربعاء/الجمعة أو الثلاثاء/الخميس/السبت',
        'تعديل تلقائي لحدود أيام عدم الغسيل',
        'حفظ الاتصال السريع بطبيب الكلى والطوارئ',
        'التبديل السلس بين عدة ملفات رعاية',
      ],
      workspaceBoxTitle: 'بوابة المريض ومساحة الحساب',
      workspaceBoxBody:
        'سجّل الدخول للوصول إلى خطة اليوم وفحص الوجبات والسجل والفواتير ومحادثة الرعاية.',
      createAccountCta: 'إنشاء حساب',
      goDashboardCta: 'الانتقال للوحة التحكم',
      viewPricingCta: 'عرض الأسعار',
    },
    about: {
      kicker: 'حول RenalCare · فلسفة التصميم السريري',
      title: 'مصمم بالتعاون مع أخصائيي تغذية الكلى لتوضيح خطط الرعاية اليومية.',
      p1: 'يتطلب التعايش مع مرض الكلى المزمن أو جلسات الغسيل الكلوي ثلاث مرات أسبوعياً عشرات القرارات اليومية الدقيقة حول كمية السوائل وموعد رابط الفوسفات وقيم التحاليل.',
      p2: 'يستبدل RenalCare الأوراق المتفرقة برفيق رقمي واضح يركز على الوزن الجاف والحدود المعدنية وجدول العيادة.',
      ctaAuthenticated: 'العودة إلى لوحة التحكم',
      ctaGuest: 'إنشاء حساب وملف غسيل كلى',
      ctaPricing: 'استكشاف الأسعار',
      fallbackTitle: 'مصمم لتنسيق الرعاية الطبية',
      pillarsHeading: 'كيف يدعم نموذجنا المرضى والفريق الطبي',
      pillars: [
        {
          index: '01.',
          title: 'حسابات غذائية تراعي نوع الغسيل',
          body: 'تختلف قواعد البروتين والسوائل بين الغسيل الدموي والبريتوني والقصور الكلوي المزمن. يفصل التطبيق أهداف يوم الغسيل عن يوم الراحة بدقة.',
        },
        {
          index: '02.',
          title: 'إبراز الإضافات وحجم السوائل أولاً',
          body: 'تُمتص أملاح الفوسفات المضافة بسرعة مضاعفة مقارنة بالفوسفور الطبيعي، لذا يبرز الفاحص أي مكونات تحتوي على «PHOS» وحجم السوائل الفعلي.',
        },
        {
          index: '03.',
          title: 'استمرارية دون إنترنت بين الزيارات',
          body: 'سجّل السوائل والملاحظات في غرفة الانتظار أو المنزل حتى عند ضعف الشبكة، مع حفظ محلي آمن ومزامنة سلسة.',
        },
      ],
      scopeTitle: 'نطاق دعم القرار السريري',
      scopeBody:
        'ينظّم RenalCare تقديرات التغذية وجداول الأدوية وملاحظات الزيارة لدعم الحوار مع فريقك الطبي، ولا يصف الجرعات ولا يغني عن استشارة طبيب الكلى.',
    },
    pricing: {
      kicker: 'أسعار واضحة للمرضى والعيادات',
      title: 'خطط بسيطة تجعل الرعاية اليومية في متناول الجميع.',
      subtitle:
        'المتابعة الأساسية للتغذية والسوائل وملف غسيل الكلى مجانية للمرضى، ويمكن الترقية في أي وقت للتقارير الموسعة.',
      monthly: 'شهري',
      annual: 'سنوي (وفر 25%)',
      perMonth: '/ شهرياً',
      popularBadge: 'الأكثر اختياراً لمرضى الغسيل',
      standardBadge: 'خطة رعاية',
      manageBilling: 'الإدارة في الفواتير',
      selectedNoticeSuffix:
        'مختارة. يمكنك إدارة كشوف العيادة وطرق الدفع من صفحة الفواتير.',
      openBilling: 'فتح الفواتير',
      tiers: [
        {
          id: 'patient-core',
          name: 'الخطة الأساسية للمريض',
          subtitle: 'متابعة يومية أساسية للتغذية والسوائل لرعاية الكلى الشخصية.',
          monthlyPrice: 0,
          annualMonthlyPrice: 0,
          unitLabel: 'مجانية دائماً للمرضى',
          ctaLabel: 'إنشاء حساب مجاني',
          features: [
            'ملف رعاية غسيل كلوي دموي مخصص',
            'ميزانيات البوتاسيوم والفوسفور والصوديوم والبروتين والسوائل',
            'فحص الوجبات واقتراح بدائل غذائية أخف',
            'حفظ محلي للسجلات والتذكيرات وأرقام الطوارئ',
          ],
        },
        {
          id: 'renalcare-plus',
          name: 'RenalCare بلس',
          subtitle: 'ملخصات سريرية كاملة، مسح الملصقات، ودعم عدة ملفات عائلية.',
          monthlyPrice: 12,
          annualMonthlyPrice: 9,
          unitLabel: 'لكل مريض / شهرياً',
          featured: true,
          ctaLabel: 'ابدأ بلس مع ملف الغسيل',
          features: [
            'عدد غير محدود من ملفات غسيل الكلى في حساب واحد',
            'ماسح الكاميرا لاكتشاف إضافات الفوسفات PHOS',
            'تصدير تقرير PDF سريري لآخر 6 أشهر لطبيبك',
            'تنبيهات تجاوز حدود التحاليل ومتابعة الأدوية ومحادثة الرعاية',
          ],
        },
        {
          id: 'clinic-team',
          name: 'العيادات والفريق الطبي',
          subtitle: 'أدوات مشتركة لعيادات الكلى وأخصائيي التغذية في مراكز الغسيل.',
          monthlyPrice: 49,
          annualMonthlyPrice: 39,
          unitLabel: 'لكل أخصائي / شهرياً',
          ctaLabel: 'إعداد حساب عيادة',
          features: [
            'قوالب أهداف معتمدة لأنظمة HD وPD وCKD للمرضى الجدد',
            'إدارة الفواتير والإيصالات ومدفوعات البطاقات والحسابات الصحية',
            'مراجعة اتجاهات الكرياتينين واليوريا والبوتاسيوم والفوسفور لـ 6 أشهر',
            'دعم تفعيل مخصص لطاقم العيادة',
          ],
        },
      ],
      faqHeading: 'أسئلة شائعة حول الحساب والفواتير',
      faqs: [
        {
          q: 'هل أحتاج إلى حساب للوصول إلى مساحة التغذية والفواتير؟',
          a: 'نعم. خطة اليوم وفحص الوجبات والسجل والفواتير ومحادثة الرعاية محمية بتسجيل الدخول للحفاظ على خصوصية ملفك الصحي.',
        },
        {
          q: 'هل يمكنني إنشاء ملف غسيل الكلى الدموي أثناء التسجيل؟',
          a: 'نعم. أثناء إنشاء الحساب يمكنك تحديد جدول الغسيل والوزن الجاف والمدخل الوعائي والحدود اليومية مباشرة.',
        },
      ],
    },
    auth: {
      pageTitle: 'الحساب وملفات الرعاية',
      pageSubtitle:
        'أنشئ حسابك الخاص، وأكمل خطوات إعداد خطة الغسيل الثلاث، وأدر ملفات الرعاية المحفوظة لحسابك.',
      signedInBadge: 'حساب مريض مسجل الدخول',
      createHdProfileBtn: 'إنشاء ملف غسيل كلوي',
      openDashboardBtn: 'فتح لوحة التحكم',
      signOutBtn: 'تسجيل الخروج',
      registerHeading: 'إنشاء حساب مريض وملف غسيل كلوي',
      registerSubtitle:
        'احفظ خطة الغسيل والأهداف اليومية وأرقام العيادة مباشرة على خادم RenalCare.',
      loginHeading: 'تسجيل الدخول إلى حسابك',
      loginSubtitle: 'افتح ملفات رعاية الغسيل الكلوي المحفوظة لديك.',
      tabCreateAccount: 'إنشاء حساب',
      tabSignIn: 'تسجيل الدخول',
      googleContinueTitle: 'المتابعة عبر حساب Google',
      googleSignInTitle: 'تسجيل دخول سريع عبر Google',
      googleContinueDesc:
        'ينشئ حسابك باستخدام اسمك وبريدك في Google مع إعدادات ملف الغسيل أدناه إذا كانت محددة.',
      googleSignInDesc: 'سجّل الدخول باستخدام حساب Google المرتبط.',
      googleBtnLabel: 'المتابعة عبر Google',
      googleConnecting: 'جارٍ الاتصال...',
      orDivider: 'أو بالبريد الإلكتروني وكلمة المرور',
      fullNameLabel: 'الاسم الكامل',
      emailLabel: 'البريد الإلكتروني',
      passwordRegLabel: 'كلمة المرور (8 أحرف فأكثر)',
      passwordLoginLabel: 'كلمة المرور',
      includeHdCheckboxTitle: 'إنشاء ملف رعاية غسيل كلوي مع هذا الحساب',
      includeHdCheckboxDesc:
        'اضبط جدول الغسيل والوزن الجاف والحدود اليومية الآن لفتح لوحة التحكم مباشرة على خطتك.',
      createAccountHdCta: 'إنشاء الحساب وملف الغسيل',
      createAccountCta: 'إنشاء الحساب',
      creatingAccount: 'جارٍ إنشاء الحساب...',
      forgotPasswordLink: 'نسيت كلمة المرور؟',
      signInBtn: 'تسجيل الدخول',
      signingIn: 'جارٍ الدخول...',
      recoveryBadge: 'استعادة الحساب',
      recoveryHeading: 'إعادة تعيين كلمة المرور',
      recoverySubtitleRequest:
        'اطلب رمز تحقق من 6 أرقام عبر البريد الإلكتروني أو أثبت الملكية عبر Google.',
      recoverySubtitleConfirm:
        'أدخل الرمز المكوّن من 6 أرقام المرسل لبريدك واختر كلمة مرور جديدة.',
      backToSignIn: 'العودة لتسجيل الدخول',
      sendCodeBtn: 'إرسال رمز التحقق',
      sendingCode: 'جارٍ الإرسال...',
      haveCodeBtn: 'لدي رمز بالفعل / Google',
      codeLabel: 'رمز التحقق (6 أرقام)',
      newPasswordLabel: 'كلمة المرور الجديدة (8+ أحرف)',
      confirmPasswordLabel: 'تأكيد كلمة المرور الجديدة',
      resendCodeBtn: 'إعادة إرسال الرمز',
      resetPasswordBtn: 'تعيين كلمة المرور',
      resettingPassword: 'جارٍ التحديث...',
      googleRecoveryTitle: 'أو التحقق عبر Google',
      googleRecoveryDesc:
        'أدخل كلمة المرور الجديدة أعلاه ثم أكد ملكية بريدك عبر Google.',
      googleVerifyBtn: 'تأكيد البريد عبر Google',
      accountProfilesHeading: 'ملفات الرعاية المحفوظة في حسابك',
      sampleProfilesHeading: 'ملفات رعاية نموذجية',
      signInToUse: 'سجّل الدخول للاستخدام',
    },
    dashboard: {
      pageTitle: 'تغذية وسوائل اليوم',
      pageSubtitle:
        'راجع المتبقي من رصيدك اليومي للبوتاسيوم والفوسفور والصوديوم والبروتين والسوائل قبل وجبتك القادمة.',
      switchProfile: 'تبديل الملف',
      cadenceLabel: 'نوع اليوم',
      cadenceOptions: {
        dialysis_day: 'يوم غسيل الكلى',
        non_dialysis_day: 'يوم بدون غسيل',
        daily_pd: 'خطة الغسيل البريتوني',
        standard_ckd: 'خطة القصور الكلوي',
      },
      checkMealCta: 'فحص وجبة أو مشروب',
      quickContactTitle: 'اتصال سريع · طبيب الكلى والطوارئ',
      quickContactSubtitle: 'اتصال بلمسة واحدة بعيادة الكلى وجهات الطوارئ.',
      callNephrologist: 'الاتصال بطبيب الكلى',
      callEmergency: 'الاتصال بالطوارئ',
      dial911: 'اتصال 911',
    },
    mealCheck: {
      pageTitle: 'هل يناسبني هذا الطعام؟',
      pageSubtitle:
        'اختر طعاماً أو امسح الملصق الغذائي لمعرفة مدى توافقه مع رصيدك المتبقي والبدائل الأخف.',
    },
    recipes: {
      pageTitle: 'كتاب الوصفات الكلوية',
      pageSubtitle:
        'وصفات مناسبة للكلى مرتبة حسب حدودك اليومية من البوتاسيوم والفوسفور والصوديوم والبروتين والسوائل.',
    },
    careSummary: {
      pageTitle: 'السجل السريع وملخص الفريق الطبي',
      pageSubtitle:
        'سجّل الوجبات والسوائل والوزن وجهّز ملخصاً واضحاً لموعد أخصائي التغذية أو طبيب الكلى.',
    },
    billing: {
      pageTitle: 'الفواتير ومدفوعات العيادة',
      pageSubtitle:
        'راجع كشوف جلسات الغسيل والمختبر التفصيلية، وأدر طرق الدفع وسدّد المستحقات بأمان.',
    },
    assistant: {
      pageTitle: 'مساعد RenalCare',
      pageSubtitle:
        'اسأل عن المتبقي من حدود البوتاسيوم والفوسفور والسوائل، أو مواعيد تجديد الأدوية والفواتير.',
    },
    statusLabels: {
      safe: 'ضمن الهدف',
      caution: 'قريب من الحد',
      alert: 'تجاوز الهدف',
      info: 'إرشاد سريري',
    },
    footer: {
      tagline:
        'متابعة يومية هادئة للبوتاسيوم والفوسفور والصوديوم والبروتين والسوائل لمرضى القصور الكلوي والغسيل الدموي والبريتوني.',
      platformHeading: 'المنصة',
      resourcesHeading: 'روابط سريعة وإشعارات',
      supportHeading: 'دعم المرضى والعيادات',
      appsHeading: 'تنزيل تطبيق الجوال',
      appsSubtitle: 'زامن تذكيرات الأدوية والسجلات اليومية على iOS وAndroid.',
      privacyPolicy: 'سياسة الخصوصية',
      termsOfUse: 'شروط وأحكام الاستخدام',
      medicalNotes: 'الملاحظات الطبية وإخلاء المسؤولية',
      supportCenter: 'مركز المساعدة والدعم',
      emailLabel: 'بريد الدعم',
      emailValue: 'support@renalcare-health.example',
      phoneLabel: 'هاتف مساعدة المرضى',
      phoneValue: '+1 (800) 555-0199',
      nurseLineLabel: 'خط الطاقم الطبي',
      nurseLineValue: '+1 (800) 555-0148',
      hoursLabel: 'ساعات العمل',
      hoursValue: 'الإثنين–الجمعة · 08:00 ص – 06:00 م',
      appleBadgeTop: 'تنزيل من',
      appleBadgeBottom: 'App Store',
      googleBadgeTop: 'متوفر على',
      googleBadgeBottom: 'Google Play',
      copyrightLine: '© 2026 RenalCare Clinical Support. جميع الحقوق محفوظة.',
      nonEmergencyLine: 'أداة لدعم القرار السريري فقط — اتصل بالطوارئ 911 عند وجود أعراض حرجة.',
    },
    legalPages: {
      backHome: 'العودة للرئيسية',
      lastUpdatedLabel: 'آخر تحديث',
      lastUpdatedDate: 'ديسمبر 2026',
      contactCtaTitle: 'هل تحتاج إلى مساعدة في حسابك على RenalCare؟',
      contactCtaBody: 'تواصل مع فريق الدعم عبر البريد الإلكتروني أو الهاتف خلال ساعات العمل.',
      openSupportPage: 'عرض قنوات الدعم',
      pages: {
        privacy: {
          kicker: 'قانوني · خصوصية البيانات الصحية',
          title: 'سياسة الخصوصية',
          subtitle:
            'كيف يعزل RenalCare بياناتك الشخصية وتحاليلك وسجلاتك الغذائية ويحافظ على سريتها.',
          sections: [
            {
              heading: '01. عزل كامل لبيانات كل حساب',
              body: [
                'يرتبط كل ملف رعاية وسجل وجبات وتحليل شهري وجدول أدوية حصرياً بمعرّف حسابك المسجل، ولا يمكن لأي مستخدم آخر الاطلاع عليه.',
              ],
            },
            {
              heading: '02. البيانات التي يتم حفظها',
              body: ['يحفظ التطبيق فقط المعلومات اللازمة لحساب خطتك اليومية:'],
              bullets: [
                'بيانات الحساب الأساسية (الاسم، البريد الإلكتروني، كلمة المرور المشفرة أو معرّف Google الموثق).',
                'معطيات خطة الغسيل أو القصور الكلوي (الوزن الجاف، جدول الجلسات، فصيلة الدم، الحدود المعدنية).',
                'نتائج التحاليل والوجبات والسوائل وقنوات التنبيه الاختيارية (WhatsApp / Telegram / FCM).',
              ],
            },
            {
              heading: '03. معالجة صور الملصقات وملفات التحاليل بالذكاء الاصطناعي',
              body: [
                'تُرسل ملفات التحاليل PDF والصور عبر اتصال HTTPS آمن إلى خادم RenalCare لاستخراج القيم الرقمية فقط دون مشاركة الملفات مع أي أطراف أخرى.',
              ],
            },
            {
              heading: '04. الحماية وحق الحذف',
              body: [
                'تُحفظ كلمات المرور بتجزئة scrypt وتوقَّع الجلسات بـ HMAC-SHA256. يمكنك حذف أي ملف رعاية في أي وقت لمسح جميع سجلاته المرتبطة.',
              ],
            },
          ],
        },
        terms: {
          kicker: 'قانوني · شروط وأحكام الاستخدام',
          title: 'شروط وأحكام الاستخدام',
          subtitle:
            'الشروط المنظمة لاستخدام موقع RenalCare وتطبيق الجوال وتنبيهات المراسلة الآلية.',
          sections: [
            {
              heading: '01. الأهلية وأمان الحساب',
              body: [
                'باستخدامك RenalCare فإنك توافق على تقديم بيانات تسجيل صحيحة والحفاظ على سرية بيانات دخولك.',
              ],
            },
            {
              heading: '02. نطاق دعم القرار السريري',
              body: [
                'هذا التطبيق أداة للمتابعة الغذائية وتنظيم الرعاية، ولا يُنشئ علاقة طبية مباشرة ولا يغني عن تعليمات طبيب الكلى أو أخصائي التغذية.',
              ],
            },
            {
              heading: '03. الاستخدام المسؤول للتنبيهات الخارجية',
              body: ['عند ربط WhatsApp أو Telegram أو إشعارات الجوال:'],
              bullets: [
                'اربط فقط أرقام الهاتف والأجهزة التي تملكها أو لديك تفويض بإدارتها.',
                'تأكد من مراجعة الحدود اليومية مع فريقك الطبي قبل تفعيل التنبيهات التلقائية.',
              ],
            },
          ],
        },
        'medical-notes': {
          kicker: 'الحوكمة السريرية · ملاحظات طبية',
          title: 'الملاحظات الطبية وإخلاء المسؤولية',
          subtitle:
            'توضيحات سريرية مهمة حول حدود البوتاسيوم والفوسفور والسوائل، وإضافات PHOS، وتنبيهات التحاليل.',
          sections: [
            {
              heading: '01. تنبيه الطوارئ الطبية',
              body: [
                'عند الشعور بألم في الصدر أو ضيق حاد في التنفس أو ضعف شديد أو نزيف في مدخل الغسيل، اتصل فوراً بالإسعاف (911 أو رقم الطوارئ المحلي).',
              ],
            },
            {
              heading: '02. الفروقات بين أنماط الرعاية الكلوية',
              body: ['تختلف الحدود الغذائية تبعاً لنوع العلاج:'],
              bullets: [
                'الغسيل الكلوي الدموي (HD): يتطلب بروتيناً أعلى مع تقييد أدق للسوائل والبوتاسيوم بين الجلسات.',
                'الغسيل البريتوني (PD): قد يسمح بمرونة أكبر في السوائل والبوتاسيوم حسب كمية البول المتبقية.',
                'القصور الكلوي المزمن دون غسيل: يركز على ضبط البروتين والصوديوم والفوسفور لحماية وظيفة الكلى المتبقية.',
              ],
            },
            {
              heading: '03. أملاح الفوسفات المضافة (PHOS)',
              body: [
                'يُمتص الفوسفات المضاف في الأطعمة المصنعة بنسبة تقارب 90–100%، لذا ينبه الماسح لأي مكون يحتوي على PHOS حتى عند غياب الرقم في جدول القيم.',
              ],
            },
            {
              heading: '04. قراءة التحاليل بالذكاء الاصطناعي',
              body: [
                'تُحوّل الوحدات المخبرية تلقائياً (مثل الكرياتينين واليوريا)، لكن يجب دائماً مطابقة الأرقام المستخرجة مع ورقة المختبر الأصلية قبل الاعتماد.',
              ],
            },
          ],
        },
        support: {
          kicker: 'مركز المساعدة · بيانات تواصل نموذجية',
          title: 'دعم المرضى والعيادات',
          subtitle:
            'بيانات اتصال تجريبية قابلة للتعديل لاحقاً مع ساعات العمل وإرشادات الاستخدام السريع.',
          sections: [
            {
              heading: '01. قنوات التواصل التجريبية',
              body: ['يمكنك تعديل بيانات الاتصال التالية قبل النشر الفعلي:'],
              bullets: [
                'البريد الإلكتروني للدعم: support@renalcare-health.example',
                'هاتف مساعدة المرضى: +1 (800) 555-0199 (الإثنين–الجمعة 08:00 ص – 06:00 م)',
                'خط العيادات وأخصائيي التغذية: +1 (800) 555-0148',
                'العنوان النموذجي: 420 Harbor Medical Plaza, Suite 310',
              ],
            },
            {
              heading: '02. تطبيق الجوال وتحميل التحاليل',
              body: [
                'استخدم روابط App Store وGoogle Play في أسفل الصفحة (روابط نموذجية جاهزة للتعديل) وسجّل الدخول بنفس حسابك لمزامنة التذكيرات.',
              ],
            },
          ],
        },
      },
    },
  },
};
