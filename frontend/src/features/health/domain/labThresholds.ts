import { CareModality, MonthlyLabPanelEntry } from '../../auth/domain/types';

export type LabMarkerKey =
  | 'creatinineMgDl'
  | 'bunMgDl'
  | 'potassiumMeqL'
  | 'phosphorusMgDl';

export interface LabSafeRange {
  key: LabMarkerKey;
  label: string;
  shortLabel: string;
  unit: string;
  decimals: number;
  min: number;
  max: number;
  criticalHigh?: number;
  criticalLow?: number;
  rangeLabel: string;
}

export interface LabThresholdBreach {
  markerKey: LabMarkerKey;
  markerLabel: string;
  shortLabel: string;
  value: number;
  unit: string;
  decimals: number;
  min: number;
  max: number;
  safeRangeLabel: string;
  direction: 'high' | 'low';
  severity: 'warning' | 'critical';
  deltaLabel: string;
  recommendedAction: string;
}

export interface LabPanelThresholdEvaluation {
  panelId?: string;
  recordedDate: string;
  monthLabel: string;
  breaches: LabThresholdBreach[];
  hasBreach: boolean;
  hasCritical: boolean;
}

export function getLabSafeRangesForModality(
  modality: CareModality,
): Record<LabMarkerKey, LabSafeRange> {
  if (modality === 'CKD') {
    return {
      creatinineMgDl: {
        key: 'creatinineMgDl',
        label: 'Serum Creatinine',
        shortLabel: 'Creatinine',
        unit: 'mg/dL',
        decimals: 1,
        min: 0.7,
        max: 4.0,
        criticalHigh: 5.0,
        rangeLabel: '0.7 – 4.0 mg/dL (Stage 4 CKD)',
      },
      bunMgDl: {
        key: 'bunMgDl',
        label: 'Blood Urea Nitrogen (BUN)',
        shortLabel: 'BUN',
        unit: 'mg/dL',
        decimals: 0,
        min: 10,
        max: 50,
        criticalHigh: 65,
        rangeLabel: '10 – 50 mg/dL (CKD plan)',
      },
      potassiumMeqL: {
        key: 'potassiumMeqL',
        label: 'Serum Potassium',
        shortLabel: 'Potassium',
        unit: 'mEq/L',
        decimals: 1,
        min: 3.5,
        max: 5.0,
        criticalHigh: 5.5,
        criticalLow: 3.1,
        rangeLabel: '3.5 – 5.0 mEq/L',
      },
      phosphorusMgDl: {
        key: 'phosphorusMgDl',
        label: 'Serum Phosphorus',
        shortLabel: 'Phosphorus',
        unit: 'mg/dL',
        decimals: 1,
        min: 2.7,
        max: 4.6,
        criticalHigh: 5.5,
        criticalLow: 2.0,
        rangeLabel: '2.7 – 4.6 mg/dL (CKD target)',
      },
    };
  }

  if (modality === 'PD') {
    return {
      creatinineMgDl: {
        key: 'creatinineMgDl',
        label: 'Serum Creatinine',
        shortLabel: 'Creatinine',
        unit: 'mg/dL',
        decimals: 1,
        min: 3.5,
        max: 10.5,
        criticalHigh: 12.5,
        rangeLabel: '3.5 – 10.5 mg/dL (APD baseline)',
      },
      bunMgDl: {
        key: 'bunMgDl',
        label: 'Blood Urea Nitrogen (BUN)',
        shortLabel: 'BUN',
        unit: 'mg/dL',
        decimals: 0,
        min: 20,
        max: 65,
        criticalHigh: 80,
        rangeLabel: '20 – 65 mg/dL (PD plan)',
      },
      potassiumMeqL: {
        key: 'potassiumMeqL',
        label: 'Serum Potassium',
        shortLabel: 'Potassium',
        unit: 'mEq/L',
        decimals: 1,
        min: 3.5,
        max: 5.0,
        criticalHigh: 5.5,
        criticalLow: 3.1,
        rangeLabel: '3.5 – 5.0 mEq/L',
      },
      phosphorusMgDl: {
        key: 'phosphorusMgDl',
        label: 'Serum Phosphorus',
        shortLabel: 'Phosphorus',
        unit: 'mg/dL',
        decimals: 1,
        min: 3.0,
        max: 5.5,
        criticalHigh: 6.2,
        criticalLow: 2.2,
        rangeLabel: '3.0 – 5.5 mg/dL',
      },
    };
  }

  // Default: Hemodialysis (HD)
  return {
    creatinineMgDl: {
      key: 'creatinineMgDl',
      label: 'Serum Creatinine',
      shortLabel: 'Creatinine',
      unit: 'mg/dL',
      decimals: 1,
      min: 4.0,
      max: 11.5,
      criticalHigh: 13.5,
      rangeLabel: '4.0 – 11.5 mg/dL (Pre-HD)',
    },
    bunMgDl: {
      key: 'bunMgDl',
      label: 'Blood Urea Nitrogen (BUN)',
      shortLabel: 'BUN',
      unit: 'mg/dL',
      decimals: 0,
      min: 20,
      max: 65,
      criticalHigh: 80,
      rangeLabel: '20 – 65 mg/dL (Pre-HD)',
    },
    potassiumMeqL: {
      key: 'potassiumMeqL',
      label: 'Serum Potassium',
      shortLabel: 'Potassium',
      unit: 'mEq/L',
      decimals: 1,
      min: 3.5,
      max: 5.2,
      criticalHigh: 5.5,
      criticalLow: 3.1,
      rangeLabel: '3.5 – 5.2 mEq/L',
    },
    phosphorusMgDl: {
      key: 'phosphorusMgDl',
      label: 'Serum Phosphorus',
      shortLabel: 'Phosphorus',
      unit: 'mg/dL',
      decimals: 1,
      min: 3.0,
      max: 5.5,
      criticalHigh: 6.2,
      criticalLow: 2.2,
      rangeLabel: '3.0 – 5.5 mg/dL',
    },
  };
}

function getActionGuidance(
  key: LabMarkerKey,
  direction: 'high' | 'low',
  modality: CareModality,
): string {
  if (key === 'potassiumMeqL') {
    if (direction === 'high') {
      return modality === 'CKD'
        ? 'Contact your nephrology clinic promptly, review potassium-rich meals in Meal Check, and confirm ACE/ARB medication instructions.'
        : 'Notify your dialysis team before next session, avoid high-potassium concentrates/juices, and verify no missed treatments.';
    }
    return 'Report low potassium to your care team promptly before adjusting supplements or dialysis bath prescriptions.';
  }

  if (key === 'phosphorusMgDl') {
    if (direction === 'high') {
      return 'Double-check food labels for "PHOS" additives using MacroScanner and confirm phosphate binder timing with every meal.';
    }
    return 'Discuss low phosphorus with your renal dietitian to verify nutritional intake and binder dosing.';
  }

  if (key === 'bunMgDl') {
    return direction === 'high'
      ? 'Review recent protein intake, hydration balance, and dialysis adequacy (Kt/V) with your nephrologist.'
      : 'Low BUN can reflect reduced protein intake; review daily protein targets with your dietitian.';
  }

  return direction === 'high'
    ? 'Share this creatinine trend with your nephrologist to evaluate renal clearance or dialysis adequacy.'
    : 'Review this creatinine reading at your next clinic visit.';
}

export function evaluateSingleLabValue(
  key: LabMarkerKey,
  value: number,
  modality: CareModality,
): LabThresholdBreach | null {
  if (!Number.isFinite(value) || value <= 0) return null;

  const ranges = getLabSafeRangesForModality(modality);
  const spec = ranges[key];

  if (value > spec.max) {
    const diff = value - spec.max;
    const isCritical =
      spec.criticalHigh !== undefined && value >= spec.criticalHigh;
    return {
      markerKey: key,
      markerLabel: spec.label,
      shortLabel: spec.shortLabel,
      value,
      unit: spec.unit,
      decimals: spec.decimals,
      min: spec.min,
      max: spec.max,
      safeRangeLabel: spec.rangeLabel,
      direction: 'high',
      severity: isCritical ? 'critical' : 'warning',
      deltaLabel: `+${diff.toFixed(spec.decimals)} ${spec.unit} above ${spec.max.toFixed(spec.decimals)} limit`,
      recommendedAction: getActionGuidance(key, 'high', modality),
    };
  }

  if (value < spec.min) {
    const diff = spec.min - value;
    const isCritical =
      spec.criticalLow !== undefined && value <= spec.criticalLow;
    return {
      markerKey: key,
      markerLabel: spec.label,
      shortLabel: spec.shortLabel,
      value,
      unit: spec.unit,
      decimals: spec.decimals,
      min: spec.min,
      max: spec.max,
      safeRangeLabel: spec.rangeLabel,
      direction: 'low',
      severity: isCritical ? 'critical' : 'warning',
      deltaLabel: `-${diff.toFixed(spec.decimals)} ${spec.unit} below ${spec.min.toFixed(spec.decimals)} floor`,
      recommendedAction: getActionGuidance(key, 'low', modality),
    };
  }

  return null;
}

export function evaluateLabPanelThresholds(
  panel: Pick<
    MonthlyLabPanelEntry,
    | 'creatinineMgDl'
    | 'bunMgDl'
    | 'potassiumMeqL'
    | 'phosphorusMgDl'
    | 'recordedDate'
    | 'monthLabel'
  > & { id?: string },
  modality: CareModality,
): LabPanelThresholdEvaluation {
  const keys: LabMarkerKey[] = [
    'potassiumMeqL',
    'phosphorusMgDl',
    'bunMgDl',
    'creatinineMgDl',
  ];

  const breaches = keys
    .map((key) => evaluateSingleLabValue(key, panel[key], modality))
    .filter((b): b is LabThresholdBreach => b !== null);

  return {
    panelId: panel.id,
    recordedDate: panel.recordedDate,
    monthLabel: panel.monthLabel,
    breaches,
    hasBreach: breaches.length > 0,
    hasCritical: breaches.some((b) => b.severity === 'critical'),
  };
}
