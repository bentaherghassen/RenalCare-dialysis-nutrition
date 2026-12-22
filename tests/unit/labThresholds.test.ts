import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  evaluateLabPanelThresholds,
  evaluateSingleLabValue,
  getLabSafeRangesForModality,
} from '../../frontend/src/features/health/domain/labThresholds.ts';

describe('renal lab threshold evaluation', () => {
  it('provides distinct safe bounds for CKD, PD, and HD modalities', () => {
    const hd = getLabSafeRangesForModality('HD');
    const ckd = getLabSafeRangesForModality('CKD');
    const pd = getLabSafeRangesForModality('PD');

    assert.equal(hd.potassiumMeqL.max, 5.2);
    assert.equal(ckd.potassiumMeqL.max, 5.0);
    assert.equal(pd.phosphorusMgDl.max, 5.5);
    assert.equal(ckd.phosphorusMgDl.max, 4.6);
  });

  it('ignores non-positive or non-finite lab values', () => {
    assert.equal(evaluateSingleLabValue('potassiumMeqL', 0, 'HD'), null);
    assert.equal(evaluateSingleLabValue('potassiumMeqL', Number.NaN, 'HD'), null);
  });

  it('classifies warning vs critical high/low thresholds accurately', () => {
    assert.equal(evaluateSingleLabValue('potassiumMeqL', 4.6, 'HD'), null);

    const warningHigh = evaluateSingleLabValue('potassiumMeqL', 5.3, 'HD');
    assert.ok(warningHigh);
    assert.equal(warningHigh.direction, 'high');
    assert.equal(warningHigh.severity, 'warning');

    const criticalHigh = evaluateSingleLabValue('potassiumMeqL', 5.8, 'HD');
    assert.ok(criticalHigh);
    assert.equal(criticalHigh.direction, 'high');
    assert.equal(criticalHigh.severity, 'critical');

    const criticalLow = evaluateSingleLabValue('potassiumMeqL', 3.0, 'HD');
    assert.ok(criticalLow);
    assert.equal(criticalLow.direction, 'low');
    assert.equal(criticalLow.severity, 'critical');
  });

  it('evaluates full monthly lab panels and aggregates breach flags', () => {
    const clean = evaluateLabPanelThresholds(
      {
        id: 'lab-1',
        monthLabel: 'Dec 2026',
        recordedDate: '2026-12-01',
        creatinineMgDl: 7.4,
        bunMgDl: 48,
        potassiumMeqL: 4.5,
        phosphorusMgDl: 4.4,
      },
      'HD',
    );
    assert.equal(clean.hasBreach, false);
    assert.equal(clean.hasCritical, false);
    assert.equal(clean.breaches.length, 0);

    const breached = evaluateLabPanelThresholds(
      {
        id: 'lab-2',
        monthLabel: 'Dec 2026',
        recordedDate: '2026-12-05',
        creatinineMgDl: 14.0,
        bunMgDl: 70,
        potassiumMeqL: 5.9,
        phosphorusMgDl: 6.4,
      },
      'HD',
    );
    assert.equal(breached.hasBreach, true);
    assert.equal(breached.hasCritical, true);
    assert.equal(breached.breaches.length, 4);
  });
});
