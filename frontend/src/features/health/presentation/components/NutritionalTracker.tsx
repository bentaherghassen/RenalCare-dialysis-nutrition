import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';
import {
  DailyLogEntry,
  DayCadence,
  NutrientKey,
  NutrientTarget,
  PatientProfile,
  SemanticStatus,
} from '../../../auth/domain/types';
import {
  evaluateNutrientStatus,
  useRenalBudget,
} from '../hooks/useRenalBudget';

interface NutritionalTrackerProps {
  profile?: PatientProfile;
  cadence?: DayCadence;
  logs?: DailyLogEntry[];
  onCheckMeal?: () => void;
}

interface TrackedNutrientRow {
  key: 'protein' | 'potassium' | 'phosphorus';
  target: NutrientTarget;
  consumed: number;
  remaining: number;
  overBy: number;
  percent: number;
  status: SemanticStatus;
  statusText: string;
}

const TRACKED_KEYS: ('protein' | 'potassium' | 'phosphorus')[] = [
  'protein',
  'potassium',
  'phosphorus',
];

const BAR_COLOR: Record<SemanticStatus, string> = {
  safe: 'bg-[var(--rc-status-safe)]',
  caution: 'bg-[var(--rc-status-caution)]',
  alert: 'bg-[var(--rc-status-alert)]',
  info: 'bg-[var(--rc-status-info)]',
};

export const NutritionalTracker: React.FC<NutritionalTrackerProps> = ({
  profile: profileProp,
  cadence: cadenceProp,
  logs: logsProp,
  onCheckMeal,
}) => {
  const { navigateTo } = useCareContext();
  const {
    activeProfile,
    activeCadence,
    activeProfileLogs,
  } = useRenalBudget();

  const [showBreakdown, setShowBreakdown] = useState(false);

  const profile = profileProp ?? activeProfile;
  const cadence = cadenceProp ?? activeCadence;
  const logs = logsProp ?? activeProfileLogs;

  const targetsMap = useMemo(() => {
    return (
      profile.targetsByCadence[cadence] ??
      Object.values(profile.targetsByCadence)[0]!
    );
  }, [profile, cadence]);

  const intakeLogs = useMemo(
    () =>
      logs.filter(
        (entry) =>
          entry.proteinG > 0 || entry.potassiumMg > 0 || entry.phosphorusMg > 0,
      ),
    [logs],
  );

  const trackedRows: TrackedNutrientRow[] = useMemo(() => {
    const sums: Record<'protein' | 'potassium' | 'phosphorus', number> = {
      protein: 0,
      potassium: 0,
      phosphorus: 0,
    };

    for (const entry of logs) {
      sums.protein += entry.proteinG;
      sums.potassium += entry.potassiumMg;
      sums.phosphorus += entry.phosphorusMg;
    }

    return TRACKED_KEYS.map((key: NutrientKey) => {
      const typedKey = key as 'protein' | 'potassium' | 'phosphorus';
      const target = targetsMap[typedKey];
      const consumed = sums[typedKey];
      const remaining = Math.max(0, target.dailyLimit - consumed);
      const overBy = Math.max(0, consumed - target.dailyLimit);
      const percent =
        target.dailyLimit > 0
          ? Math.round((consumed / target.dailyLimit) * 100)
          : 0;
      const evaluation = evaluateNutrientStatus(target, consumed);

      return {
        key: typedKey,
        target,
        consumed,
        remaining,
        overBy,
        percent,
        status: evaluation.status,
        statusText: evaluation.statusText,
      };
    });
  }, [logs, targetsMap]);

  const handleCheckMeal = onCheckMeal ?? (() => navigateTo('meal-check'));

  return (
    <section
      aria-label="Daily protein, potassium, and phosphorus tracker"
      className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-[20px] font-semibold leading-[1.3] tracking-[-0.015em] text-[var(--rc-ink)]">
            Protein, Potassium &amp; Phosphorus Tracker
          </h2>
          <p className="mt-1 text-[14px] text-[var(--rc-body-muted)]">
            Calculated from {intakeLogs.length}{' '}
            {intakeLogs.length === 1 ? 'logged item' : 'logged items'} against{' '}
            {profile.displayName}’s active {profile.modality} targets.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCheckMeal}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-4 py-2 text-[15px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)]"
        >
          Evaluate Next Meal
        </button>
      </div>

      {/* 3-Nutrient Calculation Grid */}
      <div className="mt-5 grid grid-cols-1 gap-6 border-t border-[var(--rc-divider-soft)] pt-5 md:grid-cols-3">
        {trackedRows.map((row) => {
          const barWidth = Math.min(100, Math.max(4, row.percent));
          const isTargetMode = row.target.mode === 'target';

          return (
            <div key={row.key} className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[17px] font-semibold text-[var(--rc-ink)]">
                  {row.target.label}
                </h3>
                <StatusIndicator status={row.status} label={row.statusText} />
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <p className="tabular-nums-strict text-[24px] font-semibold leading-[1.2] text-[var(--rc-ink)]">
                  {row.consumed.toLocaleString()}{' '}
                  <span className="text-[15px] font-normal text-[var(--rc-body-muted)]">
                    / {row.target.dailyLimit.toLocaleString()} {row.target.unit}
                  </span>
                </p>
                <span className="tabular-nums-strict text-[14px] font-semibold text-[var(--rc-body-muted)]">
                  {row.percent}%
                </span>
              </div>

              <div
                className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--rc-surface-subtle)]"
                role="progressbar"
                aria-valuenow={row.consumed}
                aria-valuemin={0}
                aria-valuemax={row.target.dailyLimit}
                aria-label={`${row.target.label} intake ${row.consumed} of ${row.target.dailyLimit} ${row.target.unit}`}
              >
                <div
                  className={`h-full rounded-full transition-all duration-150 ${BAR_COLOR[row.status]}`}
                  style={{ width: `${barWidth}%` }}
                />
              </div>

              <p className="tabular-nums-strict text-[14px] text-[var(--rc-body-muted)]">
                {row.overBy > 0
                  ? `${row.overBy.toLocaleString()} ${row.target.unit} above ${isTargetMode ? 'goal' : 'daily limit'}`
                  : isTargetMode
                    ? `${row.remaining.toLocaleString()} ${row.target.unit} left to reach daily goal`
                    : `${row.remaining.toLocaleString()} ${row.target.unit} remaining today`}
              </p>
            </div>
          );
        })}
      </div>

      {/* Expandable per-entry breakdown */}
      <div className="mt-5 border-t border-[var(--rc-divider-soft)] pt-4">
        <button
          type="button"
          onClick={() => setShowBreakdown((prev) => !prev)}
          aria-expanded={showBreakdown}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-[8px] px-1 text-[14px] font-semibold text-[var(--rc-primary)] transition-colors hover:bg-[var(--rc-primary-tint)]"
        >
          <span>
            {showBreakdown
              ? 'Hide meal-by-meal breakdown'
              : 'Show meal-by-meal breakdown'}
          </span>
          {showBreakdown ? (
            <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
        </button>

        {showBreakdown && (
          <div className="mt-3 overflow-x-auto">
            {intakeLogs.length === 0 ? (
              <p className="text-[15px] text-[var(--rc-body-muted)]">
                No meals or nutrient-containing drinks logged yet for this profile.
              </p>
            ) : (
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--rc-hairline)] text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
                    <th className="py-2 pr-3">Logged Item</th>
                    <th className="py-2 px-3 text-right">Protein</th>
                    <th className="py-2 px-3 text-right">Potassium</th>
                    <th className="py-2 pl-3 text-right">Phosphorus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--rc-divider-soft)] text-[15px]">
                  {intakeLogs.map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-[var(--rc-ink)]">
                          {entry.title}
                        </p>
                        <p className="tabular-nums-strict text-[13px] text-[var(--rc-text-subtle)]">
                          {entry.timestampLabel} · {entry.portionOrAmount}
                        </p>
                      </td>
                      <td className="tabular-nums-strict py-2.5 px-3 text-right text-[var(--rc-body)]">
                        {entry.proteinG} g
                      </td>
                      <td className="tabular-nums-strict py-2.5 px-3 text-right text-[var(--rc-body)]">
                        {entry.potassiumMg} mg
                      </td>
                      <td className="tabular-nums-strict py-2.5 pl-3 text-right text-[var(--rc-body)]">
                        {entry.phosphorusMg} mg
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
