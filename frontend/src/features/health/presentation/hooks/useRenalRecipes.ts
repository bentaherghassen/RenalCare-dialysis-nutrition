import { useMemo, useState } from 'react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { renalDataService } from '../../../../core/network/renalDataService';
import {
  RecipeMealType,
  RenalRecipe,
  SemanticStatus,
} from '../../../auth/domain/types';
import { useRenalBudget } from './useRenalBudget';

export type RecipeViewFilter = 'recommended' | 'all' | 'favorites';
export type RecipeMealFilter = 'All' | RecipeMealType;
export type ServingScale = 0.5 | 1 | 1.5;

export interface ScaledRecipeNutrients {
  potassiumMg: number;
  phosphorusMg: number;
  sodiumMg: number;
  proteinG: number;
  fluidMl: number;
  calories: number;
}

export interface EvaluatedRecipe {
  recipe: RenalRecipe;
  scale: ServingScale;
  scaled: ScaledRecipeNutrients;
  fitStatus: SemanticStatus;
  fitSummary: string;
  clinicalAlignmentNote: string;
  fitsAtHalfServing: boolean;
  matchScore: number;
  isFavorite: boolean;
}

function scaleNutrients(
  recipe: RenalRecipe,
  scale: ServingScale,
): ScaledRecipeNutrients {
  return {
    potassiumMg: Math.round(recipe.potassiumMg * scale),
    phosphorusMg: Math.round(recipe.phosphorusMg * scale),
    sodiumMg: Math.round(recipe.sodiumMg * scale),
    proteinG: Math.round(recipe.proteinG * scale),
    fluidMl: Math.round(recipe.fluidMl * scale),
    calories: Math.round(recipe.calories * scale),
  };
}

export function useRenalRecipes() {
  const {
    activeProfile,
    activeProfileFavoriteRecipeIds,
    toggleFavoriteRecipe,
  } = useCareContext();

  const { nutrientStatuses, overallGuidance, addLogEntry } = useRenalBudget();

  const recipes = useMemo(() => renalDataService.getRenalRecipes(), []);

  const [searchQuery, setSearchQuery] = useState('');
  const [viewFilter, setViewFilter] = useState<RecipeViewFilter>('recommended');
  const [mealFilter, setMealFilter] = useState<RecipeMealFilter>('All');
  const [scaleByRecipeId, setScaleByRecipeId] = useState<
    Record<string, ServingScale>
  >({});
  const [loggedBanner, setLoggedBanner] = useState<string | null>(null);

  const budgetByKey = useMemo(() => {
    const map: Record<
      string,
      {
        remaining: number;
        limit: number;
        consumed: number;
        mode: 'cap' | 'target';
      }
    > = {};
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

  const evaluatedRecipes: EvaluatedRecipe[] = useMemo(() => {
    const favoriteSet = new Set(activeProfileFavoriteRecipeIds);
    const kRem = budgetByKey.potassium?.remaining ?? 0;
    const pRem = budgetByKey.phosphorus?.remaining ?? 0;
    const naRem = budgetByKey.sodium?.remaining ?? 0;
    const fRem = budgetByKey.fluid?.remaining ?? 0;
    const proBudget = budgetByKey.protein;

    const evaluateScale = (recipe: RenalRecipe, scale: ServingScale) => {
      const scaled = scaleNutrients(recipe, scale);
      const exceeded: string[] = [];

      if (scaled.potassiumMg > kRem) exceeded.push('potassium');
      if (scaled.phosphorusMg > pRem) exceeded.push('phosphorus');
      if (scaled.sodiumMg > naRem) exceeded.push('sodium');
      if (scaled.fluidMl > fRem) exceeded.push('fluid');
      if (proBudget?.mode === 'cap' && scaled.proteinG > proBudget.remaining) {
        exceeded.push('protein');
      }

      if (exceeded.length > 0) {
        return {
          scaled,
          status: 'alert' as SemanticStatus,
          reason: `Exceeds today’s remaining ${exceeded.join(', ')} room.`,
        };
      }

      const highShare =
        (kRem > 0 && scaled.potassiumMg / kRem >= 0.65) ||
        (pRem > 0 && scaled.phosphorusMg / pRem >= 0.65) ||
        (naRem > 0 && scaled.sodiumMg / naRem >= 0.65) ||
        (fRem > 0 && scaled.fluidMl / fRem >= 0.65) ||
        (proBudget?.mode === 'cap' &&
          proBudget.remaining > 0 &&
          scaled.proteinG / proBudget.remaining >= 0.65);

      if (highShare) {
        return {
          scaled,
          status: 'caution' as SemanticStatus,
          reason:
            'Fits today’s caps, using a larger share of your remaining budget.',
        };
      }

      return {
        scaled,
        status: 'safe' as SemanticStatus,
        reason: 'Fits comfortably within all remaining daily nutrient limits.',
      };
    };

    const items = recipes.map((recipe) => {
      const scale = scaleByRecipeId[recipe.id] ?? 1;
      const currentEval = evaluateScale(recipe, scale);
      const halfEval = evaluateScale(recipe, 0.5);
      const isFavorite = favoriteSet.has(recipe.id);

      let score = 0;
      if (currentEval.status === 'safe') score += 100;
      else if (currentEval.status === 'caution') score += 50;
      else score -= 40;

      // Clinical alignment bonus per patient modality and target mode
      let clinicalAlignmentNote = `Balanced for ${activeProfile.modality} nutrition targets.`;
      if (proBudget?.mode === 'target') {
        if (proBudget.remaining > 15 && currentEval.scaled.proteinG >= 18) {
          score += 24;
          clinicalAlignmentNote = `Provides ${currentEval.scaled.proteinG} g protein toward your ${proBudget.limit} g ${activeProfile.modality} goal with ${currentEval.scaled.fluidMl} mL fluid.`;
        } else if (currentEval.scaled.fluidMl <= 50) {
          score += 14;
          clinicalAlignmentNote = `Fluid-light (${currentEval.scaled.fluidMl} mL) to protect your daily fluid room.`;
        }
      } else if (proBudget?.mode === 'cap') {
        if (currentEval.scaled.proteinG <= 12) {
          score += 24;
          clinicalAlignmentNote = `Gentle ${currentEval.scaled.proteinG} g protein keeps your Stage 4 CKD protein limit protected.`;
        } else if (currentEval.scaled.sodiumMg <= 220) {
          score += 12;
          clinicalAlignmentNote = `Low sodium (${currentEval.scaled.sodiumMg} mg) supports steady blood pressure.`;
        }
      }

      if (recipe.suitableModalities.includes(activeProfile.modality)) {
        score += 10;
      }
      if (isFavorite) {
        score += 6;
      }

      return {
        recipe,
        scale,
        scaled: currentEval.scaled,
        fitStatus: currentEval.status,
        fitSummary: currentEval.reason,
        clinicalAlignmentNote,
        fitsAtHalfServing:
          currentEval.status === 'alert' && halfEval.status !== 'alert',
        matchScore: score,
        isFavorite,
      };
    });

    return items.sort((a, b) => b.matchScore - a.matchScore);
  }, [
    recipes,
    scaleByRecipeId,
    activeProfileFavoriteRecipeIds,
    budgetByKey,
    activeProfile.modality,
  ]);

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return evaluatedRecipes.filter((item) => {
      if (viewFilter === 'favorites' && !item.isFavorite) {
        return false;
      }
      if (viewFilter === 'recommended' && item.fitStatus === 'alert') {
        return false;
      }
      if (mealFilter !== 'All' && item.recipe.mealType !== mealFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.recipe.title.toLowerCase().includes(q) ||
        item.recipe.summary.toLowerCase().includes(q) ||
        item.recipe.renalPrepNote.toLowerCase().includes(q) ||
        item.recipe.highlights.some((h) => h.toLowerCase().includes(q)) ||
        item.recipe.ingredients.some((ing) => ing.item.toLowerCase().includes(q))
      );
    });
  }, [evaluatedRecipes, viewFilter, mealFilter, searchQuery]);

  const recommendedCount = useMemo(
    () => evaluatedRecipes.filter((r) => r.fitStatus !== 'alert').length,
    [evaluatedRecipes],
  );

  const favoritesCount = useMemo(
    () => evaluatedRecipes.filter((r) => r.isFavorite).length,
    [evaluatedRecipes],
  );

  const setRecipeScale = (recipeId: string, scale: ServingScale) => {
    setScaleByRecipeId((prev) => ({ ...prev, [recipeId]: scale }));
  };

  const logRecipeToTracker = (item: EvaluatedRecipe) => {
    const now = new Date();
    const timeLabel = now.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const scaleText =
      item.scale === 1
        ? item.recipe.servingLabel
        : `${item.scale}× (${item.recipe.servingLabel})`;

    addLogEntry({
      type: 'meal',
      title: item.recipe.title,
      portionOrAmount: scaleText,
      timestampLabel: timeLabel,
      potassiumMg: item.scaled.potassiumMg,
      phosphorusMg: item.scaled.phosphorusMg,
      sodiumMg: item.scaled.sodiumMg,
      proteinG: item.scaled.proteinG,
      fluidMl: item.scaled.fluidMl,
      note: 'Logged from Renal Recipe Book',
    });

    setLoggedBanner(
      `Logged "${item.recipe.title}" (${item.scale}× serving) to today’s intake tracker.`,
    );
  };

  return {
    activeProfile,
    nutrientStatuses,
    overallGuidance,
    evaluatedRecipes,
    filteredRecipes,
    recommendedCount,
    favoritesCount,
    searchQuery,
    setSearchQuery,
    viewFilter,
    setViewFilter,
    mealFilter,
    setMealFilter,
    setRecipeScale,
    toggleFavoriteRecipe,
    logRecipeToTracker,
    loggedBanner,
    dismissLoggedBanner: () => setLoggedBanner(null),
  };
}
