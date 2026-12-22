import type {
  NutrientKey,
  NutrientTarget,
  SemanticStatus,
} from '../../auth/domain/types';

export interface NutrientBudgetStatus {
  target: NutrientTarget;
  consumed: number;
  remaining: number;
  percentUsed: number;
  status: SemanticStatus;
  statusText: string;
}

export interface NutrientTotals {
  potassium: number;
  phosphorus: number;
  sodium: number;
  protein: number;
  fluid: number;
}

export interface NutrientRemaining {
  remaining: number;
  limit: number;
  consumed: number;
  mode: 'cap' | 'target';
}

export type NutrientRemainingMap = Partial<Record<NutrientKey, NutrientRemaining>>;

export const NUTRIENT_ORDER: NutrientKey[] = [
  'fluid',
  'potassium',
  'phosphorus',
  'sodium',
  'protein',
];

export function calculateNutrientTotals(
  entries: Array<{
    potassiumMg: number;
    phosphorusMg: number;
    sodiumMg: number;
    proteinG: number;
    fluidMl: number;
  }>,
): NutrientTotals {
  return entries.reduce(
    (acc, entry) => ({
      potassium: acc.potassium + entry.potassiumMg,
      phosphorus: acc.phosphorus + entry.phosphorusMg,
      sodium: acc.sodium + entry.sodiumMg,
      protein: acc.protein + entry.proteinG,
      fluid: acc.fluid + entry.fluidMl,
    }),
    { potassium: 0, phosphorus: 0, sodium: 0, protein: 0, fluid: 0 },
  );
}

export function evaluateNutrientStatus(
  target: NutrientTarget,
  consumed: number,
): { status: SemanticStatus; statusText: string } {
  const ratio = target.dailyLimit > 0 ? consumed / target.dailyLimit : 0;
  if (target.mode === 'target') {
    if (ratio >= 1.2) return { status: 'caution', statusText: 'Above goal' };
    if (ratio >= 0.75) return { status: 'safe', statusText: 'On target' };
    return { status: 'info', statusText: 'Goal in progress' };
  }
  if (ratio > 1) return { status: 'alert', statusText: 'Above target' };
  if (ratio >= 0.8) return { status: 'caution', statusText: 'Near limit' };
  return { status: 'safe', statusText: 'Within target' };
}

export function calculateNutrientBudgetStatuses(
  targets: Record<NutrientKey, NutrientTarget>,
  totals: NutrientTotals,
): NutrientBudgetStatus[] {
  return NUTRIENT_ORDER.map((key) => {
    const target = targets[key];
    const consumed = totals[key];
    const evaluated = evaluateNutrientStatus(target, consumed);
    return {
      target,
      consumed,
      remaining: Math.max(0, target.dailyLimit - consumed),
      percentUsed: target.dailyLimit > 0
        ? Math.round((consumed / target.dailyLimit) * 100)
        : 0,
      status: evaluated.status,
      statusText: evaluated.statusText,
    };
  });
}

export function buildOverallRenalGuidance(statuses: NutrientBudgetStatus[]) {
  const alerts = statuses.filter((item) => item.status === 'alert');
  const cautions = statuses.filter((item) => item.status === 'caution');
  if (alerts.length > 0) {
    const names = alerts.map((item) => item.target.label.toLowerCase()).join(', ');
    return {
      status: 'alert' as SemanticStatus,
      headline: `Active plan limit exceeded for ${names}`,
      detail: 'Your recorded intake is above one or more active plan limits. Review this with your renal care team if you are unsure what to do next.',
    };
  }
  if (cautions.length > 0) {
    const names = cautions.map((item) => item.target.label.toLowerCase()).join(' and ');
    return {
      status: 'caution' as SemanticStatus,
      headline: `Approaching the active plan limit for ${names}`,
      detail: 'Your recorded intake is approaching one or more active plan limits. Compare portions and confirm individualized targets with your renal care team.',
    };
  }
  const fluid = statuses.find((item) => item.target.key === 'fluid');
  const potassium = statuses.find((item) => item.target.key === 'potassium');
  return {
    status: 'safe' as SemanticStatus,
    headline: 'Recorded intake fits within the active plan limits',
    detail: `Recorded allowance remaining under the active plan: ${fluid?.remaining.toLocaleString() ?? 0} mL fluid and ${potassium?.remaining.toLocaleString() ?? 0} mg potassium.`,
  };
}

export function evaluateFoodSelectionFit(
  item: {
    potassiumMg: number;
    phosphorusMg: number;
    sodiumMg: number;
    fluidMl: number;
    hasPhosphorusAdditives?: boolean;
  },
  remaining: NutrientRemainingMap,
): { status: SemanticStatus; reason: string } {
  const kRem = remaining.potassium?.remaining ?? 0;
  const pRem = remaining.phosphorus?.remaining ?? 0;
  const naRem = remaining.sodium?.remaining ?? 0;
  const fRem = remaining.fluid?.remaining ?? 0;

  if (item.potassiumMg > kRem || item.phosphorusMg > pRem ||
      item.sodiumMg > naRem || item.fluidMl > fRem) {
    const exceeded: string[] = [];
    if (item.potassiumMg > kRem) exceeded.push('potassium');
    if (item.phosphorusMg > pRem) exceeded.push('phosphorus');
    if (item.sodiumMg > naRem) exceeded.push('sodium');
    if (item.fluidMl > fRem) exceeded.push('fluid');
    return { status: 'alert', reason: `Would exceed today’s remaining ${exceeded.join(' and ')} room.` };
  }

  const usesHeavyShare =
    (kRem > 0 && item.potassiumMg / kRem >= 0.55) ||
    (pRem > 0 && item.phosphorusMg / pRem >= 0.55) ||
    (naRem > 0 && item.sodiumMg / naRem >= 0.55) ||
    (fRem > 0 && item.fluidMl / fRem >= 0.55) ||
    Boolean(item.hasPhosphorusAdditives);

  if (usesHeavyShare) {
    return {
      status: 'caution',
      reason: item.hasPhosphorusAdditives
        ? 'Contains absorbed phosphate additives; consider a fresh swap.'
        : 'Uses a large share of your remaining daily budget.',
    };
  }
  return { status: 'safe', reason: 'Fits within the remaining targets in the active plan.' };
}

export interface FoodNutrientTotals {
  potassiumMg: number;
  phosphorusMg: number;
  sodiumMg: number;
  proteinG: number;
  fluidMl: number;
}

export function calculateCombinedFoodImpact(
  items: FoodNutrientTotals[],
  remaining: NutrientRemainingMap,
) {
  const totals = items.reduce(
    (acc, item) => ({
      potassiumMg: acc.potassiumMg + item.potassiumMg,
      phosphorusMg: acc.phosphorusMg + item.phosphorusMg,
      sodiumMg: acc.sodiumMg + item.sodiumMg,
      proteinG: acc.proteinG + item.proteinG,
      fluidMl: acc.fluidMl + item.fluidMl,
    }),
    { potassiumMg: 0, phosphorusMg: 0, sodiumMg: 0, proteinG: 0, fluidMl: 0 },
  );
  const fit = evaluateFoodSelectionFit(totals, remaining);
  return { ...totals, status: fit.status, reason: fit.reason };
}

export function inferFoodLogEntryType(
  item: Pick<FoodNutrientTotals, 'fluidMl' | 'proteinG'>,
): 'fluid' | 'meal' {
  return item.fluidMl >= 100 && item.proteinG <= 2 ? 'fluid' : 'meal';
}
