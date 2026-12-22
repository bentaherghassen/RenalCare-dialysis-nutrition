import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Pencil,
  Phone,
  PhoneCall,
  ShieldAlert,
  Stethoscope,
  X,
} from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { sanitizeTelHref } from '../../../../shared/utils/safeUrl';

export const QuickContact: React.FC = () => {
  const {
    activeProfile,
    activeProfileQuickContacts,
    updateQuickContacts,
    t,
  } = useCareContext();

  const [isEditing, setIsEditing] = useState(false);
  const [nephrologistName, setNephrologistName] = useState(
    activeProfileQuickContacts.nephrologistName,
  );
  const [nephrologistClinic, setNephrologistClinic] = useState(
    activeProfileQuickContacts.nephrologistClinic,
  );
  const [nephrologistPhone, setNephrologistPhone] = useState(
    activeProfileQuickContacts.nephrologistPhone,
  );
  const [nephrologistHours, setNephrologistHours] = useState(
    activeProfileQuickContacts.nephrologistHours ?? '',
  );
  const [emergencyContactName, setEmergencyContactName] = useState(
    activeProfileQuickContacts.emergencyContactName,
  );
  const [emergencyRelationship, setEmergencyRelationship] = useState(
    activeProfileQuickContacts.emergencyRelationship,
  );
  const [emergencyPhone, setEmergencyPhone] = useState(
    activeProfileQuickContacts.emergencyPhone,
  );

  const [formError, setFormError] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'nephro' | 'emergency' | null>(null);

  useEffect(() => {
    setNephrologistName(activeProfileQuickContacts.nephrologistName);
    setNephrologistClinic(activeProfileQuickContacts.nephrologistClinic);
    setNephrologistPhone(activeProfileQuickContacts.nephrologistPhone);
    setNephrologistHours(activeProfileQuickContacts.nephrologistHours ?? '');
    setEmergencyContactName(activeProfileQuickContacts.emergencyContactName);
    setEmergencyRelationship(activeProfileQuickContacts.emergencyRelationship);
    setEmergencyPhone(activeProfileQuickContacts.emergencyPhone);
    setIsEditing(false);
    setFormError(null);
  }, [activeProfile.id, activeProfileQuickContacts]);

  const nephroTelHref = sanitizeTelHref(
    activeProfileQuickContacts.nephrologistPhone,
  );
  const emergencyTelHref = sanitizeTelHref(
    activeProfileQuickContacts.emergencyPhone,
  );

  const handleCopyNumber = async (
    which: 'nephro' | 'emergency',
    phone: string,
  ) => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedKey(which);
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === which ? null : curr));
      }, 2000);
    } catch {
      // Clipboard access optional
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    const nephroDigits = nephrologistPhone.replace(/\D/g, '');
    const emergencyDigits = emergencyPhone.replace(/\D/g, '');

    if (!nephrologistName.trim() || !emergencyContactName.trim()) {
      setFormError('Enter both a nephrologist name and an emergency contact name.');
      return;
    }

    if (nephroDigits.length < 7 || emergencyDigits.length < 7) {
      setFormError(
        'Enter valid phone numbers (at least 7 digits) for both contacts.',
      );
      return;
    }

    updateQuickContacts({
      nephrologistName: nephrologistName.trim(),
      nephrologistClinic:
        nephrologistClinic.trim() || 'Nephrology Care Office',
      nephrologistPhone: nephrologistPhone.trim(),
      nephrologistHours: nephrologistHours.trim() || undefined,
      emergencyContactName: emergencyContactName.trim(),
      emergencyRelationship: emergencyRelationship.trim() || 'Emergency Contact',
      emergencyPhone: emergencyPhone.trim(),
    });

    setFormError(null);
    setIsEditing(false);
    setSaveFeedback(
      `Saved care and emergency contacts for ${activeProfile.displayName}.`,
    );
    window.setTimeout(() => setSaveFeedback(null), 3500);
  };

  return (
    <section
      aria-label="Quick contact for nephrologist office and emergency contact"
      className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--rc-divider-soft)] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <PhoneCall
              className="h-5 w-5 shrink-0 text-[var(--rc-primary)]"
              aria-hidden="true"
            />
            <h2 className="text-[20px] font-semibold leading-[1.3] tracking-[-0.015em] text-[var(--rc-ink)]">
              {t.dashboard.quickContactTitle}
            </h2>
          </div>
          <p className="text-[14px] text-[var(--rc-body-muted)]">
            {t.dashboard.quickContactSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsEditing((prev) => !prev);
            setFormError(null);
          }}
          aria-expanded={isEditing}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)]"
        >
          {isEditing ? (
            <>
              <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Cancel</span>
            </>
          ) : (
            <>
              <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Edit Contacts</span>
            </>
          )}
        </button>
      </div>

      {saveFeedback && (
        <p
          role="status"
          className="mt-3 flex items-center gap-1.5 text-[14px] font-semibold text-[var(--rc-status-safe)]"
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{saveFeedback}</span>
        </p>
      )}

      {isEditing ? (
        <form onSubmit={handleSave} className="mt-4 space-y-5">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Nephrologist Edit Column */}
            <div className="space-y-3 rounded-[12px] bg-[var(--rc-surface-subtle)] p-4">
              <div className="flex items-center gap-2 text-[15px] font-semibold text-[var(--rc-ink)]">
                <Stethoscope
                  className="h-4 w-4 shrink-0 text-[var(--rc-primary)]"
                  aria-hidden="true"
                />
                <span>Nephrologist Office</span>
              </div>

              <div>
                <label
                  htmlFor="qc-nephro-name"
                  className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                >
                  Nephrologist / On-Call Team
                </label>
                <input
                  id="qc-nephro-name"
                  type="text"
                  value={nephrologistName}
                  onChange={(e) => {
                    setNephrologistName(e.target.value);
                    setFormError(null);
                  }}
                  className="mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[15px] text-[var(--rc-ink)]"
                />
              </div>

              <div>
                <label
                  htmlFor="qc-nephro-clinic"
                  className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                >
                  Clinic / Dialysis Unit
                </label>
                <input
                  id="qc-nephro-clinic"
                  type="text"
                  value={nephrologistClinic}
                  onChange={(e) => setNephrologistClinic(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[15px] text-[var(--rc-ink)]"
                />
              </div>

              <div>
                <label
                  htmlFor="qc-nephro-phone"
                  className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                >
                  Office Phone Number
                </label>
                <input
                  id="qc-nephro-phone"
                  type="tel"
                  value={nephrologistPhone}
                  onChange={(e) => {
                    setNephrologistPhone(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="(555) 234-8910"
                  className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[15px] text-[var(--rc-ink)]"
                />
              </div>

              <div>
                <label
                  htmlFor="qc-nephro-hours"
                  className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                >
                  Office Hours / Note (optional)
                </label>
                <input
                  id="qc-nephro-hours"
                  type="text"
                  value={nephrologistHours}
                  onChange={(e) => setNephrologistHours(e.target.value)}
                  placeholder="Mon–Fri 08:00 AM – 05:00 PM"
                  className="mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[15px] text-[var(--rc-ink)]"
                />
              </div>
            </div>

            {/* Emergency Contact Edit Column */}
            <div className="space-y-3 rounded-[12px] bg-[var(--rc-surface-subtle)] p-4">
              <div className="flex items-center gap-2 text-[15px] font-semibold text-[var(--rc-ink)]">
                <ShieldAlert
                  className="h-4 w-4 shrink-0 text-[var(--rc-status-alert)]"
                  aria-hidden="true"
                />
                <span>Emergency Contact</span>
              </div>

              <div>
                <label
                  htmlFor="qc-emergency-name"
                  className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                >
                  Full Name
                </label>
                <input
                  id="qc-emergency-name"
                  type="text"
                  value={emergencyContactName}
                  onChange={(e) => {
                    setEmergencyContactName(e.target.value);
                    setFormError(null);
                  }}
                  className="mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[15px] text-[var(--rc-ink)]"
                />
              </div>

              <div>
                <label
                  htmlFor="qc-emergency-rel"
                  className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                >
                  Relationship
                </label>
                <input
                  id="qc-emergency-rel"
                  type="text"
                  value={emergencyRelationship}
                  onChange={(e) => setEmergencyRelationship(e.target.value)}
                  placeholder="Spouse, Sibling, Caregiver"
                  className="mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[15px] text-[var(--rc-ink)]"
                />
              </div>

              <div>
                <label
                  htmlFor="qc-emergency-phone"
                  className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                >
                  Mobile / Direct Phone Number
                </label>
                <input
                  id="qc-emergency-phone"
                  type="tel"
                  value={emergencyPhone}
                  onChange={(e) => {
                    setEmergencyPhone(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="(555) 891-4420"
                  className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[15px] text-[var(--rc-ink)]"
                />
              </div>
            </div>
          </div>

          {formError && (
            <p
              role="alert"
              className="text-[14px] font-semibold text-[var(--rc-status-alert)]"
            >
              {formError}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)]"
            >
              Save Contacts
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Nephrologist Office Display */}
            <div className="flex flex-col justify-between gap-4 rounded-[12px] bg-[var(--rc-surface-subtle)] p-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--rc-primary)]">
                  <Stethoscope className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Nephrologist Office</span>
                </div>
                <h3 className="text-[17px] font-semibold text-[var(--rc-ink)]">
                  {activeProfileQuickContacts.nephrologistName}
                </h3>
                <p className="text-[14px] text-[var(--rc-body-muted)]">
                  {activeProfileQuickContacts.nephrologistClinic}
                </p>
                {activeProfileQuickContacts.nephrologistHours && (
                  <p className="text-[13px] text-[var(--rc-text-subtle)]">
                    {activeProfileQuickContacts.nephrologistHours}
                  </p>
                )}
                <p className="tabular-nums-strict pt-1 text-[20px] font-semibold text-[var(--rc-ink)]">
                  {activeProfileQuickContacts.nephrologistPhone}
                </p>
              </div>

              <div className="no-print flex flex-wrap items-center gap-2">
                {nephroTelHref && (
                  <a
                    href={nephroTelHref}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-4 py-2 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)] sm:flex-none"
                  >
                    <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.dashboard.callNephrologist}</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyNumber(
                      'nephro',
                      activeProfileQuickContacts.nephrologistPhone,
                    )
                  }
                  aria-label="Copy nephrologist office phone number"
                  className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2 text-[14px] font-semibold text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
                >
                  {copiedKey === 'nephro' ? (
                    <>
                      <Check className="h-4 w-4 shrink-0 text-[var(--rc-status-safe)]" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Emergency Contact Display */}
            <div className="flex flex-col justify-between gap-4 rounded-[12px] bg-[var(--rc-surface-subtle)] p-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--rc-status-alert)]">
                  <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Emergency Contact</span>
                </div>
                <h3 className="text-[17px] font-semibold text-[var(--rc-ink)]">
                  {activeProfileQuickContacts.emergencyContactName}
                  <span className="font-normal text-[var(--rc-body-muted)]">
                    {' · '}
                    {activeProfileQuickContacts.emergencyRelationship}
                  </span>
                </h3>
                <p className="text-[14px] text-[var(--rc-body-muted)]">
                  Designated family / caregiver contact
                </p>
                <p className="tabular-nums-strict pt-1 text-[20px] font-semibold text-[var(--rc-ink)]">
                  {activeProfileQuickContacts.emergencyPhone}
                </p>
              </div>

              <div className="no-print flex flex-wrap items-center gap-2">
                {emergencyTelHref && (
                  <a
                    href={emergencyTelHref}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] border border-[var(--rc-status-alert)] bg-[var(--rc-status-alert-bg)] px-4 py-2 text-[15px] font-semibold text-[var(--rc-status-alert)] transition-colors hover:bg-[var(--rc-status-alert)] hover:text-white sm:flex-none"
                  >
                    <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.dashboard.callEmergency}</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyNumber(
                      'emergency',
                      activeProfileQuickContacts.emergencyPhone,
                    )
                  }
                  aria-label="Copy emergency contact phone number"
                  className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2 text-[14px] font-semibold text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
                >
                  {copiedKey === 'emergency' ? (
                    <>
                      <Check className="h-4 w-4 shrink-0 text-[var(--rc-status-safe)]" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--rc-divider-soft)] pt-3 text-[13px] text-[var(--rc-body-muted)]">
            <p>
              For severe chest pain, sudden shortness of breath, or uncontrolled vascular access bleeding, seek immediate emergency medical help.
            </p>
            <a
              href="tel:911"
              className="no-print inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] bg-[var(--rc-status-alert-bg)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-status-alert)] hover:bg-[var(--rc-status-alert)] hover:text-white"
            >
              <PhoneCall className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t.dashboard.dial911}</span>
            </a>
          </div>
        </>
      )}
    </section>
  );
};
