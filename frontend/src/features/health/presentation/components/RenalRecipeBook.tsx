import React, { useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Clock,
  Plus,
  Search,
  Utensils,
  X,
} from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { RENAL_COPY } from '../../../../data/renalCopy';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';
import { RECIPE_IMAGES } from '../data/recipeImages';
import {
  EvaluatedRecipe,
  RecipeMealFilter,
  RecipeViewFilter,
  ServingScale,
  useRenalRecipes,
} from '../hooks/useRenalRecipes';

const MEAL_FILTERS: RecipeMealFilter[] = [
  'All',
  'Breakfast',
  'Lunch',
  'Dinner',
  'Snack',
];

const SERVING_SCALES: ServingScale[] = [0.5, 1, 1.5];

export const RenalRecipeBook: React.FC = () => {
  const { navigateTo } = useCareContext();
  const {
    activeProfile,
    filteredRecipes,
    evaluatedRecipes,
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
    dismissLoggedBanner,
  } = useRenalRecipes();

  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [recentlyLoggedId, setRecentlyLoggedId] = useState<string | null>(null);

  const selectedDetail: EvaluatedRecipe | undefined = selectedRecipeId
    ? evaluatedRecipes.find((item) => item.recipe.id === selectedRecipeId)
    : undefined;

  const handleLog = (item: EvaluatedRecipe) => {
    logRecipeToTracker(item);
    setRecentlyLoggedId(item.recipe.id);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setMealFilter('All');
    setViewFilter('all');
  };

  return (
    <section
      aria-label="Renal Recipe Book"
      className="space-y-6"
    >
      {/* Feedback banner after logging a recipe */}
      {loggedBanner && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-status-safe-bg)] p-4 text-[var(--rc-status-safe)]"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="text-[15px] font-semibold">{loggedBanner}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigateTo('dashboard')}
              className="min-h-[40px] whitespace-nowrap rounded-[8px] bg-[var(--rc-canvas)] px-3.5 py-1.5 text-[14px] font-semibold text-[var(--rc-primary)] hover:bg-[var(--rc-primary-tint)]"
            >
              View Today’s Plan
            </button>
            <button
              type="button"
              onClick={dismissLoggedBanner}
              aria-label="Dismiss notification"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[8px] hover:bg-[var(--rc-canvas)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Search, personalized view mode & meal category controls */}
      <div className="space-y-4 rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-[20px] font-semibold leading-[1.3] tracking-[-0.015em] text-[var(--rc-ink)]">
              Suggested for {activeProfile.displayName.replace(' (Sample)', '')}’s Limits
            </h2>
            <p className="mt-1 text-[15px] text-[var(--rc-body-muted)]">
              Ranked dynamically by your remaining potassium, phosphorus, sodium, protein, and fluid room today.
            </p>
          </div>

          <div
            role="group"
            aria-label="Recipe recommendation view"
            className="inline-flex flex-wrap rounded-[12px] bg-[var(--rc-surface-subtle)] p-1"
          >
            {(
              [
                {
                  id: 'recommended',
                  label: `Fits Today (${recommendedCount})`,
                },
                {
                  id: 'favorites',
                  label: `Favorites (${favoritesCount})`,
                },
                {
                  id: 'all',
                  label: `All Recipes (${evaluatedRecipes.length})`,
                },
              ] as { id: RecipeViewFilter; label: string }[]
            ).map((tab) => {
              const active = viewFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewFilter(tab.id)}
                  aria-pressed={active}
                  className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-[8px] px-3.5 py-1.5 text-[14px] font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                      : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--rc-text-subtle)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={RENAL_COPY.recipes.searchPlaceholder}
              aria-label={RENAL_COPY.recipes.searchPlaceholder}
              className="min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] py-2.5 pl-11 pr-4 text-[16px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)]"
            />
          </div>

          <div
            role="group"
            aria-label="Filter recipes by meal type"
            className="inline-flex flex-wrap gap-1 rounded-[12px] bg-[var(--rc-surface-subtle)] p-1"
          >
            {MEAL_FILTERS.map((meal) => {
              const selected = mealFilter === meal;
              return (
                <button
                  key={meal}
                  type="button"
                  onClick={() => setMealFilter(meal)}
                  aria-pressed={selected}
                  className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[14px] font-semibold transition-colors ${
                    selected
                      ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                      : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
                  }`}
                >
                  {meal}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Empty state */}
      {filteredRecipes.length === 0 ? (
        <div className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] p-8 text-center">
          <p className="text-[17px] text-[var(--rc-body-muted)]">
            {viewFilter === 'favorites'
              ? RENAL_COPY.recipes.emptyFavoritesMessage
              : RENAL_COPY.recipes.emptyFilterMessage}
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-5 py-2 text-[15px] font-semibold text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
          >
            Show All Recipes
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {filteredRecipes.map((item) => {
            const { recipe, scaled, fitStatus, fitSummary, clinicalAlignmentNote, isFavorite } =
              item;
            const imageSrc = RECIPE_IMAGES[recipe.id];
            const showPhoto = Boolean(imageSrc) && !failedImages[recipe.id];
            const justLogged = recentlyLoggedId === recipe.id;

            return (
              <article
                key={recipe.id}
                className="flex flex-col overflow-hidden rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] shadow-[var(--rc-shadow-card)]"
              >
                {/* Dish image or clean culinary header fallback */}
                {showPhoto ? (
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[var(--rc-surface-subtle)]">
                    <img
                      src={imageSrc}
                      alt={recipe.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({
                          ...prev,
                          [recipe.id]: true,
                        }))
                      }
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="flex items-center justify-between border-b border-[var(--rc-divider-soft)] bg-[var(--rc-surface-subtle)] px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[var(--rc-primary-tint)] text-[var(--rc-primary)]">
                        <Utensils className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-[13px] font-semibold text-[var(--rc-ink)]">
                          {recipe.mealType} Kitchen Prep
                        </p>
                        <p className="tabular-nums-strict text-[13px] text-[var(--rc-text-subtle)]">
                          {scaled.calories} kcal · {recipe.prepTimeMinutes} min
                        </p>
                      </div>
                    </div>
                    <StatusIndicator status={fitStatus} />
                  </div>
                )}

                <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                  <div className="space-y-3">
                    {/* Metadata & fit status */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-[14px] text-[var(--rc-body-muted)]">
                        <span className="font-semibold text-[var(--rc-ink)]">
                          {recipe.mealType}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums-strict">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {recipe.prepTimeMinutes} min
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums-strict">
                          {scaled.calories} kcal
                        </span>
                      </div>

                      {showPhoto && <StatusIndicator status={fitStatus} />}
                    </div>

                    <div>
                      <h3 className="text-[19px] font-semibold leading-[1.3] tracking-[-0.01em] text-[var(--rc-ink)]">
                        {recipe.title}
                      </h3>
                      <p className="mt-1.5 text-[15px] leading-[1.45] text-[var(--rc-body-muted)]">
                        {recipe.summary}
                      </p>
                    </div>

                    {/* Clean unboxed highlights */}
                    <p className="text-[13px] font-medium text-[var(--rc-secondary-teal)]">
                      {recipe.highlights.join(' · ')}
                    </p>

                    {/* Serving portion selector */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--rc-divider-soft)] pt-3">
                      <span className="text-[13px] font-semibold text-[var(--rc-text-subtle)]">
                        Serving size ({recipe.servingLabel})
                      </span>
                      <div
                        role="group"
                        aria-label={`Serving multiplier for ${recipe.title}`}
                        className="inline-flex rounded-[10px] bg-[var(--rc-surface-subtle)] p-0.5"
                      >
                        {SERVING_SCALES.map((scaleOption) => {
                          const active = item.scale === scaleOption;
                          return (
                            <button
                              key={scaleOption}
                              type="button"
                              onClick={() =>
                                setRecipeScale(recipe.id, scaleOption)
                              }
                              aria-pressed={active}
                              className={`tabular-nums-strict min-h-[36px] shrink-0 whitespace-nowrap rounded-[8px] px-2.5 py-1 text-[13px] font-semibold transition-colors ${
                                active
                                  ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                                  : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
                              }`}
                            >
                              {scaleOption}×
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Tabular nutrient figures */}
                    <dl className="grid grid-cols-3 gap-x-3 gap-y-2.5 border-t border-[var(--rc-divider-soft)] pt-3 sm:grid-cols-5">
                      <div>
                        <dt className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                          Potassium
                        </dt>
                        <dd className="tabular-nums-strict text-[15px] font-semibold text-[var(--rc-ink)]">
                          {scaled.potassiumMg} mg
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                          Phosphorus
                        </dt>
                        <dd className="tabular-nums-strict text-[15px] font-semibold text-[var(--rc-ink)]">
                          {scaled.phosphorusMg} mg
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                          Sodium
                        </dt>
                        <dd className="tabular-nums-strict text-[15px] font-semibold text-[var(--rc-ink)]">
                          {scaled.sodiumMg} mg
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                          Protein
                        </dt>
                        <dd className="tabular-nums-strict text-[15px] font-semibold text-[var(--rc-ink)]">
                          {scaled.proteinG} g
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                          Fluid
                        </dt>
                        <dd className="tabular-nums-strict text-[15px] font-semibold text-[var(--rc-ink)]">
                          {scaled.fluidMl} mL
                        </dd>
                      </div>
                    </dl>

                    {/* Personalized fit explanation & optional half-serving suggestion */}
                    <div className="space-y-1 border-t border-[var(--rc-divider-soft)] pt-3 text-[14px]">
                      <p className="font-semibold text-[var(--rc-ink)]">
                        {fitSummary}
                      </p>
                      <p className="text-[var(--rc-body-muted)]">
                        {clinicalAlignmentNote}
                      </p>
                      {item.fitsAtHalfServing && (
                        <button
                          type="button"
                          onClick={() => setRecipeScale(recipe.id, 0.5)}
                          className="mt-1 inline-flex min-h-[36px] items-center rounded-[8px] bg-[var(--rc-primary-tint)] px-3 py-1 text-[13px] font-semibold text-[var(--rc-primary)] hover:underline"
                        >
                          Switch to 0.5× portion to fit today’s remaining room
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Actions row */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--rc-divider-soft)] pt-4">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleFavoriteRecipe(recipe.id)}
                        aria-pressed={isFavorite}
                        className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[12px] border px-3.5 py-2 text-[14px] font-semibold transition-colors ${
                          isFavorite
                            ? 'border-[var(--rc-primary)] bg-[var(--rc-primary-tint)] text-[var(--rc-primary)]'
                            : 'border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]'
                        }`}
                      >
                        <Bookmark
                          className={`h-4 w-4 shrink-0 ${isFavorite ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                        <span>{isFavorite ? 'Saved' : 'Save'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedRecipeId(recipe.id)}
                        className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2 text-[14px] font-semibold text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
                      >
                        View Recipe
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleLog(item)}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-4 py-2 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)]"
                    >
                      {justLogged ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{justLogged ? 'Logged Again' : 'Log to Intake'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Recipe Detail Modal */}
      {selectedDetail && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="recipe-detail-heading"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-[680px] overflow-y-auto rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] p-5 shadow-[var(--rc-shadow-sticky)] sm:p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--rc-divider-soft)] pb-4">
              <div className="space-y-1">
                <p className="text-[14px] text-[var(--rc-body-muted)]">
                  {selectedDetail.recipe.mealType} ·{' '}
                  <span className="tabular-nums-strict">
                    {selectedDetail.recipe.prepTimeMinutes} min prep
                  </span>{' '}
                  · {selectedDetail.scale}× serving
                </p>
                <h3
                  id="recipe-detail-heading"
                  className="text-[22px] font-semibold leading-[1.25] text-[var(--rc-ink)]"
                >
                  {selectedDetail.recipe.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setSelectedRecipeId(null)}
                aria-label="Close recipe details"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              {RECIPE_IMAGES[selectedDetail.recipe.id] &&
                !failedImages[selectedDetail.recipe.id] && (
                  <div className="aspect-[16/9] w-full overflow-hidden rounded-[12px] bg-[var(--rc-surface-subtle)]">
                    <img
                      src={RECIPE_IMAGES[selectedDetail.recipe.id]}
                      alt={selectedDetail.recipe.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <StatusIndicator status={selectedDetail.fitStatus} />
                <div
                  role="group"
                  aria-label="Adjust recipe serving size"
                  className="inline-flex rounded-[10px] bg-[var(--rc-surface-subtle)] p-0.5"
                >
                  {SERVING_SCALES.map((scaleOption) => {
                    const active = selectedDetail.scale === scaleOption;
                    return (
                      <button
                        key={scaleOption}
                        type="button"
                        onClick={() =>
                          setRecipeScale(selectedDetail.recipe.id, scaleOption)
                        }
                        aria-pressed={active}
                        className={`tabular-nums-strict min-h-[36px] whitespace-nowrap rounded-[8px] px-3 py-1 text-[13px] font-semibold ${
                          active
                            ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                            : 'text-[var(--rc-body-muted)]'
                        }`}
                      >
                        {scaleOption}× serving
                      </button>
                    );
                  })}
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-3 border-y border-[var(--rc-divider-soft)] py-4 sm:grid-cols-5">
                <div>
                  <dt className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                    Potassium
                  </dt>
                  <dd className="tabular-nums-strict text-[16px] font-semibold text-[var(--rc-ink)]">
                    {selectedDetail.scaled.potassiumMg} mg
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                    Phosphorus
                  </dt>
                  <dd className="tabular-nums-strict text-[16px] font-semibold text-[var(--rc-ink)]">
                    {selectedDetail.scaled.phosphorusMg} mg
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                    Sodium
                  </dt>
                  <dd className="tabular-nums-strict text-[16px] font-semibold text-[var(--rc-ink)]">
                    {selectedDetail.scaled.sodiumMg} mg
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                    Protein
                  </dt>
                  <dd className="tabular-nums-strict text-[16px] font-semibold text-[var(--rc-ink)]">
                    {selectedDetail.scaled.proteinG} g
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                    Fluid
                  </dt>
                  <dd className="tabular-nums-strict text-[16px] font-semibold text-[var(--rc-ink)]">
                    {selectedDetail.scaled.fluidMl} mL
                  </dd>
                </div>
              </dl>

              <div className="space-y-2">
                <h4 className="text-[16px] font-semibold text-[var(--rc-ink)]">
                  Renal Preparation Note
                </h4>
                <p className="text-[15px] leading-[1.5] text-[var(--rc-body-muted)]">
                  {selectedDetail.recipe.renalPrepNote}
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-[16px] font-semibold text-[var(--rc-ink)]">
                  Ingredients (per 1× serving)
                </h4>
                <ul className="divide-y divide-[var(--rc-divider-soft)] rounded-[12px] border border-[var(--rc-hairline)]">
                  {selectedDetail.recipe.ingredients.map((ing, idx) => (
                    <li
                      key={idx}
                      className="flex items-center justify-between gap-4 px-4 py-2.5 text-[15px]"
                    >
                      <span className="text-[var(--rc-ink)]">{ing.item}</span>
                      <span className="tabular-nums-strict shrink-0 font-semibold text-[var(--rc-body-muted)]">
                        {ing.amount}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <h4 className="text-[16px] font-semibold text-[var(--rc-ink)]">
                  Preparation Steps
                </h4>
                <ol className="space-y-2 text-[15px] leading-[1.5] text-[var(--rc-body)]">
                  {selectedDetail.recipe.instructions.map((step, idx) => (
                    <li key={idx} className="flex gap-3">
                      <span className="tabular-nums-strict font-semibold text-[var(--rc-primary)]">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--rc-divider-soft)] pt-4">
                <button
                  type="button"
                  onClick={() => toggleFavoriteRecipe(selectedDetail.recipe.id)}
                  aria-pressed={selectedDetail.isFavorite}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-[12px] border px-4 py-2 text-[15px] font-semibold transition-colors ${
                    selectedDetail.isFavorite
                      ? 'border-[var(--rc-primary)] bg-[var(--rc-primary-tint)] text-[var(--rc-primary)]'
                      : 'border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]'
                  }`}
                >
                  <Bookmark
                    className={`h-4 w-4 shrink-0 ${selectedDetail.isFavorite ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {selectedDetail.isFavorite
                      ? 'Saved in Favorites'
                      : 'Save to Favorites'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleLog(selectedDetail);
                    setSelectedRecipeId(null);
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)]"
                >
                  <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Log {selectedDetail.scale}× Serving to Intake
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
