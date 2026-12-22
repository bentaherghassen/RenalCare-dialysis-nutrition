import { useMemo, useState } from 'react';
import { renalDataService } from '../../../../core/network/renalDataService';
import {
  FoodCatalogItem,
  FoodFilterTag,
} from '../../../auth/domain/types';
import { useRenalBudget } from './useRenalBudget';
import {
  calculateCombinedFoodImpact,
  evaluateFoodSelectionFit,
  inferFoodLogEntryType,
  type NutrientRemainingMap,
} from '../../domain/renalCalculations';

export interface EvaluatedFoodSelection {
  id: string;
  name: string;
  portion: string;
  potassiumMg: number;
  phosphorusMg: number;
  sodiumMg: number;
  proteinG: number;
  fluidMl: number;
  isSwap: boolean;
}

export function useMealChecker() {
  const { nutrientStatuses, addLogEntry } = useRenalBudget();
  const catalog = useMemo(() => renalDataService.getFoodCatalog(), []);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTags, setSelectedTags] = useState<FoodFilterTag[]>([]);
  /** Map of foodItem.id -> whether user switched to its swap alternative */
  const [selectedMap, setSelectedMap] = useState<Record<string, 'original' | 'swap'>>({});
  const [loggedFeedback, setLoggedFeedback] = useState<string | null>(null);

  const remainingByNutrient = useMemo(() => {
    const map: NutrientRemainingMap = {};
    for (const item of nutrientStatuses) {
      map[item.target.key] = {
        remaining: item.remaining,
        limit: item.target.dailyLimit,
        consumed: item.consumed,
        mode: item.target.mode,
      };
    }
    return map;
  }, [nutrientStatuses]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((item) => {
      const matchesQuery =
        q === '' ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.prepTip.toLowerCase().includes(q) ||
        (item.swapAlternative?.name.toLowerCase().includes(q) ?? false);

      const matchesTags =
        selectedTags.length === 0 ||
        selectedTags.every((tag) => item.tags.includes(tag));

      return matchesQuery && matchesTags;
    });
  }, [catalog, searchQuery, selectedTags]);

  const toggleTag = (tag: FoodFilterTag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedTags([]);
  };

  const toggleFoodSelection = (foodId: string) => {
    setLoggedFeedback(null);
    setSelectedMap((prev) => {
      if (prev[foodId]) {
        const next = { ...prev };
        delete next[foodId];
        return next;
      }
      return { ...prev, [foodId]: 'original' };
    });
  };

  const chooseSwapForFood = (foodId: string) => {
    setLoggedFeedback(null);
    setSelectedMap((prev) => ({
      ...prev,
      [foodId]: prev[foodId] === 'swap' ? 'original' : 'swap',
    }));
  };

  const evaluateSingleItemFit = (item: {
    potassiumMg: number;
    phosphorusMg: number;
    sodiumMg: number;
    fluidMl: number;
    hasPhosphorusAdditives?: boolean;
  }) => evaluateFoodSelectionFit(item, remainingByNutrient);

  const selectedEvaluations: EvaluatedFoodSelection[] = useMemo(() => {
    return Object.entries(selectedMap)
      .map(([foodId, mode]) => {
        const food = catalog.find((f) => f.id === foodId);
        if (!food) return null;
        if (mode === 'swap' && food.swapAlternative) {
          return {
            id: food.swapAlternative.id,
            name: food.swapAlternative.name,
            portion: food.swapAlternative.portion,
            potassiumMg: food.swapAlternative.potassiumMg,
            phosphorusMg: food.swapAlternative.phosphorusMg,
            sodiumMg: food.swapAlternative.sodiumMg,
            proteinG: food.swapAlternative.proteinG,
            fluidMl: food.swapAlternative.fluidMl,
            isSwap: true,
          };
        }
        return {
          id: food.id,
          name: food.name,
          portion: food.portion,
          potassiumMg: food.potassiumMg,
          phosphorusMg: food.phosphorusMg,
          sodiumMg: food.sodiumMg,
          proteinG: food.proteinG,
          fluidMl: food.fluidMl,
          isSwap: false,
        };
      })
      .filter((x): x is EvaluatedFoodSelection => x !== null);
  }, [catalog, selectedMap]);

  const combinedImpact = useMemo(
    () => calculateCombinedFoodImpact(selectedEvaluations, remainingByNutrient),
    [selectedEvaluations, remainingByNutrient],
  );

  const logSelectedItems = () => {
    if (selectedEvaluations.length === 0) return;

    const now = new Date();
    const timeLabel = now.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    selectedEvaluations.forEach((item) => {
      addLogEntry({
        type: inferFoodLogEntryType(item),
        title: item.name,
        portionOrAmount: item.portion,
        timestampLabel: timeLabel,
        potassiumMg: item.potassiumMg,
        phosphorusMg: item.phosphorusMg,
        sodiumMg: item.sodiumMg,
        proteinG: item.proteinG,
        fluidMl: item.fluidMl,
      });
    });

    const count = selectedEvaluations.length;
    setSelectedMap({});
    setLoggedFeedback(
      `Logged ${count} ${count === 1 ? 'item' : 'items'} to today’s intake.`,
    );
  };

  return {
    searchQuery,
    setSearchQuery,
    selectedTags,
    toggleTag,
    clearFilters,
    filteredCatalog,
    selectedMap,
    toggleFoodSelection,
    chooseSwapForFood,
    evaluateSingleItemFit,
    selectedEvaluations,
    combinedImpact,
    logSelectedItems,
    loggedFeedback,
    dismissFeedback: () => setLoggedFeedback(null),
  };
}
