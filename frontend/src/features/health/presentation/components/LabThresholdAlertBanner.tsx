import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  FilePlus2,
  Phone,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { sanitizeTelHref } from '../../../../shared/utils/safeUrl';
import { LabPanelThresholdEvaluation } from '../../domain/labThresholds';

interface LabThresholdAlertBannerProps {
  evaluation: LabPanelThresholdEvaluation;
  isNewlySubmitted?: boolean;
  onDismiss?: () => void;
  onReviewLabs?: () => void;
}

export const LabThresholdAlertBanner: React.FC<LabThresholdAlertBannerProps> = ({
  evaluation,
  isNewlySubmitted = false,
  onDismiss,
  onReviewLabs,
}) => {
  const {
    activeProfile,
    activeProfileQuickContacts,
    addClinicalNote,
  } = useCareContext();

  const [noteAdded, setNoteAdded] = useState(false);

  if (!evaluation.hasBreach) return null;

  const isCritical = evaluation.hasCritical;
  const clinicTelHref = sanitizeTelHref(
    activeProfileQuickContacts.nephrologistPhone,
  );

  const handleLogDoctorQuestion = () => {
    const summaryParts = evaluation.breaches.map(
      (b) =>
        `${b.shortLabel} ${b.value.toFixed(b.decimals)} ${b.unit} (safe ${b.safeRangeLabel})`,
    );
    addClinicalNote({
      category: 'Question for Nephrologist',
      content: `Lab threshold breach on ${evaluation.recordedDate}: ${summaryParts.join('; ')}. Ask care team if medication, binder, or dietary targets should be adjusted.`,
    });
    setNoteAdded(true);
  };

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`rounded-[16px] border p-4 sm:p-5 ${
        isCritical
          ? 'border-[var(--rc-status-alert)] bg-[var(--rc-status-alert-bg)] text-[var(--rc-ink)]'
          : 'border-[var(--rc-status-caution)] bg-[var(--rc-status-caution-bg)] text-[var(--rc-ink)]'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          {isCritical ? (
            <ShieldAlert
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--rc-status-alert)]"
              aria-hidden="true"
            />
          ) : (
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--rc-status-caution)]"
              aria-hidden="true"
            />
          )}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-[12px] font-semibold tracking-[0.02em] ${
                  isCritical
                    ? 'text-[var(--rc-status-alert)]'
                    : 'text-[var(--rc-status-caution)]'
                }`}
              >
                {isCritical ? 'Critical Lab Threshold Breach' : 'Lab Threshold Breach Notice'}
              </span>
              <span aria-hidden="true" className="text-[var(--rc-text-subtle)]">
                ·
              </span>
              <span className="tabular-nums-strict text-[13px] font-semibold text-[var(--rc-body-muted)]">
                {evaluation.monthLabel} ({evaluation.recordedDate}) ·{' '}
                {activeProfile.modality} Plan
              </span>
            </div>

            <h3 className="text-[17px] font-semibold leading-[1.35] text-[var(--rc-ink)]">
              {isNewlySubmitted
                ? `Newly logged lab values exceed ${activeProfile.modality} safe ranges`
                : `${evaluation.breaches.length} lab ${evaluation.breaches.length === 1 ? 'marker exceeds' : 'markers exceed'} prescribed ${activeProfile.modality} safe ranges`}
            </h3>
          </div>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Acknowledge threshold alert"
            className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-[10px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] text-[var(--rc-body-muted)] transition-colors hover:text-[var(--rc-ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Breached markers list */}
      <ul className="mt-3.5 divide-y divide-[var(--rc-divider-soft)] rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)]">
        {evaluation.breaches.map((breach) => {
          const itemCritical = breach.severity === 'critical';
          return (
            <li key={breach.markerKey} className="space-y-1 p-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-[15px] font-semibold text-[var(--rc-ink)]">
                  {breach.markerLabel}:{' '}
                  <span
                    className={`tabular-nums-strict ${
                      itemCritical
                        ? 'text-[var(--rc-status-alert)]'
                        : 'text-[var(--rc-status-caution)]'
                    }`}
                  >
                    {breach.value.toFixed(breach.decimals)} {breach.unit}
                  </span>
                </span>
                <span
                  className={`tabular-nums-strict text-[13px] font-semibold ${
                    itemCritical
                      ? 'text-[var(--rc-status-alert)]'
                      : 'text-[var(--rc-status-caution)]'
                  }`}
                >
                  {breach.deltaLabel} · Safe: {breach.safeRangeLabel}
                </span>
              </div>
              <p className="text-[14px] leading-[1.45] text-[var(--rc-body-muted)]">
                {breach.recommendedAction}
              </p>
            </li>
          );
        })}
      </ul>

      {/* Action bar */}
      <div className="no-print mt-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleLogDoctorQuestion}
            disabled={noteAdded}
            className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[10px] border px-3.5 py-1.5 text-[14px] font-semibold transition-colors ${
              noteAdded
                ? 'border-[var(--rc-status-safe)] bg-[var(--rc-status-safe-bg)] text-[var(--rc-status-safe)]'
                : 'border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]'
            }`}
          >
            {noteAdded ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <FilePlus2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{noteAdded ? 'Added to Visit Questions' : 'Flag for Nephrologist Note'}</span>
          </button>

          {clinicTelHref && (
            <a
              href={clinicTelHref}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-1.5 text-[14px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)]"
            >
              <Phone className="h-4 w-4 shrink-0 text-[var(--rc-primary)]" aria-hidden="true" />
              <span>Call {activeProfileQuickContacts.nephrologistName.split(',')[0]}</span>
            </a>
          )}
        </div>

        {onReviewLabs && (
          <button
            type="button"
            onClick={onReviewLabs}
            className="inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap rounded-[10px] bg-[var(--rc-primary)] px-4 py-1.5 text-[14px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)]"
          >
            Review Lab Trends
          </button>
        )}
      </div>
    </div>
  );
};
