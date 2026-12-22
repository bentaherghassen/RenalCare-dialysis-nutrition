import React, { useMemo, useState } from 'react';
import { Droplets, Plus, Trash2 } from 'lucide-react';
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

interface FluidTrackerProps {
  profile?: PatientProfile;
  cadence?: DayCadence;
  logs?: DailyLogEntry[];
  onAddFluid?: (entry: Omit<DailyLogEntry, 'id' | 'patientId'>) => void;
  onRemoveLog?: (entryId: string) => void;
}

const QUICK_LIQUID_PRESETS = [
  { label: 'Ice / Med Sip', ml: 100 },
  { label: 'Small Cup', ml: 150 },
  { label: 'Water Glass', ml: 250 },
];

const GAUGE_STROKE_COLORS: Record<SemanticStatus, string> = {
  safe: '#1b6b43',
  caution: '#8a5300',
  alert: '#a62626',
  info: '#005eb8',
};

export const FluidTracker: React.FC<FluidTrackerProps> = ({
  profile: profileProp,
  cadence: cadenceProp,
  logs: logsProp,
  onAddFluid: onAddFluidProp,
  onRemoveLog: onRemoveLogProp,
}) => {
  const {
    activeProfile,
    activeCadence,
    activeProfileLogs,
    addLogEntry,
    removeLogEntry,
  } = useRenalBudget();

  const profile = profileProp ?? activeProfile;
  const cadence = cadenceProp ?? activeCadence;
  const logs = logsProp ?? activeProfileLogs;
  const handleAddFluid = onAddFluidProp ?? addLogEntry;
  const handleRemoveLog = onRemoveLogProp ?? removeLogEntry;

  const [customTitle, setCustomTitle] = useState('');
  const [customMl, setCustomMl] = useState('200');
  const [feedback, setFeedback] = useState<string | null>(null);

  const fluidTarget = useMemo(() => {
    const targets =
      profile.targetsByCadence[cadence] ??
      Object.values(profile.targetsByCadence)[0]!;
    return targets.fluid;
  }, [profile, cadence]);

  const fluidMetrics = useMemo(() => {
    const fluidEntries = logs.filter((entry) => entry.fluidMl > 0);
    let beverageMl = 0;
    let foodLiquidMl = 0;

    for (const entry of fluidEntries) {
      if (entry.type === 'fluid') {
        beverageMl += entry.fluidMl;
      } else {
        foodLiquidMl += entry.fluidMl;
      }
    }

    const totalConsumed = beverageMl + foodLiquidMl;
    const limit = fluidTarget.dailyLimit;
    const remaining = Math.max(0, limit - totalConsumed);
    const overBy = Math.max(0, totalConsumed - limit);
    const percentUsed = limit > 0 ? Math.round((totalConsumed / limit) * 100) : 0;
    const remainingRatio = limit > 0 ? Math.max(0, Math.min(1, remaining / limit)) : 0;
    const evaluated = evaluateNutrientStatus(fluidTarget, totalConsumed);

    return {
      fluidEntries,
      beverageMl,
      foodLiquidMl,
      totalConsumed,
      limit,
      remaining,
      overBy,
      percentUsed,
      remainingRatio,
      status: evaluated.status,
      statusText: evaluated.statusText,
    };
  }, [logs, fluidTarget]);

  const logLiquid = (title: string, ml: number) => {
    const safeMl = Math.max(10, Math.round(ml));
    const timeLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    handleAddFluid({
      type: 'fluid',
      title,
      portionOrAmount: `${safeMl} mL`,
      timestampLabel: timeLabel,
      potassiumMg: 0,
      phosphorusMg: 0,
      sodiumMg: 0,
      proteinG: 0,
      fluidMl: safeMl,
    });

    setFeedback(`Logged ${safeMl} mL (${title}).`);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedMl = Number(customMl);
    if (!Number.isFinite(parsedMl) || parsedMl <= 0) return;

    logLiquid(customTitle.trim() || 'Water / Beverage', parsedMl);
    setCustomTitle('');
  };

  // Semi-circular SVG gauge math (180-degree arc from left to right)
  const radius = 84;
  const strokeWidth = 14;
  const arcLength = Math.PI * radius;
  const filledArc = arcLength * fluidMetrics.remainingRatio;

  return (
    <section
      aria-label="Daily fluid allowance tracker and gauge"
      className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--rc-divider-soft)] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Droplets
              className="h-5 w-5 shrink-0 text-[var(--rc-primary)]"
              aria-hidden="true"
            />
            <h2 className="text-[20px] font-semibold leading-[1.3] tracking-[-0.015em] text-[var(--rc-ink)]">
              Daily Fluid Allowance Tracker
            </h2>
          </div>
          <p className="text-[14px] text-[var(--rc-body-muted)]">
            Physician-prescribed limit for {profile.displayName} ({profile.modality}):{' '}
            <strong className="tabular-nums-strict font-semibold text-[var(--rc-ink)]">
              {fluidMetrics.limit.toLocaleString()} mL / day
            </strong>
          </p>
        </div>

        <StatusIndicator
          status={fluidMetrics.status}
          label={fluidMetrics.statusText}
        />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Visual Remaining Allowance Gauge */}
        <div className="flex flex-col items-center justify-center rounded-[12px] bg-[var(--rc-surface-subtle)] p-5 lg:col-span-5">
          <div className="relative w-full max-w-[230px]">
            <svg
              viewBox="0 0 210 122"
              className="w-full overflow-visible"
              role="img"
              aria-label={`Fluid allowance gauge: ${fluidMetrics.remaining} mL remaining out of ${fluidMetrics.limit} mL daily limit`}
            >
              {/* Background Track Arc */}
              <path
                d="M 21 104 A 84 84 0 0 1 189 104"
                fill="none"
                stroke="#d8dee6"
                strokeWidth={strokeWidth}
                strokeLinecap="round"
              />
              {/* Remaining Allowance Arc */}
              <path
                d="M 21 104 A 84 84 0 0 1 189 104"
                fill="none"
                stroke={GAUGE_STROKE_COLORS[fluidMetrics.status]}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={`${filledArc} ${arcLength}`}
                className="transition-all duration-200"
              />
            </svg>

            {/* Center Readout */}
            <div className="mt-[-46px] text-center">
              <p className="tabular-nums-strict text-[30px] font-semibold leading-[1.1] tracking-[-0.02em] text-[var(--rc-ink)]">
                {fluidMetrics.overBy > 0
                  ? `+${fluidMetrics.overBy.toLocaleString()} mL`
                  : `${fluidMetrics.remaining.toLocaleString()} mL`}
              </p>
              <p className="mt-1 text-[13px] font-semibold text-[var(--rc-body-muted)]">
                {fluidMetrics.overBy > 0
                  ? 'Over prescribed daily limit'
                  : 'Remaining allowance today'}
              </p>
            </div>
          </div>

          <dl className="mt-5 grid w-full grid-cols-3 gap-2 border-t border-[var(--rc-hairline)] pt-4 text-center">
            <div>
              <dt className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                Drinks
              </dt>
              <dd className="tabular-nums-strict mt-0.5 text-[15px] font-semibold text-[var(--rc-ink)]">
                {fluidMetrics.beverageMl.toLocaleString()} mL
              </dd>
            </div>
            <div>
              <dt className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                In Meals
              </dt>
              <dd className="tabular-nums-strict mt-0.5 text-[15px] font-semibold text-[var(--rc-ink)]">
                {fluidMetrics.foodLiquidMl.toLocaleString()} mL
              </dd>
            </div>
            <div>
              <dt className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                Total Used
              </dt>
              <dd className="tabular-nums-strict mt-0.5 text-[15px] font-semibold text-[var(--rc-ink)]">
                {fluidMetrics.percentUsed}%
              </dd>
            </div>
          </dl>

          <p className="mt-3 text-center text-[13px] leading-[1.4] text-[var(--rc-body-muted)]">
            {fluidTarget.guidanceNote}
          </p>
        </div>

        {/* Right: Quick Liquid Logging & Today's Fluid Log */}
        <div className="flex flex-col justify-between gap-5 lg:col-span-7">
          <div className="space-y-4">
            <div>
              <h3 className="text-[16px] font-semibold text-[var(--rc-ink)]">
                Quick Log Liquid Intake
              </h3>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {QUICK_LIQUID_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => logLiquid(preset.label, preset.ml)}
                    className="tabular-nums-strict inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2 text-[14px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-primary-tint)] hover:text-[var(--rc-primary)]"
                  >
                    <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {preset.ml} mL · {preset.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleCustomSubmit}
              className="flex flex-col gap-2.5 sm:flex-row sm:items-end"
            >
              <div className="flex-1">
                <label
                  htmlFor="fluid-custom-title"
                  className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                >
                  Beverage or liquid item
                </label>
                <input
                  id="fluid-custom-title"
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g., Broth, tea, iced water"
                  className="mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2 text-[15px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)]"
                />
              </div>

              <div className="w-full sm:w-32">
                <label
                  htmlFor="fluid-custom-ml"
                  className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                >
                  Volume (mL)
                </label>
                <input
                  id="fluid-custom-ml"
                  type="number"
                  min={10}
                  step={10}
                  value={customMl}
                  onChange={(e) => setCustomMl(e.target.value)}
                  className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2 text-[15px] text-[var(--rc-ink)]"
                />
              </div>

              <button
                type="submit"
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-4 py-2 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)]"
              >
                Add Fluid
              </button>
            </form>

            {feedback && (
              <p
                role="status"
                className="text-[14px] font-semibold text-[var(--rc-status-safe)]"
              >
                {feedback}
              </p>
            )}
          </div>

          {/* Fluid-contributing entries */}
          <div className="border-t border-[var(--rc-divider-soft)] pt-4">
            <h3 className="text-[15px] font-semibold text-[var(--rc-ink)]">
              Today’s Liquid Contributions ({fluidMetrics.fluidEntries.length})
            </h3>
            {fluidMetrics.fluidEntries.length === 0 ? (
              <p className="mt-2 text-[15px] text-[var(--rc-body-muted)]">
                No fluids logged today. Full {fluidMetrics.limit.toLocaleString()} mL allowance available.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-[var(--rc-divider-soft)]">
                {fluidMetrics.fluidEntries.slice(0, 5).map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-semibold text-[var(--rc-ink)]">
                        {entry.title}
                      </p>
                      <p className="text-[13px] text-[var(--rc-text-subtle)]">
                        <span className="tabular-nums-strict">
                          {entry.timestampLabel}
                        </span>
                        {' · '}
                        <span>
                          {entry.type === 'fluid' ? 'Beverage' : 'Food fluid'}
                        </span>
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="tabular-nums-strict text-[15px] font-semibold text-[var(--rc-ink)]">
                        {entry.fluidMl} mL
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveLog(entry.id)}
                        aria-label={`Remove ${entry.title}`}
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[8px] text-[var(--rc-body-muted)] transition-colors hover:bg-[var(--rc-status-alert-bg)] hover:text-[var(--rc-status-alert)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
