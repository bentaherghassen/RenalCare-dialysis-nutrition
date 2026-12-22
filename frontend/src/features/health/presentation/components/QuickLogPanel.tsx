import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { DailyLogEntry, LogEntryType } from '../../../auth/domain/types';

interface QuickLogPanelProps {
  logs: DailyLogEntry[];
  onAddLog: (entry: Omit<DailyLogEntry, 'id' | 'patientId'>) => void;
  onRemoveLog: (entryId: string) => void;
}

export const QuickLogPanel: React.FC<QuickLogPanelProps> = ({
  logs,
  onAddLog,
  onRemoveLog,
}) => {
  const [entryType, setEntryType] = useState<LogEntryType>('fluid');
  const [title, setTitle] = useState('');
  const [fluidMl, setFluidMl] = useState('200');
  const [potassiumMg, setPotassiumMg] = useState('180');
  const [phosphorusMg, setPhosphorusMg] = useState('120');
  const [sodiumMg, setSodiumMg] = useState('220');
  const [proteinG, setProteinG] = useState('15');
  const [weightKg, setWeightKg] = useState('73.2');
  const [note, setNote] = useState('');
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const timeLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    if (entryType === 'fluid') {
      const ml = Math.max(0, Number(fluidMl) || 0);
      onAddLog({
        type: 'fluid',
        title: title.trim() || 'Water / Beverage Intake',
        portionOrAmount: `${ml} mL`,
        timestampLabel: timeLabel,
        potassiumMg: 0,
        phosphorusMg: 0,
        sodiumMg: 0,
        proteinG: 0,
        fluidMl: ml,
        note: note.trim() || undefined,
      });
      setConfirmation(`Added ${ml} mL fluid entry.`);
    } else if (entryType === 'weight') {
      const kg = Math.max(20, Number(weightKg) || 0);
      onAddLog({
        type: 'weight',
        title: title.trim() || 'Weight Check',
        portionOrAmount: `${kg.toFixed(1)} kg`,
        timestampLabel: timeLabel,
        potassiumMg: 0,
        phosphorusMg: 0,
        sodiumMg: 0,
        proteinG: 0,
        fluidMl: 0,
        weightKg: kg,
        note: note.trim() || undefined,
      });
      setConfirmation(`Recorded ${kg.toFixed(1)} kg weight check.`);
    } else {
      onAddLog({
        type: 'meal',
        title: title.trim() || 'Custom Meal Estimate',
        portionOrAmount: 'Approx. 1 serving',
        timestampLabel: timeLabel,
        potassiumMg: Math.max(0, Number(potassiumMg) || 0),
        phosphorusMg: Math.max(0, Number(phosphorusMg) || 0),
        sodiumMg: Math.max(0, Number(sodiumMg) || 0),
        proteinG: Math.max(0, Number(proteinG) || 0),
        fluidMl: Math.max(0, Number(fluidMl) || 0),
        note: note.trim() || undefined,
      });
      setConfirmation('Added meal estimate to today’s log.');
    }

    setTitle('');
    setNote('');
  };

  return (
    <div className="space-y-6">
      <section className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)]">
        <h2 className="text-[20px] font-semibold leading-[1.3] tracking-[-0.015em] text-[var(--rc-ink)]">
          Quick Intake &amp; Weight Log
        </h2>
        <p className="mt-1 text-[14px] text-[var(--rc-body-muted)]">
          Use approximate portions or quick presets so logging stays effortless.
        </p>

        {/* Entry type segmented tabs */}
        <div
          role="tablist"
          aria-label="Entry type"
          className="mt-4 inline-flex flex-wrap gap-1 rounded-[12px] bg-[var(--rc-surface-subtle)] p-1"
        >
          {(
            [
              { id: 'fluid', label: 'Fluid (mL)' },
              { id: 'meal', label: 'Meal Estimate' },
              { id: 'weight', label: 'Weight (kg)' },
            ] as { id: LogEntryType; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={entryType === tab.id}
              onClick={() => {
                setEntryType(tab.id);
                setConfirmation(null);
              }}
              className={`min-h-[40px] whitespace-nowrap rounded-[8px] px-4 py-2 text-[14px] font-semibold transition-colors ${
                entryType === tab.id
                  ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                  : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="quick-log-title"
              className="block text-[14px] font-semibold text-[var(--rc-ink)]"
            >
              {entryType === 'fluid'
                ? 'Drink or liquid food'
                : entryType === 'weight'
                  ? 'Check timing (e.g., Morning weight)'
                  : 'Meal description'}
            </label>
            <input
              id="quick-log-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                entryType === 'fluid'
                  ? 'e.g., Water, herbal tea, ice chips'
                  : entryType === 'weight'
                    ? 'e.g., Pre-dialysis morning weight'
                    : 'e.g., Grilled fish and rice'
              }
              className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2.5 text-[16px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)]"
            />
          </div>

          {entryType === 'fluid' && (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="quick-fluid-ml"
                  className="block text-[14px] font-semibold text-[var(--rc-ink)]"
                >
                  Volume (mL)
                </label>
                <input
                  id="quick-fluid-ml"
                  type="number"
                  min={0}
                  step={10}
                  value={fluidMl}
                  onChange={(e) => setFluidMl(e.target.value)}
                  className="tabular-nums-strict mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2.5 text-[16px] text-[var(--rc-ink)]"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {[120, 200, 250, 350].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setFluidMl(String(preset))}
                    className="tabular-nums-strict min-h-[40px] rounded-full bg-[var(--rc-surface-subtle)] px-3.5 py-1.5 text-[14px] font-semibold text-[var(--rc-body)] hover:bg-[var(--rc-primary-tint)] hover:text-[var(--rc-primary)]"
                  >
                    {preset} mL
                  </button>
                ))}
              </div>
            </div>
          )}

          {entryType === 'meal' && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="meal-k"
                  className="block text-[14px] font-semibold text-[var(--rc-ink)]"
                >
                  Potassium (mg)
                </label>
                <input
                  id="meal-k"
                  type="number"
                  min={0}
                  value={potassiumMg}
                  onChange={(e) => setPotassiumMg(e.target.value)}
                  className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[16px] text-[var(--rc-ink)]"
                />
              </div>
              <div>
                <label
                  htmlFor="meal-p"
                  className="block text-[14px] font-semibold text-[var(--rc-ink)]"
                >
                  Phosphorus (mg)
                </label>
                <input
                  id="meal-p"
                  type="number"
                  min={0}
                  value={phosphorusMg}
                  onChange={(e) => setPhosphorusMg(e.target.value)}
                  className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[16px] text-[var(--rc-ink)]"
                />
              </div>
              <div>
                <label
                  htmlFor="meal-na"
                  className="block text-[14px] font-semibold text-[var(--rc-ink)]"
                >
                  Sodium (mg)
                </label>
                <input
                  id="meal-na"
                  type="number"
                  min={0}
                  value={sodiumMg}
                  onChange={(e) => setSodiumMg(e.target.value)}
                  className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[16px] text-[var(--rc-ink)]"
                />
              </div>
              <div>
                <label
                  htmlFor="meal-prot"
                  className="block text-[14px] font-semibold text-[var(--rc-ink)]"
                >
                  Protein (g)
                </label>
                <input
                  id="meal-prot"
                  type="number"
                  min={0}
                  value={proteinG}
                  onChange={(e) => setProteinG(e.target.value)}
                  className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[16px] text-[var(--rc-ink)]"
                />
              </div>
              <div>
                <label
                  htmlFor="meal-fluid"
                  className="block text-[14px] font-semibold text-[var(--rc-ink)]"
                >
                  Hidden fluid (mL)
                </label>
                <input
                  id="meal-fluid"
                  type="number"
                  min={0}
                  value={fluidMl}
                  onChange={(e) => setFluidMl(e.target.value)}
                  className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[16px] text-[var(--rc-ink)]"
                />
              </div>
            </div>
          )}

          {entryType === 'weight' && (
            <div>
              <label
                htmlFor="quick-weight-kg"
                className="block text-[14px] font-semibold text-[var(--rc-ink)]"
              >
                Weight (kg)
              </label>
              <input
                id="quick-weight-kg"
                type="number"
                min={20}
                max={250}
                step={0.1}
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="tabular-nums-strict mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2.5 text-[16px] text-[var(--rc-ink)]"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="quick-note"
              className="block text-[14px] font-semibold text-[var(--rc-ink)]"
            >
              Optional note for dietitian
            </label>
            <input
              id="quick-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Took phosphate binder with meal"
              className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2.5 text-[16px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {confirmation ? (
              <span className="text-[14px] font-semibold text-[var(--rc-status-safe)]">
                {confirmation}
              </span>
            ) : (
              <span />
            )}
            <button
              type="submit"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2.5 text-[16px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)]"
            >
              Save Entry
            </button>
          </div>
        </form>
      </section>

      {/* Editable log history */}
      <section className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)]">
        <h3 className="text-[18px] font-semibold leading-[1.35] text-[var(--rc-ink)]">
          Logged Entries ({logs.length})
        </h3>
        {logs.length === 0 ? (
          <p className="mt-3 text-[16px] text-[var(--rc-body-muted)]">
            No entries recorded yet for this sample profile.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-[var(--rc-divider-soft)]">
            {logs.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-[14px] text-[var(--rc-text-subtle)]">
                    <span className="tabular-nums-strict">{entry.timestampLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{entry.type}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums-strict">{entry.portionOrAmount}</span>
                  </div>
                  <p className="text-[16px] font-semibold text-[var(--rc-ink)]">
                    {entry.title}
                  </p>
                  {entry.note && (
                    <p className="text-[14px] text-[var(--rc-body-muted)]">
                      {entry.note}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  {entry.type !== 'weight' && (
                    <span className="tabular-nums-strict text-[14px] text-[var(--rc-body-muted)]">
                      {entry.potassiumMg} mg K · {entry.fluidMl} mL
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveLog(entry.id)}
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
      </section>
    </div>
  );
};
