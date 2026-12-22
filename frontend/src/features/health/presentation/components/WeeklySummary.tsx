import React, { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { RENAL_COPY } from '../../../../data/renalCopy';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';
import {
  DailyLogEntry,
  DayCadence,
  PatientProfile,
  SemanticStatus,
} from '../../../auth/domain/types';
import {
  evaluateNutrientStatus,
  useRenalBudget,
} from '../hooks/useRenalBudget';

interface WeeklySummaryProps {
  profile?: PatientProfile;
  cadence?: DayCadence;
  logs?: DailyLogEntry[];
  latestWeightEntry?: DailyLogEntry;
}

interface WeeklyInsightItem {
  id: string;
  domain: string;
  status: SemanticStatus;
  statusLabel: string;
  summaryText: string;
  guidanceText: string;
}

export const WeeklySummary: React.FC<WeeklySummaryProps> = ({
  profile: profileProp,
  cadence: cadenceProp,
  logs: logsProp,
  latestWeightEntry: weightProp,
}) => {
  const {
    activeProfile,
    activeCadence,
    activeProfileLogs,
    latestWeightEntry: contextWeight,
  } = useRenalBudget();

  const [copied, setCopied] = useState(false);

  const profile = profileProp ?? activeProfile;
  const cadence = cadenceProp ?? activeCadence;
  const logs = logsProp ?? activeProfileLogs;
  const latestWeight = weightProp ?? contextWeight;

  const aggregated = useMemo(() => {
    const targets =
      profile.targetsByCadence[cadence] ??
      Object.values(profile.targetsByCadence)[0]!;

    // 1. Aggregate HealthTrends (7-day weight & blood pressure)
    const rawTrends = profile.weeklyTrends ?? [];
    const trendData = rawTrends.map((point, idx) =>
      idx === rawTrends.length - 1 && latestWeight?.weightKg != null
        ? { ...point, weightKg: latestWeight.weightKg }
        : point,
    );

    const hasTrends = trendData.length > 0;
    const weights = trendData.map((d) => d.weightKg);
    const minWeight = hasTrends ? Math.min(...weights) : 0;
    const maxWeight = hasTrends ? Math.max(...weights) : 0;
    const dryWeight = hasTrends ? trendData[0].dryWeightKg : (profile.dryWeightKg ?? 0);
    const maxGain = hasTrends ? maxWeight - dryWeight : 0;
    const avgSys = hasTrends
      ? Math.round(
          trendData.reduce((sum, d) => sum + d.systolicBp, 0) / trendData.length,
        )
      : 0;
    const avgDia = hasTrends
      ? Math.round(
          trendData.reduce((sum, d) => sum + d.diastolicBp, 0) / trendData.length,
        )
      : 0;
    const elevatedBpDays = trendData.filter(
      (d) => d.systolicBp >= 135 || d.diastolicBp >= 85,
    ).length;

    // 2. Aggregate NutritionalTracker (protein, potassium, phosphorus)
    const proteinSum = logs.reduce((sum, e) => sum + e.proteinG, 0);
    const potassiumSum = logs.reduce((sum, e) => sum + e.potassiumMg, 0);
    const phosphorusSum = logs.reduce((sum, e) => sum + e.phosphorusMg, 0);

    const proteinEval = evaluateNutrientStatus(targets.protein, proteinSum);
    const potassiumEval = evaluateNutrientStatus(targets.potassium, potassiumSum);
    const phosphorusEval = evaluateNutrientStatus(targets.phosphorus, phosphorusSum);

    const proteinPct =
      targets.protein.dailyLimit > 0
        ? Math.round((proteinSum / targets.protein.dailyLimit) * 100)
        : 0;

    // 3. Aggregate FluidTracker (beverages + food fluid)
    let beverageMl = 0;
    let foodLiquidMl = 0;
    for (const entry of logs) {
      if (entry.fluidMl > 0) {
        if (entry.type === 'fluid') beverageMl += entry.fluidMl;
        else foodLiquidMl += entry.fluidMl;
      }
    }
    const totalFluidMl = beverageMl + foodLiquidMl;
    const fluidRemaining = Math.max(0, targets.fluid.dailyLimit - totalFluidMl);
    const fluidPct =
      targets.fluid.dailyLimit > 0
        ? Math.round((totalFluidMl / targets.fluid.dailyLimit) * 100)
        : 0;
    const fluidEval = evaluateNutrientStatus(targets.fluid, totalFluidMl);

    // Derive structured clinical insights
    const weightBpStatus: { status: SemanticStatus; label: string } =
      maxGain > 2.2 || avgSys >= 140
        ? { status: 'alert', label: 'Review needed' }
        : maxGain > 1.5 || avgSys >= 130
          ? { status: 'caution', label: 'Monitor closely' }
          : { status: 'safe', label: 'Within target' };

    const nutritionStatus: { status: SemanticStatus; label: string } =
      potassiumEval.status === 'alert' || phosphorusEval.status === 'alert'
        ? { status: 'alert', label: 'Limit exceeded' }
        : potassiumEval.status === 'caution' || phosphorusEval.status === 'caution'
          ? { status: 'caution', label: 'Near daily cap' }
          : { status: 'safe', label: 'Balanced pace' };

    const insights: WeeklyInsightItem[] = [
      {
        id: 'insight-trends',
        domain: 'Weight & Blood Pressure (7-Day Trend)',
        status: weightBpStatus.status,
        statusLabel: weightBpStatus.label,
        summaryText: hasTrends
          ? `Weight ranged from ${minWeight.toFixed(1)} to ${maxWeight.toFixed(1)} kg (peak ${maxGain >= 0 ? '+' : ''}${maxGain.toFixed(1)} kg vs. ${dryWeight.toFixed(1)} kg dry target). Average blood pressure was ${avgSys}/${avgDia} mmHg with ${elevatedBpDays} of ${trendData.length} days above 135/85 mmHg.`
          : 'Weekly weight and blood pressure trend data is not yet available.',
        guidanceText:
          profile.modality === 'HD' && maxGain > 1.5
            ? 'Interdialytic weight rose above 1.5 kg before sessions; keeping evening sodium and hidden fluids modest can smooth pre-dialysis blood pressure.'
            : avgSys >= 130
              ? 'Share this 7-day BP average at your next visit and continue tracking morning readings alongside sodium intake.'
              : 'Weight and blood pressure fluctuations stayed steady across the week.',
      },
      {
        id: 'insight-nutrition',
        domain: 'Protein, Potassium & Phosphorus Balance',
        status: nutritionStatus.status,
        statusLabel: nutritionStatus.label,
        summaryText: `Logged intake currently provides ${proteinSum} of ${targets.protein.dailyLimit} ${targets.protein.unit} protein (${proteinPct}%), ${potassiumSum.toLocaleString()} of ${targets.potassium.dailyLimit.toLocaleString()} ${targets.potassium.unit} potassium, and ${phosphorusSum.toLocaleString()} of ${targets.phosphorus.dailyLimit.toLocaleString()} ${targets.phosphorus.unit} phosphorus.`,
        guidanceText:
          phosphorusEval.status !== 'safe'
            ? 'Phosphorus is running close to your daily cap—double-check labels for "PHOS" additives and take prescribed binders with meals.'
            : targets.protein.mode === 'target' && proteinPct < 75
              ? `You still have ${Math.max(0, targets.protein.dailyLimit - proteinSum)} g of protein to reach your ${profile.modality} goal; lean poultry, egg whites, or poached fish add protein with manageable phosphorus.`
              : 'Mineral intake is pacing cleanly within your daily targets.',
      },
      {
        id: 'insight-fluid',
        domain: 'Daily Fluid Allowance & Sources',
        status: fluidEval.status,
        statusLabel: fluidEval.statusText,
        summaryText: `Total fluid logged today is ${totalFluidMl.toLocaleString()} of ${targets.fluid.dailyLimit.toLocaleString()} mL (${fluidPct}%), split between ${beverageMl.toLocaleString()} mL in beverages and ${foodLiquidMl.toLocaleString()} mL from foods, leaving ${fluidRemaining.toLocaleString()} mL remaining.`,
        guidanceText:
          fluidEval.status === 'alert'
            ? 'Fluid intake has exceeded today’s prescribed cap; choose dry snacks and chilled fruit pieces instead of drinks for the remainder of the day.'
            : fluidEval.status === 'caution'
              ? 'Fluid room is getting tighter—measuring sips with medications and opting for ice chips or chilled grapes can help curb thirst.'
              : 'Fluid pacing leaves comfortable room for evening medications and hydration.',
      },
    ];

    const overallStatus: { status: SemanticStatus; label: string } =
      insights.some((i) => i.status === 'alert')
        ? { status: 'alert', label: 'Attention recommended' }
        : insights.some((i) => i.status === 'caution')
          ? { status: 'caution', label: 'Monitor closely' }
          : { status: 'safe', label: 'On track this week' };

    const headlineNarrative = `${profile.displayName} (${profile.modalityLabel}) averaged ${avgSys}/${avgDia} mmHg over the past 7 days with a peak weight delta of ${maxGain >= 0 ? '+' : ''}${maxGain.toFixed(1)} kg, while today’s logged nutrition (${proteinSum} g protein, ${potassiumSum.toLocaleString()} mg potassium, ${phosphorusSum.toLocaleString()} mg phosphorus) and fluid (${totalFluidMl.toLocaleString()} / ${targets.fluid.dailyLimit.toLocaleString()} mL) are ${overallStatus.label.toLowerCase()}.`;

    return {
      overallStatus,
      headlineNarrative,
      insights,
      proteinEval,
      potassiumEval,
      phosphorusEval,
      fluidEval,
    };
  }, [profile, cadence, logs, latestWeight]);

  const handleCopyWeeklySummary = async () => {
    const text = [
      `RenalCare Weekly Progress Summary — ${profile.displayName} (${profile.modalityLabel})`,
      `Session Context: ${RENAL_COPY.dashboard.cadenceOptions[cadence]}`,
      '',
      aggregated.headlineNarrative,
      '',
      ...aggregated.insights.map(
        (item) =>
          `${item.domain} [${item.statusLabel}]:\n${item.summaryText}\nInsight: ${item.guidanceText}`,
      ),
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <section
      aria-label="Weekly progress summary and clinical insights"
      className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6"
    >
      <div className="flex flex-col justify-between gap-3 border-b border-[var(--rc-divider-soft)] pb-4 sm:flex-row sm:items-start">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[20px] font-semibold leading-[1.3] tracking-[-0.015em] text-[var(--rc-ink)]">
              Weekly Progress Summary &amp; Insights
            </h2>
            <StatusIndicator
              status={aggregated.overallStatus.status}
              label={aggregated.overallStatus.label}
            />
          </div>
          <p className="text-[14px] text-[var(--rc-body-muted)]">
            Synthesized from 7-day weight &amp; blood pressure trends, protein &amp; mineral targets, and daily fluid tracking.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyWeeklySummary}
          className="no-print inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)]"
        >
          {copied ? (
            <Check className="h-4 w-4 shrink-0 text-[var(--rc-status-safe)]" aria-hidden="true" />
          ) : (
            <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{copied ? 'Summary Copied' : 'Copy Weekly Insights'}</span>
        </button>
      </div>

      {/* Headline Plain-Language Narrative */}
      <div className="mt-4 rounded-[12px] bg-[var(--rc-status-info-bg)] p-4">
        <p className="tabular-nums-strict text-[16px] leading-[1.5] text-[var(--rc-ink)]">
          {aggregated.headlineNarrative}
        </p>
      </div>

      {/* Detailed Aggregated Domain Insights */}
      <div className="mt-5 divide-y divide-[var(--rc-divider-soft)]">
        {aggregated.insights.map((insight) => (
          <article
            key={insight.id}
            className="space-y-2 py-4 first:pt-2 last:pb-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[17px] font-semibold text-[var(--rc-ink)]">
                {insight.domain}
              </h3>
              <StatusIndicator
                status={insight.status}
                label={insight.statusLabel}
              />
            </div>

            <p className="tabular-nums-strict text-[15px] leading-[1.5] text-[var(--rc-body)]">
              {insight.summaryText}
            </p>
            <p className="text-[14px] leading-[1.45] text-[var(--rc-body-muted)]">
              <strong className="font-semibold text-[var(--rc-ink)]">
                Clinical takeaway:
              </strong>{' '}
              {insight.guidanceText}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
};
