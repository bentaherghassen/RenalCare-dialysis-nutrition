/**
 * Modular placeholder UI copy.
 * Replace strings in this file to customize clinical wording, onboarding notes,
 * and care-team guidance without modifying view components.
 */

export const RENAL_COPY = {
  brand: {
    name: 'RenalCare',
    subtitle: 'Health & nutrition decision support',
  },
  disclaimer: {
    title: 'Clinical Decision-Support Notice',
    body: 'Daily targets and nutrition estimates shown here support day-to-day self-monitoring. Always follow your nephrologist and renal dietitian’s prescribed care plan before changing fluid, mineral, or medication routines.',
  },
  navigation: {
    landing: 'Home',
    about: 'About',
    pricing: 'Pricing',
    signInCta: 'Sign In',
    dashboard: 'Today’s Plan',
    mealCheck: 'Meal Check',
    careSummary: 'Log & Summary',
    billing: 'Billing',
    assistant: 'Care Chat',
    automations: 'Automations',
    profileSwitch: 'Care Profile',
  },
  dashboard: {
    pageTitle: 'Today’s Nutrition & Fluid',
    pageSubtitle:
      'Review your remaining daily room across potassium, phosphorus, sodium, protein, and fluid before deciding on your next meal.',
    cadenceLabel: 'Session Context',
    cadenceOptions: {
      dialysis_day: 'Dialysis Day',
      non_dialysis_day: 'Non-Dialysis Day',
      daily_pd: 'Daily PD Regimen',
      standard_ckd: 'Standard CKD Plan',
    },
    quickActionsTitle: 'Next Practical Checks',
    checkMealCta: 'Check a Meal or Drink',
    logEntryCta: 'Quick Log Intake',
    recentLogsTitle: 'Today’s Logged Entries',
    emptyLogsMessage: 'No meals, fluids, or weight checks logged for this profile yet.',
  },
  mealCheck: {
    pageTitle: 'Can I Eat This?',
    pageSubtitle:
      'Select a food or drink to see how it fits your remaining daily allowance and view lower-impact alternatives.',
    searchPlaceholder: 'Search foods, drinks, or ingredients...',
    allFilterLabel: 'All Items',
    selectedCountLabel: 'Selected to evaluate',
    stickyLogAction: 'Log Selected Intake',
    swapHeading: 'Lower-Impact Alternative',
    useSwapCta: 'Switch to Lower-Impact Swap',
    addToCheckCta: 'Select for Check',
    selectedStateCta: 'Selected',
    noResultsMessage: 'No foods match your current search or filters.',
    clearFiltersCta: 'Reset Filters',
  },
  careSummary: {
    pageTitle: 'Quick Log & Care-Team Summary',
    pageSubtitle:
      'Record approximate fluid, meal, or weight entries and prepare a concise snapshot for your renal dietitian or clinic visit.',
    quickLogHeading: 'Add Quick Entry',
    summaryHeading: 'Dietitian & Clinician Visit Snapshot',
    labsHeading: 'Recent Lab Markers',
    printAction: 'Copy Visit Summary',
    copiedConfirmation: 'Summary copied to clipboard',
  },
  profilePage: {
    pageTitle: 'Account & Care Profiles',
    pageSubtitle:
      'Create your private RenalCare account, customize your 3-step dialysis plan, and manage your saved care profiles.',
    activeLabel: 'Active Profile',
    switchAction: 'Use This Profile',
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
  recipes: {
    pageTitle: 'Renal Recipe Book',
    pageSubtitle:
      'Kidney-friendly recipes ranked to fit your active daily potassium, phosphorus, sodium, protein, and fluid limits.',
    searchPlaceholder: 'Search recipes, ingredients, or prep tips...',
    emptyFavoritesMessage:
      'No favorite recipes saved yet for this profile. Tap Save on any recipe to keep it handy.',
    emptyFilterMessage: 'No recipes match your current search or meal filter.',
  },
  statusLabels: {
    safe: 'Within target',
    caution: 'Near limit',
    alert: 'Above target',
    info: 'Care guidance',
  },
} as const;
