import {
  DailyLogEntry,
  MedicationAdherenceDayPoint,
  MonthlyLabPanelEntry,
  PatientProfile,
} from '../../auth/domain/types';
import {
  LabMarkerKey,
  LabPanelThresholdEvaluation,
  LabThresholdBreach,
  evaluateLabPanelThresholds,
  evaluateSingleLabValue,
  getLabSafeRangesForModality,
} from './labThresholds';

export interface SixMonthMarkerSummary {
  key: LabMarkerKey;
  label: string;
  shortLabel: string;
  unit: string;
  decimals: number;
  safeRangeLabel: string;
  baselineValue: number | null;
  latestValue: number | null;
  meanValue: number | null;
  minValue: number | null;
  maxValue: number | null;
  netDelta: number | null;
  breachCount: number;
  latestBreach: LabThresholdBreach | null;
}

export interface SixMonthClinicalSummary {
  periodLabel: string;
  panelCount: number;
  panels: MonthlyLabPanelEntry[];
  panelEvaluations: LabPanelThresholdEvaluation[];
  totalBreachEvents: number;
  markerSummaries: SixMonthMarkerSummary[];
  adherencePct: number;
  adherenceWindowLabel: string;
  missedDoseDays: number;
  topMissedContexts: string[];
  avgBpLabel: string;
  weightRangeLabel: string;
  peakDeltaLabel: string;
}

const MARKER_KEYS: LabMarkerKey[] = [
  'creatinineMgDl',
  'bunMgDl',
  'potassiumMeqL',
  'phosphorusMgDl',
];

function subtractSixMonthsIso(anchorIso: string): string {
  const parsed = new Date(`${anchorIso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return '2026-06-01';
  }
  const copy = new Date(parsed);
  copy.setMonth(copy.getMonth() - 6);
  return copy.toISOString().slice(0, 10);
}

export function buildSixMonthClinicalSummary(params: {
  profile: PatientProfile;
  monthlyLabs: MonthlyLabPanelEntry[];
  adherenceHistory: MedicationAdherenceDayPoint[];
  latestWeightEntry?: DailyLogEntry;
}): SixMonthClinicalSummary {
  const { profile, monthlyLabs, adherenceHistory, latestWeightEntry } = params;

  const sortedAll = [...monthlyLabs].sort((a, b) =>
    a.recordedDate.localeCompare(b.recordedDate),
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const latestLabDate =
    sortedAll.length > 0 ? sortedAll[sortedAll.length - 1].recordedDate : todayIso;
  const anchorIso = latestLabDate > todayIso ? latestLabDate : todayIso;
  const cutoffIso = subtractSixMonthsIso(anchorIso);

  const panels = sortedAll.filter((p) => p.recordedDate >= cutoffIso);
  const safeRanges = getLabSafeRangesForModality(profile.modality);

  const panelEvaluations = panels.map((panel) =>
    evaluateLabPanelThresholds(panel, profile.modality),
  );

  const totalBreachEvents = panelEvaluations.reduce(
    (sum, item) => sum + item.breaches.length,
    0,
  );

  const markerSummaries: SixMonthMarkerSummary[] = MARKER_KEYS.map((key) => {
    const spec = safeRanges[key];
    if (panels.length === 0) {
      return {
        key,
        label: spec.label,
        shortLabel: spec.shortLabel,
        unit: spec.unit,
        decimals: spec.decimals,
        safeRangeLabel: spec.rangeLabel,
        baselineValue: null,
        latestValue: null,
        meanValue: null,
        minValue: null,
        maxValue: null,
        netDelta: null,
        breachCount: 0,
        latestBreach: null,
      };
    }

    const values = panels.map((p) => p[key]);
    const baselineValue = values[0];
    const latestValue = values[values.length - 1];
    const meanValue = values.reduce((s, v) => s + v, 0) / values.length;
    const minValue = Math.min(...values);
    const maxValue = Math.max(...values);
    const netDelta = latestValue - baselineValue;

    const breachCount = panels.filter(
      (p) => evaluateSingleLabValue(key, p[key], profile.modality) !== null,
    ).length;

    const latestBreach = evaluateSingleLabValue(
      key,
      latestValue,
      profile.modality,
    );

    return {
      key,
      label: spec.label,
      shortLabel: spec.shortLabel,
      unit: spec.unit,
      decimals: spec.decimals,
      safeRangeLabel: spec.rangeLabel,
      baselineValue,
      latestValue,
      meanValue,
      minValue,
      maxValue,
      netDelta,
      breachCount,
      latestBreach,
    };
  });

  const periodLabel =
    panels.length > 0
      ? `${panels[0].recordedDate} to ${panels[panels.length - 1].recordedDate}`
      : `${cutoffIso} to ${anchorIso} (Last 6 Months)`;

  // 30-day adherence aggregate
  const totalScheduled = adherenceHistory.reduce(
    (s, d) => s + d.scheduledDoses,
    0,
  );
  const totalTaken = adherenceHistory.reduce((s, d) => s + d.takenDoses, 0);
  const adherencePct =
    totalScheduled > 0 ? Math.round((totalTaken / totalScheduled) * 100) : 100;
  const missedDoseDays = adherenceHistory.filter((d) => d.missedDoses > 0).length;
  const contextCounts = new Map<string, number>();
  adherenceHistory.forEach((d) => {
    if (d.missedContext) {
      contextCounts.set(
        d.missedContext,
        (contextCounts.get(d.missedContext) ?? 0) + 1,
      );
    }
  });
  const topMissedContexts = [...contextCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([ctx, count]) => (count > 1 ? `${ctx} (${count}×)` : ctx));

  const adherenceWindowLabel =
    adherenceHistory.length > 0
      ? `${adherenceHistory[0].shortDate} – ${adherenceHistory[adherenceHistory.length - 1].shortDate}`
      : 'Recent 30 days';

  // Weight & BP summary
  const rawTrends = profile.weeklyTrends ?? [];
  const trends = rawTrends.map((pt, idx) =>
    idx === rawTrends.length - 1 && latestWeightEntry?.weightKg != null
      ? { ...pt, weightKg: latestWeightEntry.weightKg }
      : pt,
  );
  const avgSys =
    trends.length > 0
      ? Math.round(trends.reduce((s, p) => s + p.systolicBp, 0) / trends.length)
      : 0;
  const avgDia =
    trends.length > 0
      ? Math.round(trends.reduce((s, p) => s + p.diastolicBp, 0) / trends.length)
      : 0;
  const avgBpLabel =
    trends.length > 0
      ? `${avgSys}/${avgDia} mmHg (7-day avg) · Latest ${profile.renalFunction.bloodPressure}`
      : profile.renalFunction.bloodPressure;

  const weights = trends.map((t) => t.weightKg);
  const dryTarget = profile.dryWeightKg ?? (trends[0]?.dryWeightKg ?? null);
  const minW = weights.length > 0 ? Math.min(...weights) : null;
  const maxW = weights.length > 0 ? Math.max(...weights) : null;
  const weightRangeLabel =
    minW !== null && maxW !== null
      ? `${minW.toFixed(1)} – ${maxW.toFixed(1)} kg`
      : 'Not recorded';
  const peakDeltaLabel =
    maxW !== null && dryTarget !== null
      ? `${maxW - dryTarget >= 0 ? '+' : ''}${(maxW - dryTarget).toFixed(1)} kg vs. ${dryTarget.toFixed(1)} kg dry weight`
      : 'No dry weight target';

  return {
    periodLabel,
    panelCount: panels.length,
    panels,
    panelEvaluations,
    totalBreachEvents,
    markerSummaries,
    adherencePct,
    adherenceWindowLabel,
    missedDoseDays,
    topMissedContexts,
    avgBpLabel,
    weightRangeLabel,
    peakDeltaLabel,
  };
}
