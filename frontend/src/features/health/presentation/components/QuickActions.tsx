import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Droplets,
  Minus,
  Pill,
  Plus,
  Scale,
  X,
} from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';
import { useRenalBudget } from '../hooks/useRenalBudget';

type QuickActionTab = 'weight' | 'fluid' | 'medication';
type PanelState = 'closed' | 'menu' | 'panel';

const WEIGHT_TIMING_OPTIONS = [
  'Morning Weight',
  'Pre-Dialysis',
  'Post-Dialysis',
  'Evening Check',
] as const;

const FLUID_PRESETS = [
  { label: 'Ice / Med Sip', ml: 100 },
  { label: 'Small Cup', ml: 150 },
  { label: 'Water Glass', ml: 250 },
  { label: 'Bottle', ml: 350 },
] as const;

export const QuickActions: React.FC = () => {
  const { activeProfileMedications, toggleMedicationDose } = useCareContext();
  const {
    activeProfile,
    nutrientStatuses,
    latestWeightEntry,
    addLogEntry,
  } = useRenalBudget();

  const [panelState, setPanelState] = useState<PanelState>('closed');
  const [activeTab, setActiveTab] = useState<QuickActionTab>('fluid');

  // Weight state
  const defaultWeight = useMemo(
    () =>
      (latestWeightEntry?.weightKg ?? activeProfile.dryWeightKg ?? 70).toFixed(
        1,
      ),
    [latestWeightEntry?.weightKg, activeProfile.dryWeightKg],
  );
  const [weightInput, setWeightInput] = useState<string>(defaultWeight);
  const [weightTiming, setWeightTiming] = useState<string>(
    WEIGHT_TIMING_OPTIONS[0],
  );

  // Fluid state
  const [fluidCustomMl, setFluidCustomMl] = useState<string>('200');
  const [fluidCustomLabel, setFluidCustomLabel] = useState<string>('');

  // Feedback & validation state
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Keep weight prefilled to the latest known weight when profile or latest log changes
  useEffect(() => {
    setWeightInput(defaultWeight);
  }, [defaultWeight, activeProfile.id]);

  // Close on Escape key or outside click
  useEffect(() => {
    if (panelState === 'closed') return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPanelState('closed');
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setPanelState('closed');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [panelState]);

  const fluidBudget = useMemo(
    () => nutrientStatuses.find((item) => item.target.key === 'fluid'),
    [nutrientStatuses],
  );

  const medicationStats = useMemo(() => {
    let scheduledTotal = 0;
    let takenTotal = 0;
    let nextPending: {
      medId: string;
      medName: string;
      dose: string;
      timeSlot: string;
    } | null = null;

    for (const med of activeProfileMedications) {
      scheduledTotal += med.scheduledTimes.length;
      takenTotal += med.takenTimesToday.length;
      if (!nextPending) {
        const pendingTime = med.scheduledTimes.find(
          (t) => !med.takenTimesToday.includes(t),
        );
        if (pendingTime) {
          nextPending = {
            medId: med.id,
            medName: med.name,
            dose: med.dose,
            timeSlot: pendingTime,
          };
        }
      }
    }

    return {
      scheduledTotal,
      takenTotal,
      nextPending,
    };
  }, [activeProfileMedications]);

  const showFeedback = (message: string) => {
    setErrorMsg(null);
    setFeedback(message);
  };

  const openTab = (tab: QuickActionTab) => {
    setActiveTab(tab);
    setPanelState('panel');
    setFeedback(null);
    setErrorMsg(null);
  };

  const handleToggleTrigger = () => {
    setFeedback(null);
    setErrorMsg(null);
    setPanelState((prev) => (prev === 'closed' ? 'menu' : 'closed'));
  };

  const adjustWeight = (delta: number) => {
    const current = Number(weightInput);
    const base = Number.isFinite(current) ? current : Number(defaultWeight);
    const next = Math.min(250, Math.max(20, Math.round((base + delta) * 10) / 10));
    setWeightInput(next.toFixed(1));
    setErrorMsg(null);
  };

  const handleLogWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(weightInput);
    if (!Number.isFinite(parsed) || parsed < 20 || parsed > 250) {
      setErrorMsg('Enter a weight between 20.0 kg and 250.0 kg.');
      return;
    }

    const rounded = Math.round(parsed * 10) / 10;
    const timeLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    addLogEntry({
      type: 'weight',
      title: weightTiming,
      portionOrAmount: `${rounded.toFixed(1)} kg`,
      timestampLabel: timeLabel,
      potassiumMg: 0,
      phosphorusMg: 0,
      sodiumMg: 0,
      proteinG: 0,
      fluidMl: 0,
      weightKg: rounded,
    });

    showFeedback(`Recorded ${rounded.toFixed(1)} kg (${weightTiming}).`);
  };

  const logFluidAmount = (label: string, ml: number) => {
    const safeMl = Math.round(ml);
    if (!Number.isFinite(safeMl) || safeMl <= 0) {
      setErrorMsg('Enter a fluid volume greater than 0 mL.');
      return;
    }

    const timeLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    addLogEntry({
      type: 'fluid',
      title: label,
      portionOrAmount: `${safeMl} mL`,
      timestampLabel: timeLabel,
      potassiumMg: 0,
      phosphorusMg: 0,
      sodiumMg: 0,
      proteinG: 0,
      fluidMl: safeMl,
    });

    showFeedback(`Logged ${safeMl} mL (${label}).`);
  };

  const handleCustomFluidSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(fluidCustomMl);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 3000) {
      setErrorMsg('Enter a fluid amount between 1 mL and 3,000 mL.');
      return;
    }

    logFluidAmount(fluidCustomLabel.trim() || 'Water / Beverage', parsed);
    setFluidCustomLabel('');
  };

  const handleToggleDose = (
    medId: string,
    medName: string,
    timeSlot: string,
    currentlyTaken: boolean,
  ) => {
    toggleMedicationDose(medId, timeSlot);
    showFeedback(
      currentlyTaken
        ? `Marked ${medName} (${timeSlot}) as untaken.`
        : `Marked ${medName} (${timeSlot}) as taken.`,
    );
  };

  const currentWeightDisplay =
    latestWeightEntry?.weightKg != null
      ? `${latestWeightEntry.weightKg.toFixed(1)} kg`
      : activeProfile.dryWeightKg != null
        ? `${activeProfile.dryWeightKg.toFixed(1)} kg target`
        : 'Not logged';

  const fluidSummaryDisplay = fluidBudget
    ? fluidBudget.consumed > fluidBudget.target.dailyLimit
      ? `+${(fluidBudget.consumed - fluidBudget.target.dailyLimit).toLocaleString()} mL over`
      : `${fluidBudget.remaining.toLocaleString()} mL left`
    : 'Fluid log';

  const weightPreviewDelta = useMemo(() => {
    const parsed = Number(weightInput);
    if (!Number.isFinite(parsed) || activeProfile.dryWeightKg == null) {
      return null;
    }
    return parsed - activeProfile.dryWeightKg;
  }, [weightInput, activeProfile.dryWeightKg]);

  return (
    <div
      ref={containerRef}
      className="no-print fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3"
    >
      {/* Speed-Dial Menu (1-tap selection to enter Weight, Fluid, or Medication Status) */}
      {panelState === 'menu' && (
        <div
          id="quick-actions-region"
          role="menu"
          aria-label="Quick Actions menu"
          className="flex w-[calc(100vw-2.5rem)] max-w-[320px] flex-col gap-2"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => openTab('weight')}
            className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-[14px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] px-4 py-2.5 text-left shadow-[var(--rc-shadow-sticky)] transition-colors hover:border-[var(--rc-primary)] hover:bg-[var(--rc-primary-tint)]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--rc-primary-tint)] text-[var(--rc-primary)]">
                <Scale className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-[var(--rc-ink)]">
                  Log Weight
                </p>
                <p className="tabular-nums-strict truncate text-[13px] text-[var(--rc-body-muted)]">
                  Latest: {currentWeightDisplay}
                </p>
              </div>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => openTab('fluid')}
            className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-[14px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] px-4 py-2.5 text-left shadow-[var(--rc-shadow-sticky)] transition-colors hover:border-[var(--rc-primary)] hover:bg-[var(--rc-primary-tint)]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--rc-secondary-teal-tint)] text-[var(--rc-secondary-teal)]">
                <Droplets className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-[var(--rc-ink)]">
                  Log Fluid Intake
                </p>
                <p className="tabular-nums-strict truncate text-[13px] text-[var(--rc-body-muted)]">
                  {fluidSummaryDisplay}
                </p>
              </div>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => openTab('medication')}
            className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-[14px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] px-4 py-2.5 text-left shadow-[var(--rc-shadow-sticky)] transition-colors hover:border-[var(--rc-primary)] hover:bg-[var(--rc-primary-tint)]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--rc-status-safe-bg)] text-[var(--rc-status-safe)]">
                <Pill className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-[var(--rc-ink)]">
                  Medication Status
                </p>
                <p className="tabular-nums-strict truncate text-[13px] text-[var(--rc-body-muted)]">
                  {medicationStats.takenTotal}/{medicationStats.scheduledTotal} doses taken today
                </p>
              </div>
            </div>
          </button>
        </div>
      )}

      {/* Expanded Compact Quick-Entry Sheet */}
      {panelState === 'panel' && (
        <section
          id="quick-actions-region"
          aria-label="Quick Actions entry panel"
          className="w-[calc(100vw-2.5rem)] max-w-[400px] rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-4 shadow-[var(--rc-shadow-sticky)] sm:p-5"
        >
          {/* Header + Mode Switcher */}
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[17px] font-semibold text-[var(--rc-ink)]">
              Quick Actions
            </h2>
            <span className="truncate text-[13px] font-semibold text-[var(--rc-text-subtle)]">
              {activeProfile.displayName}
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Quick entry categories"
            className="mt-3 grid grid-cols-3 gap-1 rounded-[12px] bg-[var(--rc-surface-subtle)] p-1"
          >
            {(
              [
                { id: 'weight', label: 'Weight', Icon: Scale },
                { id: 'fluid', label: 'Fluid', Icon: Droplets },
                { id: 'medication', label: 'Meds', Icon: Pill },
              ] as const
            ).map(({ id, label, Icon }) => {
              const selected = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setActiveTab(id);
                    setFeedback(null);
                    setErrorMsg(null);
                  }}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] px-2.5 py-1.5 text-[14px] font-semibold transition-colors ${
                    selected
                      ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                      : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Weight Quick Entry */}
          {activeTab === 'weight' && (
            <form onSubmit={handleLogWeight} className="mt-4 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--rc-divider-soft)] pb-3">
                <span className="text-[13px] font-semibold text-[var(--rc-body-muted)]">
                  {activeProfile.dryWeightKg != null
                    ? `Dry weight target: ${activeProfile.dryWeightKg.toFixed(1)} kg`
                    : 'Daily weight check'}
                </span>
                {weightPreviewDelta != null && (
                  <span className="tabular-nums-strict text-[13px] font-semibold text-[var(--rc-ink)]">
                    {weightPreviewDelta >= 0 ? '+' : ''}
                    {weightPreviewDelta.toFixed(1)} kg vs. target
                  </span>
                )}
              </div>

              <div>
                <span className="block text-[13px] font-semibold text-[var(--rc-ink)]">
                  Check timing
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {WEIGHT_TIMING_OPTIONS.map((option) => {
                    const active = weightTiming === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setWeightTiming(option)}
                        aria-pressed={active}
                        className={`min-h-[40px] whitespace-nowrap rounded-[8px] border px-2.5 py-1.5 text-[13px] font-semibold transition-colors ${
                          active
                            ? 'border-[var(--rc-primary)] bg-[var(--rc-primary-tint)] text-[var(--rc-primary)]'
                            : 'border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-body)] hover:bg-[var(--rc-surface-subtle)]'
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="qa-weight-kg"
                  className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                >
                  Weight (kg)
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjustWeight(-0.1)}
                    aria-label="Decrease weight by 0.1 kg"
                    className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <input
                    id="qa-weight-kg"
                    type="number"
                    min={20}
                    max={250}
                    step={0.1}
                    value={weightInput}
                    onChange={(e) => {
                      setWeightInput(e.target.value);
                      setErrorMsg(null);
                    }}
                    className="tabular-nums-strict min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-center text-[18px] font-semibold text-[var(--rc-ink)]"
                  />
                  <button
                    type="button"
                    onClick={() => adjustWeight(0.1)}
                    aria-label="Increase weight by 0.1 kg"
                    className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="inline-flex min-h-[44px] w-full items-center justify-center whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-4 py-2 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)]"
              >
                Save Weight Check
              </button>
            </form>
          )}

          {/* Fluid Quick Entry */}
          {activeTab === 'fluid' && (
            <div className="mt-4 space-y-4">
              {fluidBudget && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rc-divider-soft)] pb-3">
                  <div>
                    <p className="tabular-nums-strict text-[15px] font-semibold text-[var(--rc-ink)]">
                      {fluidBudget.consumed.toLocaleString()} /{' '}
                      {fluidBudget.target.dailyLimit.toLocaleString()} mL used
                    </p>
                    <p className="tabular-nums-strict text-[13px] text-[var(--rc-body-muted)]">
                      {fluidSummaryDisplay}
                    </p>
                  </div>
                  <StatusIndicator
                    status={fluidBudget.status}
                    label={fluidBudget.statusText}
                  />
                </div>
              )}

              <div>
                <p className="text-[13px] font-semibold text-[var(--rc-ink)]">
                  One-tap liquid presets
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {FLUID_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => logFluidAmount(preset.label, preset.ml)}
                      className="tabular-nums-strict inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[13px] font-semibold text-[var(--rc-ink)] transition-colors hover:border-[var(--rc-primary)] hover:bg-[var(--rc-primary-tint)] hover:text-[var(--rc-primary)]"
                    >
                      <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {preset.ml} mL · {preset.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <form
                onSubmit={handleCustomFluidSubmit}
                className="space-y-2.5 border-t border-[var(--rc-divider-soft)] pt-3"
              >
                <div className="grid grid-cols-5 gap-2">
                  <div className="col-span-3">
                    <label
                      htmlFor="qa-fluid-name"
                      className="block text-[12px] font-semibold text-[var(--rc-body-muted)]"
                    >
                      Drink (optional)
                    </label>
                    <input
                      id="qa-fluid-name"
                      type="text"
                      value={fluidCustomLabel}
                      onChange={(e) => setFluidCustomLabel(e.target.value)}
                      placeholder="Water, tea..."
                      className="mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[14px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)]"
                    />
                  </div>
                  <div className="col-span-2">
                    <label
                      htmlFor="qa-fluid-ml"
                      className="block text-[12px] font-semibold text-[var(--rc-body-muted)]"
                    >
                      Volume (mL)
                    </label>
                    <input
                      id="qa-fluid-ml"
                      type="number"
                      min={1}
                      max={3000}
                      step={10}
                      value={fluidCustomMl}
                      onChange={(e) => {
                        setFluidCustomMl(e.target.value);
                        setErrorMsg(null);
                      }}
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] w-full items-center justify-center whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-4 py-2 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)]"
                >
                  Log Custom Fluid
                </button>
              </form>
            </div>
          )}

          {/* Medication Status Quick Entry */}
          {activeTab === 'medication' && (
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--rc-divider-soft)] pb-3">
                <span className="tabular-nums-strict text-[14px] font-semibold text-[var(--rc-ink)]">
                  {medicationStats.takenTotal} of {medicationStats.scheduledTotal} doses taken today
                </span>
                <StatusIndicator
                  status={
                    medicationStats.scheduledTotal > 0 &&
                    medicationStats.takenTotal === medicationStats.scheduledTotal
                      ? 'safe'
                      : 'info'
                  }
                  label={
                    medicationStats.scheduledTotal > 0 &&
                    medicationStats.takenTotal === medicationStats.scheduledTotal
                      ? 'All taken'
                      : 'In progress'
                  }
                />
              </div>

              {medicationStats.nextPending && (
                <button
                  type="button"
                  onClick={() =>
                    handleToggleDose(
                      medicationStats.nextPending!.medId,
                      medicationStats.nextPending!.medName,
                      medicationStats.nextPending!.timeSlot,
                      false,
                    )
                  }
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)]"
                >
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    Mark {medicationStats.nextPending.medName} ({medicationStats.nextPending.timeSlot}) Taken
                  </span>
                </button>
              )}

              {activeProfileMedications.length === 0 ? (
                <p className="py-2 text-[14px] text-[var(--rc-body-muted)]">
                  No scheduled medications for this profile yet. Add medications from the Medications section on the dashboard.
                </p>
              ) : (
                <ul className="max-h-[240px] divide-y divide-[var(--rc-divider-soft)] overflow-y-auto pr-1">
                  {activeProfileMedications.map((med) => (
                    <li key={med.id} className="space-y-2 py-2.5 first:pt-1 last:pb-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[14px] font-semibold text-[var(--rc-ink)]">
                          {med.name}
                        </span>
                        <span className="tabular-nums-strict shrink-0 text-[13px] font-semibold text-[var(--rc-primary)]">
                          {med.dose}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {med.scheduledTimes.map((timeSlot) => {
                          const taken = med.takenTimesToday.includes(timeSlot);
                          return (
                            <button
                              key={timeSlot}
                              type="button"
                              onClick={() =>
                                handleToggleDose(med.id, med.name, timeSlot, taken)
                              }
                              aria-pressed={taken}
                              className={`tabular-nums-strict inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[8px] border px-2.5 py-1 text-[13px] font-semibold transition-colors ${
                                taken
                                  ? 'border-[var(--rc-status-safe)] bg-[var(--rc-status-safe-bg)] text-[var(--rc-status-safe)]'
                                  : 'border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]'
                              }`}
                            >
                              {taken && (
                                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              )}
                              <span>{timeSlot}</span>
                            </button>
                          );
                        })}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Inline Error or Confirmation */}
          {errorMsg && (
            <p
              role="alert"
              className="mt-3 text-[13px] font-semibold text-[var(--rc-status-alert)]"
            >
              {errorMsg}
            </p>
          )}
          {feedback && (
            <p
              role="status"
              className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold text-[var(--rc-status-safe)]"
            >
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{feedback}</span>
            </p>
          )}
        </section>
      )}

      {/* Floating Quick Actions Trigger */}
      <button
        type="button"
        onClick={handleToggleTrigger}
        aria-expanded={panelState !== 'closed'}
        aria-controls="quick-actions-region"
        className="inline-flex min-h-[48px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[14px] bg-[var(--rc-primary)] px-4 py-3 text-[15px] font-semibold text-[var(--rc-on-primary)] shadow-[var(--rc-shadow-sticky)] transition-colors hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)]"
      >
        {panelState === 'closed' ? (
          <>
            <Plus className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Quick Actions</span>
          </>
        ) : (
          <>
            <X className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Close</span>
          </>
        )}
      </button>
    </div>
  );
};
