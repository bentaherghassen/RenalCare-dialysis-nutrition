import React, { useMemo, useRef, useState } from 'react';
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
import { AlertTriangle, Check, FileUp, FlaskConical, Loader2, Plus, Trash2, X } from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';
import {
  CareModality,
  MonthlyLabPanelEntry,
  SemanticStatus,
} from '../../../auth/domain/types';
import {
  LabMarkerKey,
  evaluateLabPanelThresholds,
  evaluateSingleLabValue,
  getLabSafeRangesForModality,
} from '../../domain/labThresholds';
import { LabThresholdAlertBanner } from './LabThresholdAlertBanner';

type LabChartFilter = 'all' | LabMarkerKey;

interface MarkerConfig {
  key: LabMarkerKey;
  shortLabel: string;
  label: string;
  unit: string;
  decimals: number;
  strokeColor: string;
  referenceLine?: number;
  referenceLabel?: string;
  referenceRangeText: (modality: CareModality) => string;
  evaluate: (
    value: number,
    modality: CareModality,
    delta: number | null,
  ) => { status: SemanticStatus; statusText: string };
}

const MARKER_CONFIGS: MarkerConfig[] = [
  {
    key: 'creatinineMgDl',
    shortLabel: 'Creatinine',
    label: 'Serum Creatinine',
    unit: 'mg/dL',
    decimals: 1,
    strokeColor: 'var(--rc-primary)',
    referenceRangeText: (modality) =>
      modality === 'CKD'
        ? 'CKD baseline tracked trend'
        : 'Pre-dialysis monitored trend',
    evaluate: (value, modality, delta) => {
      if (modality === 'CKD') {
        if (delta !== null && delta >= 0.3) {
          return { status: 'caution', statusText: 'Up vs. prior draw' };
        }
        if (value > 4.5) {
          return { status: 'caution', statusText: 'Elevated baseline' };
        }
        return { status: 'info', statusText: 'Stage 4 tracked' };
      }
      if (delta !== null && delta > 0.6) {
        return { status: 'caution', statusText: 'Higher pre-session' };
      }
      return { status: 'safe', statusText: 'Steady clearance' };
    },
  },
  {
    key: 'bunMgDl',
    shortLabel: 'BUN',
    label: 'Blood Urea Nitrogen (BUN)',
    unit: 'mg/dL',
    decimals: 0,
    strokeColor: 'var(--rc-secondary-teal)',
    referenceLine: 60,
    referenceLabel: '60 mg/dL ref',
    referenceRangeText: (modality) =>
      modality === 'CKD'
        ? 'Target < 50 mg/dL (CKD)'
        : 'Typical pre-session 40 – 65 mg/dL',
    evaluate: (value, modality) => {
      if (modality === 'CKD') {
        if (value > 55) return { status: 'alert', statusText: 'Elevated BUN' };
        if (value > 45) return { status: 'caution', statusText: 'Borderline' };
        return { status: 'safe', statusText: 'Within CKD range' };
      }
      if (value > 75) return { status: 'alert', statusText: 'Review clearance' };
      if (value > 65) return { status: 'caution', statusText: 'Slightly high' };
      return { status: 'safe', statusText: 'Within dialysis target' };
    },
  },
  {
    key: 'potassiumMeqL',
    shortLabel: 'Potassium',
    label: 'Serum Potassium',
    unit: 'mEq/L',
    decimals: 1,
    strokeColor: 'var(--rc-status-caution)',
    referenceLine: 5.2,
    referenceLabel: '5.2 mEq/L cap',
    referenceRangeText: () => 'Target 3.5 – 5.2 mEq/L',
    evaluate: (value) => {
      if (value > 5.5) return { status: 'alert', statusText: 'Above 5.5 mEq/L' };
      if (value > 5.1 || value < 3.5) {
        return { status: 'caution', statusText: 'Borderline K+' };
      }
      return { status: 'safe', statusText: 'Within target' };
    },
  },
  {
    key: 'phosphorusMgDl',
    shortLabel: 'Phosphorus',
    label: 'Serum Phosphorus',
    unit: 'mg/dL',
    decimals: 1,
    strokeColor: 'var(--rc-status-alert)',
    referenceLine: 5.5,
    referenceLabel: '5.5 mg/dL cap',
    referenceRangeText: () => 'Target 3.0 – 5.5 mg/dL',
    evaluate: (value) => {
      if (value > 5.8) return { status: 'alert', statusText: 'Elevated > 5.8' };
      if (value > 5.5) return { status: 'caution', statusText: 'Above 5.5 cap' };
      if (value < 3.0) return { status: 'caution', statusText: 'Low phosphorus' };
      return { status: 'safe', statusText: 'Within target' };
    },
  },
];

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatMonthAbbr(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const monthIdx = Number(parts[1]) - 1;
  return MONTH_NAMES[monthIdx] ?? isoDate;
}

interface LabTooltipProps {
  active?: boolean;
  payload?: { payload: MonthlyLabPanelEntry; value: number }[];
  config: MarkerConfig;
}

const LabChartTooltip: React.FC<LabTooltipProps> = ({ active, payload, config }) => {
  if (!active || !payload || payload.length === 0) return null;
  const entry = payload[0].payload;
  const val = entry[config.key];

  return (
    <div className="max-w-[240px] rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] p-3 shadow-[var(--rc-shadow-card)]">
      <p className="tabular-nums-strict text-[13px] font-semibold text-[var(--rc-ink)]">
        {entry.monthLabel} · {entry.recordedDate}
      </p>
      <p className="tabular-nums-strict mt-1 text-[15px] font-semibold text-[var(--rc-ink)]">
        {config.shortLabel}: {val.toFixed(config.decimals)} {config.unit}
      </p>
      {entry.labNote && (
        <p className="mt-1 text-[12px] text-[var(--rc-body-muted)]">{entry.labNote}</p>
      )}
    </div>
  );
};

export const LabDashboard: React.FC = () => {
  const {
    activeProfile,
    activeProfileMonthlyLabs,
    addMonthlyLabEntry,
    removeMonthlyLabEntry,
    activeLabThresholdAlert,
    isNewLabAlert,
    dismissLabThresholdAlert,
    extractBilanFromFile,
  } = useCareContext();

  const [showForm, setShowForm] = useState(false);
  const [chartFilter, setChartFilter] = useState<LabChartFilter>('all');

  const bilanInputRef = useRef<HTMLInputElement | null>(null);
  const [extractingBilan, setExtractingBilan] = useState(false);
  const [bilanNotice, setBilanNotice] = useState<string | null>(null);
  const [bilanError, setBilanError] = useState<string | null>(null);

  const [recordedDate, setRecordedDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [creatinineInput, setCreatinineInput] = useState('');
  const [bunInput, setBunInput] = useState('');
  const [potassiumInput, setPotassiumInput] = useState('');
  const [phosphorusInput, setPhosphorusInput] = useState('');
  const [extendedMarkers, setExtendedMarkers] = useState<{
    calciumMgDl?: number;
    sodiumMeqL?: number;
    hemoglobinGDl?: number;
    albuminGDl?: number;
    bicarbonateMeqL?: number;
    pthPgMl?: number;
    hba1cPct?: number;
    egfr?: string;
  }>({});
  const [labNote, setLabNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const safeRanges = useMemo(
    () => getLabSafeRangesForModality(activeProfile.modality),
    [activeProfile.modality],
  );

  const draftBreaches = useMemo(() => {
    return {
      creatinineMgDl: evaluateSingleLabValue(
        'creatinineMgDl',
        Number(creatinineInput),
        activeProfile.modality,
      ),
      bunMgDl: evaluateSingleLabValue(
        'bunMgDl',
        Number(bunInput),
        activeProfile.modality,
      ),
      potassiumMeqL: evaluateSingleLabValue(
        'potassiumMeqL',
        Number(potassiumInput),
        activeProfile.modality,
      ),
      phosphorusMgDl: evaluateSingleLabValue(
        'phosphorusMgDl',
        Number(phosphorusInput),
        activeProfile.modality,
      ),
    };
  }, [
    creatinineInput,
    bunInput,
    potassiumInput,
    phosphorusInput,
    activeProfile.modality,
  ]);

  const activeDraftBreachList = useMemo(
    () =>
      Object.values(draftBreaches).filter(
        (b): b is NonNullable<typeof b> => b !== null,
      ),
    [draftBreaches],
  );

  const latestAndPrior = useMemo(() => {
    const count = activeProfileMonthlyLabs.length;
    const latest = count > 0 ? activeProfileMonthlyLabs[count - 1] : null;
    const prior = count > 1 ? activeProfileMonthlyLabs[count - 2] : null;
    return { latest, prior };
  }, [activeProfileMonthlyLabs]);

  const visibleCharts = useMemo(() => {
    if (chartFilter === 'all') return MARKER_CONFIGS;
    return MARKER_CONFIGS.filter((c) => c.key === chartFilter);
  }, [chartFilter]);

  const handleOpenForm = () => {
    setFormError(null);
    setSavedNotice(null);
    setBilanError(null);
    setBilanNotice(null);
    if (!showForm && latestAndPrior.latest) {
      setCreatinineInput(String(latestAndPrior.latest.creatinineMgDl));
      setBunInput(String(latestAndPrior.latest.bunMgDl));
      setPotassiumInput(String(latestAndPrior.latest.potassiumMeqL));
      setPhosphorusInput(String(latestAndPrior.latest.phosphorusMgDl));
    }
    setShowForm((prev) => !prev);
  };

  const handleBilanFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBilanError(null);
    setBilanNotice(null);
    if (file.size > 8 * 1024 * 1024) {
      setBilanError('Please select a PDF or photo under 8 MB.');
      return;
    }

    setExtractingBilan(true);
    try {
      const encoded = await new Promise<{ fileBase64: string; mimeType: string }>(
        (resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const raw = typeof reader.result === 'string' ? reader.result : '';
            const idx = raw.indexOf(',');
            const base64 = idx >= 0 ? raw.slice(idx + 1) : raw;
            if (!base64) {
              reject(new Error('Selected file could not be read.'));
              return;
            }
            resolve({
              fileBase64: base64,
              mimeType:
                file.type ||
                (file.name.toLowerCase().endsWith('.pdf')
                  ? 'application/pdf'
                  : 'image/jpeg'),
            });
          };
          reader.onerror = () => reject(new Error('Failed to read selected file.'));
          reader.readAsDataURL(file);
        },
      );

      const res = await extractBilanFromFile(encoded);
      if (res.recordedDate) setRecordedDate(res.recordedDate);
      if (res.creatinineMgDl !== null) setCreatinineInput(String(res.creatinineMgDl));
      if (res.bunMgDl !== null) setBunInput(String(res.bunMgDl));
      if (res.potassiumMeqL !== null) setPotassiumInput(String(res.potassiumMeqL));
      if (res.phosphorusMgDl !== null) setPhosphorusInput(String(res.phosphorusMgDl));
      if (res.patientNote) setLabNote(res.patientNote);

      setExtendedMarkers({
        calciumMgDl: res.calciumMgDl ?? undefined,
        sodiumMeqL: res.sodiumMeqL ?? undefined,
        hemoglobinGDl: res.hemoglobinGDl ?? undefined,
        albuminGDl: res.albuminGDl ?? undefined,
        bicarbonateMeqL: res.bicarbonateMeqL ?? undefined,
        pthPgMl: res.pthPgMl ?? undefined,
        hba1cPct: res.hba1cPct ?? undefined,
        egfr: res.egfr || undefined,
      });

      if (!res.isReadableBilan && res.detectedMarkersCount === 0) {
        setBilanError(
          res.confidenceNote ||
            'Could not extract lab markers from this file. Please fill fields manually.',
        );
      } else {
        setBilanNotice(
          `Auto-filled ${res.detectedMarkersCount} marker(s) from ${file.name}. Review values and save.`,
        );
      }
    } catch (err: unknown) {
      setBilanError(
        err instanceof Error ? err.message : 'Unable to parse your bilan file.',
      );
    } finally {
      setExtractingBilan(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cr = Number(creatinineInput);
    const bun = Number(bunInput);
    const k = Number(potassiumInput);
    const p = Number(phosphorusInput);

    if (
      !recordedDate ||
      Number.isNaN(cr) ||
      cr <= 0 ||
      Number.isNaN(bun) ||
      bun <= 0 ||
      Number.isNaN(k) ||
      k <= 0 ||
      Number.isNaN(p) ||
      p <= 0
    ) {
      setFormError(
        'Please enter a draw date and positive numeric values for Creatinine, BUN, Potassium, and Phosphorus.',
      );
      return;
    }

    const saved = addMonthlyLabEntry({
      monthLabel: formatMonthAbbr(recordedDate),
      recordedDate,
      creatinineMgDl: Math.round(cr * 10) / 10,
      bunMgDl: Math.round(bun),
      potassiumMeqL: Math.round(k * 10) / 10,
      phosphorusMgDl: Math.round(p * 10) / 10,
      ...extendedMarkers,
      labNote: labNote.trim() || 'Monthly blood work entry',
    });

    const check = evaluateLabPanelThresholds(saved, activeProfile.modality);
    setFormError(null);
    setExtendedMarkers({});
    setBilanNotice(null);
    setBilanError(null);
    setLabNote('');
    setShowForm(false);
    setSavedNotice(
      check.hasBreach
        ? `Saved ${saved.monthLabel} lab panel — ${check.breaches.length} threshold breach notification triggered below.`
        : `Saved ${saved.monthLabel} monthly blood work panel within safe ${activeProfile.modality} ranges.`,
    );
    setTimeout(() => setSavedNotice(null), 5000);
  };

  const reversedHistory = useMemo(
    () => [...activeProfileMonthlyLabs].reverse(),
    [activeProfileMonthlyLabs],
  );

  return (
    <section
      aria-label="Monthly blood work input and historical lab trends"
      className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--rc-divider-soft)] pb-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <FlaskConical
              className="h-5 w-5 shrink-0 text-[var(--rc-primary)]"
              aria-hidden="true"
            />
            <h2 className="text-[20px] font-semibold leading-[1.3] tracking-[-0.015em] text-[var(--rc-ink)]">
              LabDashboard · Monthly Blood Work &amp; Trends
            </h2>
          </div>
          <p className="text-[14px] text-[var(--rc-body-muted)]">
            Record monthly Creatinine, BUN, Potassium, and Phosphorus results for {activeProfile.displayName} ({activeProfile.modality}) and review multi-month trajectories.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenForm}
          aria-expanded={showForm}
          className="no-print inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)]"
        >
          {showForm ? (
            <>
              <X className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Close Lab Form</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Log Monthly Labs</span>
            </>
          )}
        </button>
      </div>

      {/* Confirmation Notice */}
      {savedNotice && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-[12px] bg-[var(--rc-status-safe-bg)] px-4 py-3 text-[14px] font-semibold text-[var(--rc-status-safe)]"
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Visual Threshold-Breach Notification */}
      {activeLabThresholdAlert && (
        <div className="mt-4">
          <LabThresholdAlertBanner
            evaluation={activeLabThresholdAlert}
            isNewlySubmitted={isNewLabAlert}
            onDismiss={
              activeLabThresholdAlert.panelId
                ? () =>
                    dismissLabThresholdAlert(activeLabThresholdAlert.panelId!)
                : undefined
            }
          />
        </div>
      )}

      {/* Monthly Blood Work Input Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 space-y-4 rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--rc-primary)]/40 bg-[var(--rc-primary-tint)] p-3.5">
            <div className="space-y-0.5">
              <p className="text-[14px] font-semibold text-[var(--rc-ink)]">
                Upload Bilan PDF or Photo (AI Auto-Fill)
              </p>
              <p className="text-[12px] text-[var(--rc-body-muted)]">
                Auto-fills Creatinine, BUN, Potassium, Phosphorus, Calcium, Hemoglobin, Albumin, HbA1c, and eGFR.
              </p>
            </div>
            <input
              ref={bilanInputRef}
              type="file"
              accept="application/pdf,image/*"
              onChange={handleBilanFileChange}
              className="sr-only"
            />
            <button
              type="button"
              disabled={extractingBilan}
              onClick={() => bilanInputRef.current?.click()}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[10px] bg-[var(--rc-primary)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] disabled:opacity-60"
            >
              {extractingBilan ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileUp className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {extractingBilan ? 'Reading Bilan...' : 'Upload Bilan PDF / Photo'}
              </span>
            </button>
          </div>

          {bilanNotice && (
            <p
              role="status"
              className="rounded-[10px] border border-[var(--rc-status-safe)] bg-[var(--rc-status-safe-bg)] px-3 py-2 text-[13px] font-medium text-[var(--rc-status-safe)]"
            >
              {bilanNotice}
            </p>
          )}
          {bilanError && (
            <p
              role="alert"
              className="rounded-[10px] border border-[var(--rc-status-alert)] bg-[var(--rc-status-alert-bg)] px-3 py-2 text-[13px] font-medium text-[var(--rc-status-alert)]"
            >
              {bilanError}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label
                htmlFor="lab-date"
                className="block text-[13px] font-semibold text-[var(--rc-ink)]"
              >
                Draw Date
              </label>
              <input
                id="lab-date"
                type="date"
                value={recordedDate}
                onChange={(e) => {
                  setRecordedDate(e.target.value);
                  setFormError(null);
                }}
                className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[14px] text-[var(--rc-ink)]"
              />
            </div>

            <div>
              <label
                htmlFor="lab-creatinine"
                className="block text-[13px] font-semibold text-[var(--rc-ink)]"
              >
                Creatinine (mg/dL)
              </label>
              <input
                id="lab-creatinine"
                type="number"
                step="0.1"
                min="0.1"
                value={creatinineInput}
                onChange={(e) => {
                  setCreatinineInput(e.target.value);
                  setFormError(null);
                }}
                placeholder="e.g. 8.3"
                className={`tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border bg-[var(--rc-canvas)] px-3 py-2 text-[14px] text-[var(--rc-ink)] ${
                  draftBreaches.creatinineMgDl
                    ? 'border-[var(--rc-status-alert)]'
                    : 'border-[var(--rc-border-strong)]'
                }`}
              />
              <p
                className={`tabular-nums-strict mt-1 text-[12px] ${
                  draftBreaches.creatinineMgDl
                    ? 'font-semibold text-[var(--rc-status-alert)]'
                    : 'text-[var(--rc-text-subtle)]'
                }`}
              >
                {draftBreaches.creatinineMgDl
                  ? draftBreaches.creatinineMgDl.deltaLabel
                  : `Safe: ${safeRanges.creatinineMgDl.rangeLabel}`}
              </p>
            </div>

            <div>
              <label
                htmlFor="lab-bun"
                className="block text-[13px] font-semibold text-[var(--rc-ink)]"
              >
                BUN (mg/dL)
              </label>
              <input
                id="lab-bun"
                type="number"
                step="1"
                min="1"
                value={bunInput}
                onChange={(e) => {
                  setBunInput(e.target.value);
                  setFormError(null);
                }}
                placeholder="e.g. 54"
                className={`tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border bg-[var(--rc-canvas)] px-3 py-2 text-[14px] text-[var(--rc-ink)] ${
                  draftBreaches.bunMgDl
                    ? 'border-[var(--rc-status-alert)]'
                    : 'border-[var(--rc-border-strong)]'
                }`}
              />
              <p
                className={`tabular-nums-strict mt-1 text-[12px] ${
                  draftBreaches.bunMgDl
                    ? 'font-semibold text-[var(--rc-status-alert)]'
                    : 'text-[var(--rc-text-subtle)]'
                }`}
              >
                {draftBreaches.bunMgDl
                  ? draftBreaches.bunMgDl.deltaLabel
                  : `Safe: ${safeRanges.bunMgDl.rangeLabel}`}
              </p>
            </div>

            <div>
              <label
                htmlFor="lab-potassium"
                className="block text-[13px] font-semibold text-[var(--rc-ink)]"
              >
                Potassium (mEq/L)
              </label>
              <input
                id="lab-potassium"
                type="number"
                step="0.1"
                min="1.0"
                value={potassiumInput}
                onChange={(e) => {
                  setPotassiumInput(e.target.value);
                  setFormError(null);
                }}
                placeholder="e.g. 4.9"
                className={`tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border bg-[var(--rc-canvas)] px-3 py-2 text-[14px] text-[var(--rc-ink)] ${
                  draftBreaches.potassiumMeqL
                    ? 'border-[var(--rc-status-alert)]'
                    : 'border-[var(--rc-border-strong)]'
                }`}
              />
              <p
                className={`tabular-nums-strict mt-1 text-[12px] ${
                  draftBreaches.potassiumMeqL
                    ? 'font-semibold text-[var(--rc-status-alert)]'
                    : 'text-[var(--rc-text-subtle)]'
                }`}
              >
                {draftBreaches.potassiumMeqL
                  ? draftBreaches.potassiumMeqL.deltaLabel
                  : `Safe: ${safeRanges.potassiumMeqL.rangeLabel}`}
              </p>
            </div>

            <div>
              <label
                htmlFor="lab-phosphorus"
                className="block text-[13px] font-semibold text-[var(--rc-ink)]"
              >
                Phosphorus (mg/dL)
              </label>
              <input
                id="lab-phosphorus"
                type="number"
                step="0.1"
                min="0.5"
                value={phosphorusInput}
                onChange={(e) => {
                  setPhosphorusInput(e.target.value);
                  setFormError(null);
                }}
                placeholder="e.g. 5.2"
                className={`tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[10px] border bg-[var(--rc-canvas)] px-3 py-2 text-[14px] text-[var(--rc-ink)] ${
                  draftBreaches.phosphorusMgDl
                    ? 'border-[var(--rc-status-alert)]'
                    : 'border-[var(--rc-border-strong)]'
                }`}
              />
              <p
                className={`tabular-nums-strict mt-1 text-[12px] ${
                  draftBreaches.phosphorusMgDl
                    ? 'font-semibold text-[var(--rc-status-alert)]'
                    : 'text-[var(--rc-text-subtle)]'
                }`}
              >
                {draftBreaches.phosphorusMgDl
                  ? draftBreaches.phosphorusMgDl.deltaLabel
                  : `Safe: ${safeRanges.phosphorusMgDl.rangeLabel}`}
              </p>
            </div>
          </div>

          {activeDraftBreachList.length > 0 && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-[10px] border border-[var(--rc-status-alert)] bg-[var(--rc-status-alert-bg)] px-3.5 py-2.5 text-[13px] text-[var(--rc-ink)]"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--rc-status-alert)]"
                aria-hidden="true"
              />
              <span>
                <strong className="font-semibold text-[var(--rc-status-alert)]">
                  Live threshold alert:
                </strong>{' '}
                {activeDraftBreachList
                  .map(
                    (b) =>
                      `${b.shortLabel} (${b.value.toFixed(b.decimals)} ${b.unit}, ${b.deltaLabel})`,
                  )
                  .join(' · ')}
              </span>
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="lab-note"
                className="block text-[13px] font-semibold text-[var(--rc-ink)]"
              >
                Clinic / Draw Note (optional)
              </label>
              <input
                id="lab-note"
                type="text"
                value={labNote}
                onChange={(e) => setLabNote(e.target.value)}
                placeholder="e.g., Pre-HD monthly blood draw or outpatient BMP"
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[14px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)]"
              />
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2 text-[14px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)]"
            >
              Save Lab Panel
            </button>
          </div>

          {formError && (
            <p
              role="alert"
              className="text-[14px] font-semibold text-[var(--rc-status-alert)]"
            >
              {formError}
            </p>
          )}
        </form>
      )}

      {/* Latest 4-Marker Summary Strip */}
      {latestAndPrior.latest && (
        <dl className="mt-5 grid grid-cols-1 gap-4 border-b border-[var(--rc-divider-soft)] pb-5 sm:grid-cols-2 lg:grid-cols-4">
          {MARKER_CONFIGS.map((config) => {
            const latestVal = latestAndPrior.latest![config.key];
            const priorVal = latestAndPrior.prior
              ? latestAndPrior.prior[config.key]
              : null;
            const delta = priorVal !== null ? latestVal - priorVal : null;
            const evaluated = config.evaluate(
              latestVal,
              activeProfile.modality,
              delta,
            );

            return (
              <div
                key={config.key}
                className="space-y-1.5 rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[13px] font-semibold text-[var(--rc-ink)]">
                    {config.shortLabel}
                  </dt>
                  <StatusIndicator
                    status={evaluated.status}
                    label={evaluated.statusText}
                  />
                </div>

                <dd className="tabular-nums-strict text-[24px] font-semibold leading-none text-[var(--rc-ink)]">
                  {latestVal.toFixed(config.decimals)}{' '}
                  <span className="text-[13px] font-normal text-[var(--rc-body-muted)]">
                    {config.unit}
                  </span>
                </dd>

                <p className="tabular-nums-strict text-[12px] text-[var(--rc-body-muted)]">
                  {delta !== null
                    ? `${delta >= 0 ? '+' : ''}${delta.toFixed(config.decimals)} ${config.unit} vs. ${latestAndPrior.prior!.monthLabel}`
                    : `Recorded ${latestAndPrior.latest!.monthLabel}`}
                  {' · '}
                  {config.referenceRangeText(activeProfile.modality)}
                </p>
              </div>
            );
          })}
        </dl>
      )}

      {/* Marker Chart Filter Switch */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-[17px] font-semibold text-[var(--rc-ink)]">
          Historical Lab Trends ({activeProfileMonthlyLabs.length} panels)
        </h3>

        <div
          role="group"
          aria-label="Filter lab marker charts"
          className="no-print inline-flex flex-wrap rounded-[12px] bg-[var(--rc-surface-subtle)] p-1"
        >
          {(
            [
              { id: 'all', label: 'All 4 Markers' },
              { id: 'creatinineMgDl', label: 'Creatinine' },
              { id: 'bunMgDl', label: 'BUN' },
              { id: 'potassiumMeqL', label: 'Potassium' },
              { id: 'phosphorusMgDl', label: 'Phosphorus' },
            ] as { id: LabChartFilter; label: string }[]
          ).map((tab) => {
            const active = chartFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setChartFilter(tab.id)}
                aria-pressed={active}
                className={`min-h-[40px] whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] font-semibold transition-colors ${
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

      {/* Historical Recharts Line Charts Grid */}
      {activeProfileMonthlyLabs.length === 0 ? (
        <p className="mt-4 text-[15px] text-[var(--rc-body-muted)]">
          No monthly lab panels logged yet. Click &ldquo;Log Monthly Labs&rdquo; above to add your first panel.
        </p>
      ) : (
        <div
          className={`mt-4 grid grid-cols-1 gap-5 ${
            chartFilter === 'all' ? 'lg:grid-cols-2' : ''
          }`}
        >
          {visibleCharts.map((config) => {
            const values = activeProfileMonthlyLabs.map((d) => d[config.key]);
            const minVal = Math.min(
              ...values,
              config.referenceLine ?? values[0],
            );
            const maxVal = Math.max(
              ...values,
              config.referenceLine ?? values[0],
            );
            const padding = config.key === 'bunMgDl' ? 8 : 0.6;
            const domainMin = Math.max(
              0,
              Number((minVal - padding).toFixed(1)),
            );
            const domainMax = Number((maxVal + padding).toFixed(1));

            return (
              <div
                key={config.key}
                className="space-y-3 rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] p-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-[16px] font-semibold text-[var(--rc-ink)]">
                    {config.label} ({config.unit})
                  </h4>
                  <span className="text-[12px] text-[var(--rc-body-muted)]">
                    {config.referenceRangeText(activeProfile.modality)}
                  </span>
                </div>

                <div className="h-[210px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={activeProfileMonthlyLabs}
                      margin={{ top: 10, right: 14, left: -6, bottom: 2 }}
                    >
                      <CartesianGrid
                        stroke="var(--rc-divider-soft)"
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="monthLabel"
                        tick={{ fill: 'var(--rc-body-muted)', fontSize: 12 }}
                        axisLine={{ stroke: 'var(--rc-hairline)' }}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[domainMin, domainMax]}
                        tick={{ fill: 'var(--rc-body-muted)', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                        width={42}
                        tickFormatter={(val: number) =>
                          val.toFixed(config.decimals)
                        }
                      />
                      <Tooltip content={<LabChartTooltip config={config} />} />
                      {config.referenceLine !== undefined && (
                        <ReferenceLine
                          y={config.referenceLine}
                          stroke="var(--rc-status-caution)"
                          strokeDasharray="4 4"
                          label={{
                            value: config.referenceLabel,
                            position: 'insideTopRight',
                            fill: 'var(--rc-status-caution)',
                            fontSize: 11,
                          }}
                        />
                      )}
                      <Line
                        type="monotone"
                        dataKey={config.key}
                        name={config.shortLabel}
                        stroke={config.strokeColor}
                        strokeWidth={2.5}
                        dot={(dotProps) => {
                          const { cx, cy, payload, index } = dotProps as {
                            cx?: number;
                            cy?: number;
                            payload?: MonthlyLabPanelEntry;
                            index?: number;
                          };
                          if (cx === undefined || cy === undefined || !payload) {
                            return <g key={`empty-${index ?? 0}`} />;
                          }
                          const breach = evaluateSingleLabValue(
                            config.key,
                            payload[config.key],
                            activeProfile.modality,
                          );
                          const fill = breach
                            ? breach.severity === 'critical'
                              ? 'var(--rc-status-alert)'
                              : 'var(--rc-status-caution)'
                            : config.strokeColor;
                          return (
                            <circle
                              key={`dot-${payload.id}-${config.key}`}
                              cx={cx}
                              cy={cy}
                              r={breach ? 5.5 : 4}
                              fill={fill}
                              stroke="var(--rc-canvas)"
                              strokeWidth={2}
                            />
                          );
                        }}
                        activeDot={{ r: 6, fill: config.strokeColor }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Recorded Monthly Panels List */}
      {reversedHistory.length > 0 && (
        <div className="mt-6 border-t border-[var(--rc-divider-soft)] pt-5">
          <h3 className="text-[16px] font-semibold text-[var(--rc-ink)]">
            Recorded Monthly Lab Panels
          </h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--rc-divider-soft)] text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
                  <th className="py-2 pr-4">Draw Date</th>
                  <th className="py-2 pr-4">Creatinine</th>
                  <th className="py-2 pr-4">BUN</th>
                  <th className="py-2 pr-4">Potassium</th>
                  <th className="py-2 pr-4">Phosphorus</th>
                  <th className="py-2 pr-4">Note</th>
                  <th className="no-print py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--rc-divider-soft)] text-[14px]">
                {reversedHistory.map((row) => {
                  const crBreach = evaluateSingleLabValue(
                    'creatinineMgDl',
                    row.creatinineMgDl,
                    activeProfile.modality,
                  );
                  const bunBreach = evaluateSingleLabValue(
                    'bunMgDl',
                    row.bunMgDl,
                    activeProfile.modality,
                  );
                  const kBreach = evaluateSingleLabValue(
                    'potassiumMeqL',
                    row.potassiumMeqL,
                    activeProfile.modality,
                  );
                  const pBreach = evaluateSingleLabValue(
                    'phosphorusMgDl',
                    row.phosphorusMgDl,
                    activeProfile.modality,
                  );

                  return (
                    <tr key={row.id}>
                      <td className="tabular-nums-strict py-2.5 pr-4 font-semibold text-[var(--rc-ink)]">
                        {row.recordedDate}
                      </td>
                      <td
                        className={`tabular-nums-strict py-2.5 pr-4 ${
                          crBreach
                            ? 'font-semibold text-[var(--rc-status-alert)]'
                            : 'text-[var(--rc-body)]'
                        }`}
                      >
                        {row.creatinineMgDl.toFixed(1)} mg/dL
                        {crBreach && ` (${crBreach.direction === 'high' ? 'High' : 'Low'})`}
                      </td>
                      <td
                        className={`tabular-nums-strict py-2.5 pr-4 ${
                          bunBreach
                            ? 'font-semibold text-[var(--rc-status-alert)]'
                            : 'text-[var(--rc-body)]'
                        }`}
                      >
                        {row.bunMgDl} mg/dL
                        {bunBreach && ` (${bunBreach.direction === 'high' ? 'High' : 'Low'})`}
                      </td>
                      <td
                        className={`tabular-nums-strict py-2.5 pr-4 ${
                          kBreach
                            ? 'font-semibold text-[var(--rc-status-alert)]'
                            : 'text-[var(--rc-body)]'
                        }`}
                      >
                        {row.potassiumMeqL.toFixed(1)} mEq/L
                        {kBreach && ` (${kBreach.direction === 'high' ? 'High' : 'Low'})`}
                      </td>
                      <td
                        className={`tabular-nums-strict py-2.5 pr-4 ${
                          pBreach
                            ? 'font-semibold text-[var(--rc-status-alert)]'
                            : 'text-[var(--rc-body)]'
                        }`}
                      >
                        {row.phosphorusMgDl.toFixed(1)} mg/dL
                        {pBreach && ` (${pBreach.direction === 'high' ? 'High' : 'Low'})`}
                      </td>
                      <td className="py-2.5 pr-4 text-[var(--rc-body-muted)]">
                        <p>{row.labNote || '—'}</p>
                        {(row.calciumMgDl !== undefined ||
                          row.hemoglobinGDl !== undefined ||
                          row.albuminGDl !== undefined ||
                          row.hba1cPct !== undefined ||
                          row.egfr) && (
                          <p className="tabular-nums-strict mt-0.5 text-[12px] text-[var(--rc-text-subtle)]">
                            {[
                              row.calciumMgDl !== undefined
                                ? `Ca ${row.calciumMgDl.toFixed(1)}`
                                : null,
                              row.hemoglobinGDl !== undefined
                                ? `Hb ${row.hemoglobinGDl.toFixed(1)}`
                                : null,
                              row.albuminGDl !== undefined
                                ? `Alb ${row.albuminGDl.toFixed(1)}`
                                : null,
                              row.hba1cPct !== undefined
                                ? `HbA1c ${row.hba1cPct.toFixed(1)}%`
                                : null,
                              row.egfr ? `eGFR ${row.egfr}` : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                      </td>
                      <td className="no-print py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => removeMonthlyLabEntry(row.id)}
                          aria-label={`Remove lab draw from ${row.recordedDate}`}
                          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[8px] text-[var(--rc-body-muted)] transition-colors hover:bg-[var(--rc-status-alert-bg)] hover:text-[var(--rc-status-alert)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
