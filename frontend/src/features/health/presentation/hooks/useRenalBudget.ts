import { useMemo } from 'react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import {
  buildOverallRenalGuidance,
  calculateNutrientBudgetStatuses,
  calculateNutrientTotals,
  evaluateNutrientStatus,
} from '../../domain/renalCalculations';

export { evaluateNutrientStatus };
export type { NutrientBudgetStatus } from '../../domain/renalCalculations';

export function useRenalBudget() {
  const {
    activeProfile,
    activeCadence,
    setActiveCadence,
    activeProfileLogs,
    addLogEntry,
    removeLogEntry,
  } = useCareContext();

  const targetsMap = useMemo(
    () => activeProfile.targetsByCadence[activeCadence] ?? Object.values(activeProfile.targetsByCadence)[0]!,
    [activeProfile, activeCadence],
  );

  const availableCadences = useMemo(
    () => Object.keys(activeProfile.targetsByCadence) as typeof activeCadence[],
    [activeProfile],
  );

  const totals = useMemo(
    () => calculateNutrientTotals(activeProfileLogs),
    [activeProfileLogs],
  );

  const nutrientStatuses = useMemo(
    () => calculateNutrientBudgetStatuses(targetsMap, totals),
    [targetsMap, totals],
  );

  const overallGuidance = useMemo(
    () => buildOverallRenalGuidance(nutrientStatuses),
    [nutrientStatuses],
  );

  const latestWeightEntry = useMemo(
    () => activeProfileLogs.find((entry) => entry.type === 'weight' && entry.weightKg != null),
    [activeProfileLogs],
  );

  return {
    activeProfile,
    activeCadence,
    setActiveCadence,
    availableCadences,
    activeProfileLogs,
    nutrientStatuses,
    overallGuidance,
    latestWeightEntry,
    addLogEntry,
    removeLogEntry,
  };
}
