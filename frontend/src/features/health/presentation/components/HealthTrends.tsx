import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';
import {
  DailyLogEntry,
  PatientProfile,
  SemanticStatus,
  WeeklyHealthTrendPoint,
} from '../../../auth/domain/types';
import { useRenalBudget } from '../hooks/useRenalBudget';

interface HealthTrendsProps {
  profile?: PatientProfile;
  latestWeightEntry?: DailyLogEntry;
}

type TrendViewMode = 'both' | 'weight' | 'bp';

interface CustomTooltipPayloadItem {
  name: string;
  value: number;
  color: string;
  payload: WeeklyHealthTrendPoint;
}

const WeightTooltip: React.FC<{
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  const delta = point.weightKg - point.dryWeightKg;

  return (
    <div className="rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] p-3 shadow-[var(--rc-shadow-card)]">
      <p className="text-[13px] font-semibold text-[var(--rc-ink)]">
        {point.dayLabel} · {point.sessionNote}
      </p>
      <p className="tabular-nums-strict mt-1 text-[14px] text-[var(--rc-body)]">
        Weight: <strong className="font-semibold">{point.weightKg.toFixed(1)} kg</strong>
      </p>
      <p className="tabular-nums-strict text-[13px] text-[var(--rc-body-muted)]">
        Dry Target: {point.dryWeightKg.toFixed(1)} kg ({delta >= 0 ? '+' : ''}
        {delta.toFixed(1)} kg)
      </p>
    </div>
  );
};

const BpTooltip: React.FC<{
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;

  return (
    <div className="rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] p-3 shadow-[var(--rc-shadow-card)]">
      <p className="text-[13px] font-semibold text-[var(--rc-ink)]">
        {point.dayLabel} · {point.sessionNote}
      </p>
      <p className="tabular-nums-strict mt-1 text-[14px] text-[var(--rc-body)]">
        BP:{' '}
        <strong className="font-semibold">
          {point.systolicBp}/{point.diastolicBp} mmHg
        </strong>
      </p>
      <p className="text-[12px] text-[var(--rc-text-subtle)]">
        Systolic / Diastolic reading
      </p>
    </div>
  );
};

export const HealthTrends: React.FC<HealthTrendsProps> = ({
  profile: profileProp,
  latestWeightEntry: weightProp,
}) => {
  const { activeProfile, latestWeightEntry: contextWeight } = useRenalBudget();
  const [viewMode, setViewMode] = useState<TrendViewMode>('both');

  const profile = profileProp ?? activeProfile;
  const latestWeight = weightProp ?? contextWeight;

  const trendData = useMemo(() => {
    const base = profile.weeklyTrends ?? [];
    if (base.length === 0) return [];
    if (latestWeight?.weightKg == null) return base;

    return base.map((point, idx) =>
      idx === base.length - 1
        ? {
            ...point,
            weightKg: latestWeight.weightKg!,
            sessionNote: 'Latest log',
          }
        : point,
    );
  }, [profile.weeklyTrends, latestWeight]);

  const metricsSummary = useMemo(() => {
    if (trendData.length === 0) {
      return null;
    }

    const weights = trendData.map((d) => d.weightKg);
    const minWeight = Math.min(...weights);
    const maxWeight = Math.max(...weights);
    const dryWeight = trendData[0].dryWeightKg;
    const maxGain = maxWeight - dryWeight;

    const avgSys = Math.round(
      trendData.reduce((sum, d) => sum + d.systolicBp, 0) / trendData.length,
    );
    const avgDia = Math.round(
      trendData.reduce((sum, d) => sum + d.diastolicBp, 0) / trendData.length,
    );

    const weightStatus: { status: SemanticStatus; label: string } =
      maxGain > 2.2
        ? { status: 'alert', label: 'Gain above 2.2 kg' }
        : maxGain > 1.5
          ? { status: 'caution', label: 'Monitor fluid gain' }
          : { status: 'safe', label: 'Within target' };

    const bpStatus: { status: SemanticStatus; label: string } =
      avgSys >= 140 || avgDia >= 90
        ? { status: 'alert', label: 'Elevated average' }
        : avgSys >= 130 || avgDia >= 80
          ? { status: 'caution', label: 'Slightly elevated' }
          : { status: 'safe', label: 'Within target' };

    return {
      minWeight,
      maxWeight,
      dryWeight,
      maxGain,
      avgSys,
      avgDia,
      weightStatus,
      bpStatus,
    };
  }, [trendData]);

  if (!metricsSummary || trendData.length === 0) {
    return (
      <section className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-6 shadow-[var(--rc-shadow-card)]">
        <h2 className="text-[20px] font-semibold text-[var(--rc-ink)]">
          Weekly Weight &amp; Blood Pressure Trends
        </h2>
        <p className="mt-2 text-[16px] text-[var(--rc-body-muted)]">
          No weekly trend readings available for this profile yet.
        </p>
      </section>
    );
  }

  const weightDomainMin = Math.floor(
    Math.min(metricsSummary.minWeight, metricsSummary.dryWeight) - 1,
  );
  const weightDomainMax = Math.ceil(
    Math.max(metricsSummary.maxWeight, metricsSummary.dryWeight) + 1,
  );

  return (
    <section
      aria-label="Weekly weight and blood pressure clinical trends"
      className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--rc-divider-soft)] pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-[20px] font-semibold leading-[1.3] tracking-[-0.015em] text-[var(--rc-ink)]">
            Weekly Weight &amp; Blood Pressure Trends
          </h2>
          <p className="mt-1 text-[14px] text-[var(--rc-body-muted)]">
            7-day sample fluctuation overview for {profile.displayName} ({profile.modality}) clinical review.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter clinical trend charts"
          className="inline-flex rounded-[12px] bg-[var(--rc-surface-subtle)] p-1"
        >
          {(
            [
              { id: 'both', label: 'Both Charts' },
              { id: 'weight', label: 'Weight' },
              { id: 'bp', label: 'Blood Pressure' },
            ] as { id: TrendViewMode; label: string }[]
          ).map((tab) => {
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                aria-pressed={active}
                className={`min-h-[40px] whitespace-nowrap rounded-[8px] px-3.5 py-1.5 text-[14px] font-semibold transition-colors ${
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

      <div
        className={`mt-5 grid grid-cols-1 gap-6 ${
          viewMode === 'both' ? 'lg:grid-cols-2' : ''
        }`}
      >
        {/* Weight Fluctuation Chart */}
        {(viewMode === 'both' || viewMode === 'weight') && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-[17px] font-semibold text-[var(--rc-ink)]">
                  Body Weight vs. Dry Weight Target (kg)
                </h3>
                <p className="tabular-nums-strict mt-0.5 text-[14px] text-[var(--rc-body-muted)]">
                  Range: {metricsSummary.minWeight.toFixed(1)} –{' '}
                  {metricsSummary.maxWeight.toFixed(1)} kg · Peak delta:{' '}
                  {metricsSummary.maxGain >= 0 ? '+' : ''}
                  {metricsSummary.maxGain.toFixed(1)} kg
                </p>
              </div>
              <StatusIndicator
                status={metricsSummary.weightStatus.status}
                label={metricsSummary.weightStatus.label}
              />
            </div>

            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={trendData}
                  margin={{ top: 12, right: 16, left: 0, bottom: 4 }}
                >
                  <CartesianGrid stroke="var(--rc-divider-soft)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="dayLabel"
                    tick={{ fill: 'var(--rc-body-muted)', fontSize: 13 }}
                    axisLine={{ stroke: 'var(--rc-hairline)' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[weightDomainMin, weightDomainMax]}
                    tick={{ fill: 'var(--rc-body-muted)', fontSize: 13 }}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                    tickFormatter={(val: number) => `${val.toFixed(0)} kg`}
                  />
                  <Tooltip content={<WeightTooltip />} />
                  <ReferenceLine
                    y={metricsSummary.dryWeight}
                    stroke="var(--rc-secondary-teal)"
                    strokeDasharray="4 4"
                    label={{
                      value: `Dry ${metricsSummary.dryWeight.toFixed(1)} kg`,
                      position: 'insideTopRight',
                      fill: 'var(--rc-secondary-teal)',
                      fontSize: 12,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="weightKg"
                    name="Weight"
                    stroke="var(--rc-primary)"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: 'var(--rc-primary)', strokeWidth: 2, stroke: 'var(--rc-canvas)' }}
                    activeDot={{ r: 6, fill: 'var(--rc-primary-hover)' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-[13px] text-[var(--rc-body-muted)]">
              <span className="inline-flex items-center gap-2">
                <span className="h-0.5 w-4 bg-[var(--rc-primary)]" aria-hidden="true" />
                <span>Measured weight (kg)</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span
                  className="h-0.5 w-4 border-t-2 border-dashed border-[var(--rc-secondary-teal)]"
                  aria-hidden="true"
                />
                <span>Dry weight target ({metricsSummary.dryWeight.toFixed(1)} kg)</span>
              </span>
            </div>
          </div>
        )}

        {/* Blood Pressure Fluctuation Chart */}
        {(viewMode === 'both' || viewMode === 'bp') && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-[17px] font-semibold text-[var(--rc-ink)]">
                  Blood Pressure Fluctuations (mmHg)
                </h3>
                <p className="tabular-nums-strict mt-0.5 text-[14px] text-[var(--rc-body-muted)]">
                  7-day average: {metricsSummary.avgSys}/{metricsSummary.avgDia} mmHg
                </p>
              </div>
              <StatusIndicator
                status={metricsSummary.bpStatus.status}
                label={metricsSummary.bpStatus.label}
              />
            </div>

            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={trendData}
                  margin={{ top: 12, right: 16, left: 0, bottom: 4 }}
                >
                  <CartesianGrid stroke="var(--rc-divider-soft)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="dayLabel"
                    tick={{ fill: 'var(--rc-body-muted)', fontSize: 13 }}
                    axisLine={{ stroke: 'var(--rc-hairline)' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[60, 160]}
                    tick={{ fill: 'var(--rc-body-muted)', fontSize: 13 }}
                    axisLine={false}
                    tickLine={false}
                    width={42}
                  />
                  <Tooltip content={<BpTooltip />} />
                  <ReferenceLine
                    y={130}
                    stroke="var(--rc-status-caution)"
                    strokeDasharray="4 4"
                    label={{
                      value: '130 mmHg ref',
                      position: 'insideTopRight',
                      fill: 'var(--rc-status-caution)',
                      fontSize: 12,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="systolicBp"
                    name="Systolic"
                    stroke="var(--rc-primary)"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: 'var(--rc-primary)', strokeWidth: 2, stroke: 'var(--rc-canvas)' }}
                    activeDot={{ r: 6, fill: 'var(--rc-primary-hover)' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="diastolicBp"
                    name="Diastolic"
                    stroke="var(--rc-secondary-teal)"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: 'var(--rc-secondary-teal)', strokeWidth: 2, stroke: 'var(--rc-canvas)' }}
                    activeDot={{ r: 6, fill: 'var(--rc-secondary-teal)' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-[13px] text-[var(--rc-body-muted)]">
              <span className="inline-flex items-center gap-2">
                <span className="h-0.5 w-4 bg-[var(--rc-primary)]" aria-hidden="true" />
                <span>Systolic (mmHg)</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-0.5 w-4 bg-[var(--rc-secondary-teal)]" aria-hidden="true" />
                <span>Diastolic (mmHg)</span>
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
