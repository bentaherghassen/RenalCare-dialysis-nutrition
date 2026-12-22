import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, CalendarClock } from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { renalDataService } from '../../../../core/network/renalDataService';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';
import {
  MedicationAdherenceDayPoint,
  MedicationItem,
  PatientProfile,
  SemanticStatus,
} from '../../../auth/domain/types';

interface MedicationAdherenceReportProps {
  profile?: PatientProfile;
  medications?: MedicationItem[];
}

type AdherenceChartMode = 'doses' | 'rate';
type AdherenceWindowDays = 30 | 14;

interface TooltipPayloadItem {
  payload: MedicationAdherenceDayPoint;
}

const AdherenceTooltip: React.FC<{
  active?: boolean;
  payload?: TooltipPayloadItem[];
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;

  return (
    <div className="max-w-[260px] rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] p-3 shadow-[var(--rc-shadow-card)]">
      <p className="text-[13px] font-semibold text-[var(--rc-ink)]">
        {point.dateLabel}
      </p>
      <div className="tabular-nums-strict mt-1.5 space-y-0.5 text-[13px]">
        <p className="text-[var(--rc-secondary-teal)]">
          Taken:{' '}
          <strong className="font-semibold">
            {point.takenDoses} / {point.scheduledDoses} doses
          </strong>
        </p>
        <p
          className={
            point.missedDoses > 0
              ? 'font-semibold text-[var(--rc-status-alert)]'
              : 'text-[var(--rc-body-muted)]'
          }
        >
          Missed: {point.missedDoses} {point.missedDoses === 1 ? 'dose' : 'doses'} (
          {point.adherencePct}% adherence)
        </p>
      </div>
      {point.missedContext && (
        <p className="mt-1.5 border-t border-[var(--rc-divider-soft)] pt-1.5 text-[12px] leading-[1.35] text-[var(--rc-body)]">
          {point.missedContext}
        </p>
      )}
    </div>
  );
};

export const MedicationAdherenceReport: React.FC<
  MedicationAdherenceReportProps
> = ({ profile: profileProp, medications: medsProp }) => {
  const { activeProfile, activeProfileMedications } = useCareContext();

  const [chartMode, setChartMode] = useState<AdherenceChartMode>('doses');
  const [windowDays, setWindowDays] = useState<AdherenceWindowDays>(30);

  const profile = profileProp ?? activeProfile;
  const medications = medsProp ?? activeProfileMedications;

  const fullHistory = useMemo(() => {
    const base = renalDataService.getMedicationAdherenceHistory(profile.id);
    if (base.length === 0) return [];

    const todayScheduled = medications.reduce(
      (sum, m) => sum + m.scheduledTimes.length,
      0,
    );
    const todayTaken = medications.reduce(
      (sum, m) => sum + m.takenTimesToday.length,
      0,
    );

    if (todayScheduled === 0) return base;

    const todayMissed = Math.max(0, todayScheduled - todayTaken);
    const pendingNames = medications
      .filter((m) => m.takenTimesToday.length < m.scheduledTimes.length)
      .map((m) => m.name.split(' (')[0]);

    return base.map((point, idx) => {
      if (idx !== base.length - 1) return point;
      const adherencePct = Math.round((todayTaken / todayScheduled) * 100);
      return {
        ...point,
        scheduledDoses: todayScheduled,
        takenDoses: todayTaken,
        missedDoses: todayMissed,
        adherencePct,
        missedContext:
          todayMissed > 0
            ? `Remaining / unlogged today: ${pendingNames.slice(0, 2).join(', ')}`
            : 'All scheduled doses logged today',
      };
    });
  }, [profile.id, medications]);

  const visibleData = useMemo(() => {
    if (windowDays === 14) {
      return fullHistory.slice(-14);
    }
    return fullHistory;
  }, [fullHistory, windowDays]);

  const analytics = useMemo(() => {
    if (visibleData.length === 0) {
      return null;
    }

    const totalScheduled = visibleData.reduce(
      (sum, d) => sum + d.scheduledDoses,
      0,
    );
    const totalTaken = visibleData.reduce((sum, d) => sum + d.takenDoses, 0);
    const totalMissed = visibleData.reduce((sum, d) => sum + d.missedDoses, 0);
    const overallPct =
      totalScheduled > 0 ? Math.round((totalTaken / totalScheduled) * 100) : 100;
    const perfectDays = visibleData.filter((d) => d.missedDoses === 0).length;
    const daysWithLapses = visibleData.filter((d) => d.missedDoses > 0).length;

    // Aggregate missed doses by weekday (excluding today's in-progress pending doses from historical weekday ranking unless already missed)
    const historicalData = visibleData.filter((d) => d.dayIndex < 30);
    const weekdayOrder: MedicationAdherenceDayPoint['dayOfWeek'][] = [
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
      'Sun',
    ];

    const byWeekday = weekdayOrder.map((day) => {
      const matching = historicalData.filter((p) => p.dayOfWeek === day);
      const missed = matching.reduce((sum, p) => sum + p.missedDoses, 0);
      const scheduled = matching.reduce((sum, p) => sum + p.scheduledDoses, 0);
      const ratePct =
        scheduled > 0
          ? Math.round(((scheduled - missed) / scheduled) * 100)
          : 100;
      return { day, missed, scheduled, ratePct };
    });

    const maxWeekdayMissed = Math.max(...byWeekday.map((w) => w.missed), 0);
    const peakLapseDays = byWeekday
      .filter((w) => w.missed > 0 && w.missed >= Math.max(2, maxWeekdayMissed - 1))
      .sort((a, b) => b.missed - a.missed);

    // Detect recurring time/context phrases from missedContext
    const lapseNotes = historicalData
      .filter((d) => d.missedDoses > 0 && d.missedContext)
      .map((d) => d.missedContext as string);

    const eveningCount = lapseNotes.filter((n) =>
      /06:30 PM|08:00 PM|09:00 PM|09:30 PM|evening|dinner/i.test(n),
    ).length;
    const postHdCount = lapseNotes.filter((n) =>
      /post-HD|Nephro-Vite/i.test(n),
    ).length;
    const middayBinderCount = lapseNotes.filter((n) =>
      /12:30 PM|lunch/i.test(n),
    ).length;

    let recurringTheme = 'No concentrated recurring lapse window detected.';
    if (eveningCount >= 3 && postHdCount >= 2) {
      recurringTheme =
        'Lapses cluster on post-HD afternoons (Nephro-Vite) and evening doses (Sevelamer / Calcitriol).';
    } else if (eveningCount >= 3) {
      recurringTheme =
        'Most missed doses occur in the evening window (6:30 PM – 9:30 PM), especially on weekends.';
    } else if (middayBinderCount >= 3) {
      recurringTheme =
        'Recurring midday phosphate binder lapses appear around lunch and late evening statin slots.';
    } else if (peakLapseDays.length > 0) {
      recurringTheme = `Highest lapse concentration appears on ${peakLapseDays
        .map((d) => d.day)
        .join(' & ')}.`;
    }

    const statusInfo: { status: SemanticStatus; label: string } =
      overallPct >= 90
        ? { status: 'safe', label: `${overallPct}% adherence · On target` }
        : overallPct >= 80
          ? { status: 'caution', label: `${overallPct}% adherence · Recurring lapses` }
          : { status: 'alert', label: `${overallPct}% adherence · Review needed` };

    return {
      totalScheduled,
      totalTaken,
      totalMissed,
      overallPct,
      perfectDays,
      daysWithLapses,
      byWeekday,
      maxWeekdayMissed,
      peakLapseDays,
      recurringTheme,
      statusInfo,
    };
  }, [visibleData]);

  if (!analytics || visibleData.length === 0) {
    return (
      <section className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-6 shadow-[var(--rc-shadow-card)]">
        <h2 className="text-[20px] font-semibold text-[var(--rc-ink)]">
          30-Day Medication Adherence Report
        </h2>
        <p className="mt-2 text-[16px] text-[var(--rc-body-muted)]">
          No historical medication adherence logs are available for this profile yet.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="30-day medication adherence report"
      className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6"
    >
      {/* Header & Controls */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--rc-divider-soft)] pb-4 lg:flex-row lg:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[20px] font-semibold leading-[1.3] tracking-[-0.015em] text-[var(--rc-ink)]">
              30-Day Medication Adherence Report
            </h2>
            <StatusIndicator
              status={analytics.statusInfo.status}
              label={analytics.statusInfo.label}
            />
          </div>
          <p className="text-[14px] text-[var(--rc-body-muted)]">
            Daily taken versus missed dosages for {profile.displayName} ({profile.modality}) to spot recurring treatment lapses.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {/* Range Switch */}
          <div
            role="group"
            aria-label="Select adherence date window"
            className="inline-flex rounded-[12px] bg-[var(--rc-surface-subtle)] p-1"
          >
            {([30, 14] as AdherenceWindowDays[]).map((days) => {
              const active = windowDays === days;
              return (
                <button
                  key={days}
                  type="button"
                  onClick={() => setWindowDays(days)}
                  aria-pressed={active}
                  className={`tabular-nums-strict min-h-[40px] whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                      : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
                  }`}
                >
                  {days} Days
                </button>
              );
            })}
          </div>

          {/* Chart Mode Switch */}
          <div
            role="group"
            aria-label="Select adherence chart mode"
            className="inline-flex rounded-[12px] bg-[var(--rc-surface-subtle)] p-1"
          >
            {(
              [
                { id: 'doses', label: 'Taken vs. Missed' },
                { id: 'rate', label: 'Adherence %' },
              ] as { id: AdherenceChartMode; label: string }[]
            ).map((mode) => {
              const active = chartMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setChartMode(mode.id)}
                  aria-pressed={active}
                  className={`min-h-[40px] whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                      : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* KPI Metrics Strip */}
      <dl className="mt-4 grid grid-cols-2 divide-y divide-[var(--rc-divider-soft)] border-b border-[var(--rc-divider-soft)] pb-4 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="py-2 sm:py-0 sm:pr-4">
          <dt className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
            {windowDays}-DAY ADHERENCE
          </dt>
          <dd className="tabular-nums-strict mt-1 text-[24px] font-semibold leading-none text-[var(--rc-ink)]">
            {analytics.overallPct}%
          </dd>
          <dd className="tabular-nums-strict mt-1 text-[13px] text-[var(--rc-body-muted)]">
            {analytics.perfectDays} of {visibleData.length} full-dose days
          </dd>
        </div>

        <div className="py-2 sm:px-4 sm:py-0">
          <dt className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
            DOSES TAKEN
          </dt>
          <dd className="tabular-nums-strict mt-1 text-[24px] font-semibold leading-none text-[var(--rc-secondary-teal)]">
            {analytics.totalTaken}
          </dd>
          <dd className="tabular-nums-strict mt-1 text-[13px] text-[var(--rc-body-muted)]">
            out of {analytics.totalScheduled} scheduled
          </dd>
        </div>

        <div className="py-2 sm:px-4 sm:py-0">
          <dt className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
            MISSED / UNLOGGED
          </dt>
          <dd
            className={`tabular-nums-strict mt-1 text-[24px] font-semibold leading-none ${
              analytics.totalMissed > 0
                ? 'text-[var(--rc-status-alert)]'
                : 'text-[var(--rc-status-safe)]'
            }`}
          >
            {analytics.totalMissed}
          </dd>
          <dd className="tabular-nums-strict mt-1 text-[13px] text-[var(--rc-body-muted)]">
            across {analytics.daysWithLapses}{' '}
            {analytics.daysWithLapses === 1 ? 'day' : 'days'}
          </dd>
        </div>

        <div className="py-2 sm:pl-4 sm:py-0">
          <dt className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
            PEAK LAPSE DAYS
          </dt>
          <dd className="mt-1 text-[20px] font-semibold leading-[1.2] text-[var(--rc-ink)]">
            {analytics.peakLapseDays.length > 0
              ? analytics.peakLapseDays.map((d) => d.day).join(' · ')
              : 'None'}
          </dd>
          <dd className="tabular-nums-strict mt-1 text-[13px] text-[var(--rc-body-muted)]">
            {analytics.peakLapseDays.length > 0
              ? `${analytics.peakLapseDays[0].missed} missed on ${analytics.peakLapseDays[0].day}s`
              : 'Consistent all week'}
          </dd>
        </div>
      </dl>

      {/* Main Recharts Visualization */}
      <div className="mt-5">
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'doses' ? (
              <BarChart
                data={visibleData}
                margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                barCategoryGap={windowDays === 30 ? '20%' : '26%'}
              >
                <CartesianGrid
                  stroke="var(--rc-divider-soft)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="shortDate"
                  interval={windowDays === 30 ? 4 : 1}
                  tick={{ fill: 'var(--rc-body-muted)', fontSize: 12 }}
                  axisLine={{ stroke: 'var(--rc-hairline)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--rc-body-muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={36}
                />
                <Tooltip
                  content={<AdherenceTooltip />}
                  cursor={{ fill: 'var(--rc-surface-subtle)' }}
                />
                <Bar
                  dataKey="takenDoses"
                  name="Taken doses"
                  stackId="doses"
                  fill="var(--rc-secondary-teal)"
                  radius={[0, 0, 2, 2]}
                />
                <Bar
                  dataKey="missedDoses"
                  name="Missed doses"
                  stackId="doses"
                  fill="var(--rc-status-alert)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            ) : (
              <AreaChart
                data={visibleData}
                margin={{ top: 12, right: 14, left: -6, bottom: 4 }}
              >
                <CartesianGrid
                  stroke="var(--rc-divider-soft)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="shortDate"
                  interval={windowDays === 30 ? 4 : 1}
                  tick={{ fill: 'var(--rc-body-muted)', fontSize: 12 }}
                  axisLine={{ stroke: 'var(--rc-hairline)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: 'var(--rc-body-muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                  tickFormatter={(val: number) => `${val}%`}
                />
                <Tooltip content={<AdherenceTooltip />} />
                <ReferenceLine
                  y={85}
                  stroke="var(--rc-status-safe)"
                  strokeDasharray="4 4"
                  label={{
                    value: '85% target',
                    position: 'insideBottomRight',
                    fill: 'var(--rc-status-safe)',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="adherencePct"
                  name="Daily adherence %"
                  stroke="var(--rc-primary)"
                  strokeWidth={2.5}
                  fill="var(--rc-primary-tint)"
                  fillOpacity={0.7}
                  dot={{ r: 3, fill: 'var(--rc-primary)', strokeWidth: 1.5, stroke: 'var(--rc-canvas)' }}
                  activeDot={{ r: 5.5, fill: 'var(--rc-primary-hover)' }}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Chart Legend */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[var(--rc-body-muted)]">
          {chartMode === 'doses' ? (
            <div className="flex flex-wrap items-center gap-5">
              <span className="inline-flex items-center gap-2">
                <span
                  className="h-3 w-3 rounded-[3px] bg-[var(--rc-secondary-teal)]"
                  aria-hidden="true"
                />
                <span>Taken doses</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span
                  className="h-3 w-3 rounded-[3px] bg-[var(--rc-status-alert)]"
                  aria-hidden="true"
                />
                <span>Missed / unlogged doses</span>
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-5">
              <span className="inline-flex items-center gap-2">
                <span className="h-0.5 w-4 bg-[var(--rc-primary)]" aria-hidden="true" />
                <span>Daily adherence rate (%)</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span
                  className="h-0.5 w-4 border-t-2 border-dashed border-[var(--rc-status-safe)]"
                  aria-hidden="true"
                />
                <span>85% clinical benchmark</span>
              </span>
            </div>
          )}

          <span className="text-[12px] text-[var(--rc-text-subtle)]">
            Hover or tap any day bar to inspect missed dose details
          </span>
        </div>
      </div>

      {/* Day-of-Week Recurring Lapse Pattern & Clinical Insight */}
      <div className="mt-6 grid grid-cols-1 gap-5 border-t border-[var(--rc-divider-soft)] pt-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <div className="flex items-center gap-2">
            <CalendarClock
              className="h-4 w-4 shrink-0 text-[var(--rc-primary)]"
              aria-hidden="true"
            />
            <h3 className="text-[16px] font-semibold text-[var(--rc-ink)]">
              Missed Doses by Day of Week (Completed Days)
            </h3>
          </div>

          <div className="grid grid-cols-7 gap-2">
            {analytics.byWeekday.map((item) => {
              const hasLapses = item.missed > 0;
              const isPeak =
                analytics.maxWeekdayMissed > 0 &&
                item.missed === analytics.maxWeekdayMissed;

              return (
                <div
                  key={item.day}
                  className={`rounded-[10px] border px-2 py-2.5 text-center ${
                    isPeak
                      ? 'border-[var(--rc-status-alert)] bg-[var(--rc-status-alert-bg)]'
                      : hasLapses
                        ? 'border-[var(--rc-hairline)] bg-[var(--rc-status-caution-bg)]'
                        : 'border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)]'
                  }`}
                >
                  <p className="text-[12px] font-semibold text-[var(--rc-ink)]">
                    {item.day}
                  </p>
                  <p
                    className={`tabular-nums-strict mt-1 text-[17px] font-semibold leading-none ${
                      isPeak
                        ? 'text-[var(--rc-status-alert)]'
                        : hasLapses
                          ? 'text-[var(--rc-status-caution)]'
                          : 'text-[var(--rc-status-safe)]'
                    }`}
                  >
                    {item.missed}
                  </p>
                  <p className="tabular-nums-strict mt-1 text-[11px] text-[var(--rc-body-muted)]">
                    {item.ratePct}%
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col justify-center rounded-[12px] bg-[var(--rc-status-info-bg)] p-4 lg:col-span-5">
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--rc-status-info)]"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="text-[14px] font-semibold text-[var(--rc-ink)]">
                Recurring Lapse Insight
              </p>
              <p className="text-[14px] leading-[1.45] text-[var(--rc-body)]">
                {analytics.recurringTheme}
              </p>
              <p className="text-[13px] leading-[1.4] text-[var(--rc-body-muted)]">
                Consider pairing evening binder or post-dialysis reminders in Medication Tracker to close recurring gaps.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
