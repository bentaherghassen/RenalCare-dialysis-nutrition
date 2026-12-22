import React from 'react';
import { Check, Pencil, Trash2 } from 'lucide-react';
import { PatientProfile } from '../../domain/types';
import { RENAL_COPY } from '../../../../data/renalCopy';
import { ModalityBadge } from '../../../../shared/components/ModalityBadge';

interface ProfileSelectorCardProps {
  profile: PatientProfile;
  isActive: boolean;
  onSelect: (profileId: string) => void;
  onEdit?: (profile: PatientProfile) => void;
  onDelete?: (profileId: string) => Promise<void> | void;
  busy?: boolean;
  actionLabel?: string;
}

export const ProfileSelectorCard: React.FC<ProfileSelectorCardProps> = ({
  profile,
  isActive,
  onSelect,
  onEdit,
  onDelete,
  busy = false,
  actionLabel,
}) => {
  const defaultTargets =
    profile.targetsByCadence[profile.defaultCadence] ??
    Object.values(profile.targetsByCadence)[0];

  const isAccountProfile = Boolean(profile.accountId);

  return (
    <article
      className={`rounded-[16px] bg-[var(--rc-surface-elevated)] p-6 transition-colors ${
        isActive
          ? 'border-2 border-[var(--rc-primary)] shadow-[var(--rc-shadow-card)]'
          : 'border border-[var(--rc-hairline)] shadow-[var(--rc-shadow-card)]'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
            {isAccountProfile ? 'Saved Account Profile' : 'Personal Care Profile'}
            {profile.dryWeightKg !== null ? ` · Dry Weight ${profile.dryWeightKg.toFixed(1)} kg` : ''}
          </p>
          <h2 className="mt-0.5 text-[18px] font-semibold leading-[1.35] tracking-[-0.01em] text-[var(--rc-ink)]">
            {profile.displayName}
          </h2>
          <p className="mt-1 text-[14px] text-[var(--rc-body-muted)]">
            {profile.regimenSummary}
          </p>
        </div>
        <ModalityBadge modality={profile.modality} label={profile.modalityLabel} />
      </div>

      {defaultTargets && (
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[var(--rc-divider-soft)] pt-4 sm:grid-cols-5">
          {Object.values(defaultTargets).map((target) => (
            <div key={target.key}>
              <dt className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
                {target.label}
              </dt>
              <dd className="tabular-nums-strict mt-0.5 text-[16px] font-semibold text-[var(--rc-ink)]">
                {target.dailyLimit.toLocaleString()} {target.unit}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <p className="mt-4 border-t border-[var(--rc-divider-soft)] pt-4 text-[14px] leading-[1.45] text-[var(--rc-body-muted)]">
        {profile.clinicianNote}
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
        <span className="text-[14px] text-[var(--rc-text-subtle)]">
          {profile.careTeamContact}
        </span>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAccountProfile && onEdit && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onEdit(profile)}
              aria-label={`Edit ${profile.displayName}`}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2 text-[14px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)] disabled:opacity-50"
            >
              <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Edit Profile</span>
            </button>
          )}

          {isAccountProfile && onDelete && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onDelete(profile.id)}
              aria-label={`Remove ${profile.displayName}`}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[12px] border border-[var(--rc-hairline)] px-3.5 py-2 text-[14px] font-semibold text-[var(--rc-body-muted)] transition-colors hover:border-[var(--rc-status-alert)] hover:bg-[var(--rc-status-alert-bg)] hover:text-[var(--rc-status-alert)] disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Remove</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onSelect(profile.id)}
            className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] px-5 py-2.5 text-[16px] font-semibold transition-colors ${
              isActive
                ? 'border border-[var(--rc-primary)] bg-[var(--rc-primary-tint)] text-[var(--rc-primary)]'
                : 'bg-[var(--rc-primary)] text-[var(--rc-on-primary)] hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)]'
            }`}
          >
            {isActive && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
            <span>
              {actionLabel ??
                (isActive
                  ? RENAL_COPY.profilePage.activeLabel
                  : RENAL_COPY.profilePage.switchAction)}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
};

