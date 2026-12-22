import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateCombinedFoodImpact,
  calculateNutrientTotals,
  evaluateFoodSelectionFit,
  inferFoodLogEntryType,
  evaluateNutrientStatus,
} from '../../frontend/src/features/health/domain/renalCalculations.ts';
import type { NutrientTarget } from '../../frontend/src/features/auth/domain/types.ts';

describe('renal domain calculations', () => {
  it('calculates totals independently from React presentation hooks', () => {
    const totals = calculateNutrientTotals([
      { potassiumMg: 120, phosphorusMg: 40, sodiumMg: 80, proteinG: 4, fluidMl: 150 },
      { potassiumMg: 30, phosphorusMg: 10, sodiumMg: 20, proteinG: 2, fluidMl: 50 },
    ]);
    assert.deepEqual(totals, {
      potassium: 150,
      phosphorus: 50,
      sodium: 100,
      protein: 6,
      fluid: 200,
    });
  });

  it('classifies nutrient targets with the existing threshold policy', () => {
    const target = {
      key: 'potassium',
      label: 'Potassium',
      unit: 'mg',
      dailyLimit: 1000,
      mode: 'cap',
      guidanceNote: '',
    } as NutrientTarget;
    assert.equal(evaluateNutrientStatus(target, 850).status, 'caution');
    assert.equal(evaluateNutrientStatus(target, 1100).status, 'alert');
  });

  it('calculates combined meal impact and log classification outside the React hook', () => {
    const result = calculateCombinedFoodImpact(
      [{ potassiumMg: 100, phosphorusMg: 20, sodiumMg: 30, proteinG: 4, fluidMl: 0 }],
      { potassium: { remaining: 500, limit: 1000, consumed: 500, mode: 'cap' } },
    );
    assert.equal(result.potassiumMg, 100);
    assert.equal(inferFoodLogEntryType({ fluidMl: 250, proteinG: 0 }), 'fluid');
    assert.equal(inferFoodLogEntryType({ fluidMl: 0, proteinG: 10 }), 'meal');
  });

  it('evaluates meal fit against the active profile remaining allowances', () => {
    const fit = evaluateFoodSelectionFit(
      { potassiumMg: 300, phosphorusMg: 50, sodiumMg: 100, fluidMl: 50 },
      {
        potassium: { remaining: 200, limit: 1000, consumed: 800, mode: 'cap' },
        phosphorus: { remaining: 500, limit: 800, consumed: 300, mode: 'cap' },
        sodium: { remaining: 500, limit: 2000, consumed: 1500, mode: 'cap' },
        fluid: { remaining: 500, limit: 1000, consumed: 500, mode: 'cap' },
      },
    );
    assert.equal(fit.status, 'alert');
    assert.match(fit.reason, /potassium/);
  });
});
