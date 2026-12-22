import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  CreditCard,
  FileDown,
  Plus,
  Receipt,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';
import {
  BillingInvoice,
  PaymentMethodKind,
  PaymentReceipt,
  SemanticStatus,
} from '../../../auth/domain/types';

type InvoiceFilter = 'all' | 'open' | 'paid';

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getInvoiceSemanticStatus(inv: BillingInvoice): {
  status: SemanticStatus;
  label: string;
} {
  if (inv.status === 'paid') return { status: 'safe', label: 'Paid in full' };
  if (inv.status === 'overdue') return { status: 'alert', label: 'Past due' };
  if (inv.status === 'partial') return { status: 'info', label: 'Partial paid' };
  return { status: 'caution', label: 'Balance due' };
}

function downloadReceiptPdf(
  receipt: PaymentReceipt,
  patientName: string,
  modalityLabel: string,
) {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('RenalCare — Payment Receipt', 48, 56);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`Patient: ${patientName} (${modalityLabel})`, 48, 82);
  doc.text(`Confirmation Code: ${receipt.confirmationCode}`, 48, 100);
  doc.text(`Date Settled: ${receipt.paidAtLabel}`, 48, 118);

  doc.setDrawColor(216, 222, 230);
  doc.line(48, 136, 564, 136);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Statement Reference', 48, 162);
  doc.text('Payment Method', 240, 162);
  doc.text('Amount Paid', 470, 162);

  doc.setFont('helvetica', 'normal');
  doc.text(receipt.invoiceNumber, 48, 184);
  doc.text(receipt.methodLabel, 240, 184);
  doc.text(formatUsd(receipt.amount), 470, 184);

  doc.setFontSize(9.5);
  doc.setTextColor(104, 115, 133);
  doc.text(
    'Demonstration billing receipt generated locally for RenalCare clinic portal testing.',
    48,
    236,
  );

  doc.save(`RenalCare_Receipt_${receipt.confirmationCode}.pdf`);
}

export const BillingPaymentSystem: React.FC = () => {
  const {
    activeProfile,
    activeProfileInvoices,
    activeProfilePaymentMethods,
    activeProfileReceipts,
    autopayEnabled,
    toggleAutopay,
    addPaymentMethod,
    setDefaultPaymentMethod,
    removePaymentMethod,
    payInvoice,
    isOffline,
  } = useCareContext();

  const [filter, setFilter] = useState<InvoiceFilter>('all');
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(null);

  const openInvoices = useMemo(
    () =>
      activeProfileInvoices.filter(
        (inv) => inv.patientResponsibility - inv.amountPaid > 0.009,
      ),
    [activeProfileInvoices],
  );

  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>(
    () => openInvoices[0]?.id ?? activeProfileInvoices[0]?.id ?? '',
  );
  const [paymentMode, setPaymentMode] = useState<'full' | 'custom'>('full');
  const [customAmount, setCustomAmount] = useState<string>('');
  const [selectedMethodId, setSelectedMethodId] = useState<string>(
    () =>
      activeProfilePaymentMethods.find((pm) => pm.isDefault)?.id ??
      activeProfilePaymentMethods[0]?.id ??
      '',
  );

  // Add payment method state
  const [showAddMethod, setShowAddMethod] = useState(false);
  const [newMethodType, setNewMethodType] = useState<PaymentMethodKind>('card');
  const [newMethodHolder, setNewMethodHolder] = useState('');
  const [newMethodNumber, setNewMethodNumber] = useState('');
  const [newMethodExpiry, setNewMethodExpiry] = useState('');
  const [methodError, setMethodError] = useState<string | null>(null);

  // Checkout feedback
  const [submitting, setSubmitting] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [latestReceipt, setLatestReceipt] = useState<PaymentReceipt | null>(null);

  // Sync selection when switching patient profiles or paying off an invoice
  useEffect(() => {
    const stillValid = openInvoices.some((inv) => inv.id === selectedInvoiceId);
    if (!stillValid) {
      setSelectedInvoiceId(openInvoices[0]?.id ?? '');
    }
  }, [openInvoices, selectedInvoiceId, activeProfile.id]);

  useEffect(() => {
    const methodExists = activeProfilePaymentMethods.some(
      (pm) => pm.id === selectedMethodId,
    );
    if (!methodExists) {
      const def =
        activeProfilePaymentMethods.find((pm) => pm.isDefault) ??
        activeProfilePaymentMethods[0];
      setSelectedMethodId(def?.id ?? '');
    }
  }, [activeProfilePaymentMethods, selectedMethodId, activeProfile.id]);

  const metrics = useMemo(() => {
    let totalDue = 0;
    let totalInsurance = 0;
    let totalPaid = 0;

    for (const inv of activeProfileInvoices) {
      totalDue += Math.max(0, inv.patientResponsibility - inv.amountPaid);
      totalInsurance += inv.insuranceCovered;
      totalPaid += inv.amountPaid;
    }

    return {
      totalDue: Math.round(totalDue * 100) / 100,
      totalInsurance: Math.round(totalInsurance * 100) / 100,
      totalPaid: Math.round(totalPaid * 100) / 100,
      openCount: openInvoices.length,
    };
  }, [activeProfileInvoices, openInvoices.length]);

  const filteredInvoices = useMemo(() => {
    if (filter === 'open') return openInvoices;
    if (filter === 'paid') {
      return activeProfileInvoices.filter(
        (inv) => inv.patientResponsibility - inv.amountPaid <= 0.009,
      );
    }
    return activeProfileInvoices;
  }, [activeProfileInvoices, filter, openInvoices]);

  const selectedInvoice = useMemo(
    () => openInvoices.find((inv) => inv.id === selectedInvoiceId) ?? openInvoices[0] ?? null,
    [openInvoices, selectedInvoiceId],
  );

  const selectedInvoiceRemaining = selectedInvoice
    ? Math.max(
        0,
        Math.round(
          (selectedInvoice.patientResponsibility - selectedInvoice.amountPaid) * 100,
        ) / 100,
      )
    : 0;

  const selectedMethod = useMemo(
    () =>
      activeProfilePaymentMethods.find((pm) => pm.id === selectedMethodId) ??
      activeProfilePaymentMethods[0] ??
      null,
    [activeProfilePaymentMethods, selectedMethodId],
  );

  const handleSelectInvoiceForPay = (invoiceId: string) => {
    setSelectedInvoiceId(invoiceId);
    setPaymentMode('full');
    setCustomAmount('');
    setPayError(null);
    setLatestReceipt(null);
  };

  const handleAddMethodSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const digitsOnly = newMethodNumber.replace(/\D/g, '');
    if (newMethodType === 'ach') {
      if (digitsOnly.length < 4 || digitsOnly.length > 17) {
        setMethodError('Enter a valid account number (last 4+ digits stored securely).');
        return;
      }
    } else {
      if (digitsOnly.length < 12 || digitsOnly.length > 19) {
        setMethodError('Enter a valid 12–19 digit card number.');
        return;
      }
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(newMethodExpiry.trim())) {
        setMethodError('Enter expiration as MM/YY (e.g., 08/28).');
        return;
      }
    }

    const last4 = digitsOnly.slice(-4);
    const holderPrefix = newMethodHolder.trim() ? `${newMethodHolder.trim()} · ` : '';
    const brandLabel =
      newMethodType === 'ach'
        ? `${holderPrefix}Bank ACH ending in ${last4}`
        : newMethodType === 'hsa'
          ? `${holderPrefix}HSA Card ending in ${last4}`
          : `${digitsOnly.startsWith('4') ? 'Visa' : digitsOnly.startsWith('5') ? 'Mastercard' : 'Card'} ending in ${last4}`;

    const created = addPaymentMethod({
      type: newMethodType,
      label: brandLabel,
      last4,
      expiry: newMethodType === 'ach' ? undefined : newMethodExpiry.trim(),
      makeDefault: true,
    });

    setSelectedMethodId(created.id);
    setNewMethodHolder('');
    setNewMethodNumber('');
    setNewMethodExpiry('');
    setMethodError(null);
    setShowAddMethod(false);
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayError(null);
    setLatestReceipt(null);

    if (!selectedInvoice) {
      setPayError('Select an open statement to pay.');
      return;
    }

    if (!selectedMethod) {
      setPayError('Select or add a payment method first.');
      return;
    }

    const amountToPay =
      paymentMode === 'full'
        ? selectedInvoiceRemaining
        : Math.round((Number(customAmount) || 0) * 100) / 100;

    if (!Number.isFinite(amountToPay) || amountToPay <= 0) {
      setPayError('Enter a payment amount greater than $0.00.');
      return;
    }

    if (amountToPay > selectedInvoiceRemaining + 0.001) {
      setPayError(
        `Amount cannot exceed the remaining balance of ${formatUsd(selectedInvoiceRemaining)}.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const receipt = await payInvoice(
        selectedInvoice.id,
        amountToPay,
        selectedMethod.label,
      );
      setLatestReceipt(receipt);
      setCustomAmount('');
      setPaymentMode('full');
    } catch (err: unknown) {
      setPayError(
        err instanceof Error
          ? err.message
          : 'Unable to submit payment right now.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const defaultMethodLabel =
    activeProfilePaymentMethods.find((pm) => pm.isDefault)?.label ??
    'No method saved';

  return (
    <div className="space-y-6">
      {/* 4-Column Billing KPI Strip */}
      <section
        aria-label="Account billing summary"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-[var(--rc-text-subtle)]">
              Current Balance Due
            </span>
            <StatusIndicator
              status={metrics.totalDue > 0 ? 'caution' : 'safe'}
              label={metrics.totalDue > 0 ? `${metrics.openCount} open` : 'Settled'}
            />
          </div>
          <p className="tabular-nums-strict mt-2 text-[28px] font-semibold leading-[1.15] text-[var(--rc-ink)]">
            {formatUsd(metrics.totalDue)}
          </p>
          <p className="mt-1 text-[13px] text-[var(--rc-body-muted)]">
            Patient responsibility remaining
          </p>
        </div>

        <div className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)]">
          <span className="text-[13px] font-semibold text-[var(--rc-text-subtle)]">
            Insurance Covered
          </span>
          <p className="tabular-nums-strict mt-2 text-[28px] font-semibold leading-[1.15] text-[var(--rc-ink)]">
            {formatUsd(metrics.totalInsurance)}
          </p>
          <p className="mt-1 text-[13px] text-[var(--rc-body-muted)]">
            Across {activeProfileInvoices.length} clinic statements
          </p>
        </div>

        <div className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)]">
          <span className="text-[13px] font-semibold text-[var(--rc-text-subtle)]">
            Paid This Cycle
          </span>
          <p className="tabular-nums-strict mt-2 text-[28px] font-semibold leading-[1.15] text-[var(--rc-status-safe)]">
            {formatUsd(metrics.totalPaid)}
          </p>
          <p className="tabular-nums-strict mt-1 text-[13px] text-[var(--rc-body-muted)]">
            {activeProfileReceipts.length} settled{' '}
            {activeProfileReceipts.length === 1 ? 'receipt' : 'receipts'}
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)]">
          <div>
            <span className="text-[13px] font-semibold text-[var(--rc-text-subtle)]">
              Autopay &amp; Default Method
            </span>
            <p className="mt-2 truncate text-[15px] font-semibold text-[var(--rc-ink)]">
              {defaultMethodLabel}
            </p>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-[13px] text-[var(--rc-body-muted)]">
              {autopayEnabled ? 'Auto-pay active' : 'Manual payment'}
            </span>
            <button
              type="button"
              onClick={toggleAutopay}
              aria-pressed={autopayEnabled}
              className={`min-h-[40px] whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                autopayEnabled
                  ? 'bg-[var(--rc-status-safe-bg)] text-[var(--rc-status-safe)]'
                  : 'border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]'
              }`}
            >
              {autopayEnabled ? 'Autopay On' : 'Enable Autopay'}
            </button>
          </div>
        </div>
      </section>

      {/* Main Split: Statements (7 cols) + Payment Checkout & Methods (5 cols) */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Itemized Clinic & Dialysis Statements */}
        <section
          aria-label="Billing statements and itemized charges"
          className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] lg:col-span-7 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rc-divider-soft)] pb-4">
            <div>
              <h2 className="text-[20px] font-semibold leading-[1.3] text-[var(--rc-ink)]">
                Clinic &amp; Dialysis Statements
              </h2>
              <p className="mt-0.5 text-[14px] text-[var(--rc-body-muted)]">
                Inspect CPT line items, insurance adjustments, and open balances.
              </p>
            </div>

            <div
              role="group"
              aria-label="Filter billing statements"
              className="inline-flex rounded-[12px] bg-[var(--rc-surface-subtle)] p-1"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'open', label: 'Balance Due' },
                  { id: 'paid', label: 'Paid' },
                ] as { id: InvoiceFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  aria-pressed={filter === tab.id}
                  className={`min-h-[40px] whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                    filter === tab.id
                      ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                      : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredInvoices.length === 0 ? (
            <p className="py-8 text-center text-[15px] text-[var(--rc-body-muted)]">
              No statements match this filter.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--rc-divider-soft)]">
              {filteredInvoices.map((inv) => {
                const remaining = Math.max(
                  0,
                  Math.round((inv.patientResponsibility - inv.amountPaid) * 100) /
                    100,
                );
                const sem = getInvoiceSemanticStatus(inv);
                const isExpanded = expandedInvoiceId === inv.id;
                const isSelectedForPay = selectedInvoice?.id === inv.id && remaining > 0;

                return (
                  <li key={inv.id} className="space-y-3 py-4 first:pt-4 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[16px] font-semibold text-[var(--rc-ink)]">
                            {inv.title}
                          </h3>
                          <StatusIndicator status={sem.status} label={sem.label} />
                        </div>
                        <p className="tabular-nums-strict text-[13px] text-[var(--rc-text-subtle)]">
                          {inv.invoiceNumber} · Service {inv.serviceDate} · Due{' '}
                          {inv.dueDate}
                        </p>
                        <p className="text-[14px] text-[var(--rc-body-muted)]">
                          {inv.providerName}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="tabular-nums-strict text-[20px] font-semibold text-[var(--rc-ink)]">
                          {formatUsd(remaining)}
                        </p>
                        <p className="tabular-nums-strict text-[12px] text-[var(--rc-text-subtle)]">
                          of {formatUsd(inv.patientResponsibility)} patient share
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedInvoiceId(isExpanded ? null : inv.id)
                        }
                        aria-expanded={isExpanded}
                        className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[8px] px-2.5 py-1.5 text-[13px] font-semibold text-[var(--rc-primary)] hover:bg-[var(--rc-primary-tint)]"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {isExpanded ? 'Hide Line Items' : 'View Line Items'}
                        </span>
                      </button>

                      {remaining > 0 && (
                        <button
                          type="button"
                          onClick={() => handleSelectInvoiceForPay(inv.id)}
                          className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[8px] px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
                            isSelectedForPay
                              ? 'bg-[var(--rc-primary-tint)] text-[var(--rc-primary)]'
                              : 'bg-[var(--rc-primary)] text-[var(--rc-on-primary)] hover:bg-[var(--rc-primary-hover)]'
                          }`}
                        >
                          <CreditCard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {isSelectedForPay ? 'Selected in Checkout' : 'Pay Statement'}
                          </span>
                        </button>
                      )}
                    </div>

                    {isExpanded && (
                      <div className="rounded-[12px] bg-[var(--rc-surface-subtle)] p-3.5">
                        <table className="w-full text-left text-[13px]">
                          <thead>
                            <tr className="border-b border-[var(--rc-hairline)] text-[var(--rc-text-subtle)]">
                              <th className="pb-2 font-semibold">Service / Item</th>
                              <th className="pb-2 font-semibold">CPT</th>
                              <th className="pb-2 text-right font-semibold">Billed</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--rc-hairline)]">
                            {inv.lineItems.map((line, idx) => (
                              <tr key={`${inv.id}-line-${idx}`}>
                                <td className="py-2 pr-3 text-[var(--rc-ink)]">
                                  {line.description}
                                </td>
                                <td className="tabular-nums-strict py-2 pr-3 text-[var(--rc-body-muted)]">
                                  {line.cptCode}
                                </td>
                                <td className="tabular-nums-strict py-2 text-right font-semibold text-[var(--rc-ink)]">
                                  {formatUsd(line.amount)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-[var(--rc-hairline)] pt-2.5 text-[12px]">
                          <div>
                            <dt className="text-[var(--rc-text-subtle)]">Total Billed</dt>
                            <dd className="tabular-nums-strict font-semibold text-[var(--rc-ink)]">
                              {formatUsd(inv.billedTotal)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[var(--rc-text-subtle)]">Insurance Plan</dt>
                            <dd className="tabular-nums-strict font-semibold text-[var(--rc-status-safe)]">
                              -{formatUsd(inv.insuranceCovered)}
                            </dd>
                          </div>
                          <div className="text-right">
                            <dt className="text-[var(--rc-text-subtle)]">Paid So Far</dt>
                            <dd className="tabular-nums-strict font-semibold text-[var(--rc-ink)]">
                              {formatUsd(inv.amountPaid)}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right: Payment Checkout + Saved Payment Methods */}
        <div className="space-y-6 lg:col-span-5">
          <section
            aria-label="Make a payment"
            className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--rc-divider-soft)] pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="h-5 w-5 shrink-0 text-[var(--rc-primary)]"
                  aria-hidden="true"
                />
                <h2 className="text-[18px] font-semibold text-[var(--rc-ink)]">
                  Payment Checkout
                </h2>
              </div>
              <span className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                Masked &amp; Server-Verified
              </span>
            </div>

            {openInvoices.length === 0 ? (
              <div className="mt-4 space-y-2 py-2">
                <StatusIndicator status="safe" label="All statements paid" />
                <p className="text-[15px] text-[var(--rc-body-muted)]">
                  You have no open balance due for {activeProfile.displayName}.
                </p>
              </div>
            ) : (
              <form onSubmit={handlePaymentSubmit} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="pay-invoice-select"
                    className="block text-[14px] font-semibold text-[var(--rc-ink)]"
                  >
                    Statement to Pay
                  </label>
                  <select
                    id="pay-invoice-select"
                    value={selectedInvoice?.id ?? ''}
                    onChange={(e) => handleSelectInvoiceForPay(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[14px] text-[var(--rc-ink)]"
                  >
                    {openInvoices.map((inv) => {
                      const rem = Math.max(
                        0,
                        inv.patientResponsibility - inv.amountPaid,
                      );
                      return (
                        <option key={inv.id} value={inv.id}>
                          {inv.invoiceNumber} — {formatUsd(rem)} ({inv.title})
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Amount Mode */}
                <div className="space-y-2">
                  <span className="block text-[14px] font-semibold text-[var(--rc-ink)]">
                    Payment Amount
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentMode('full');
                        setPayError(null);
                      }}
                      aria-pressed={paymentMode === 'full'}
                      className={`tabular-nums-strict min-h-[44px] whitespace-nowrap rounded-[12px] border px-3 py-2 text-[14px] font-semibold transition-colors ${
                        paymentMode === 'full'
                          ? 'border-[var(--rc-primary)] bg-[var(--rc-primary-tint)] text-[var(--rc-primary)]'
                          : 'border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)]'
                      }`}
                    >
                      Full ({formatUsd(selectedInvoiceRemaining)})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentMode('custom');
                        if (!customAmount) {
                          setCustomAmount((selectedInvoiceRemaining / 2).toFixed(2));
                        }
                        setPayError(null);
                      }}
                      aria-pressed={paymentMode === 'custom'}
                      className={`min-h-[44px] whitespace-nowrap rounded-[12px] border px-3 py-2 text-[14px] font-semibold transition-colors ${
                        paymentMode === 'custom'
                          ? 'border-[var(--rc-primary)] bg-[var(--rc-primary-tint)] text-[var(--rc-primary)]'
                          : 'border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)]'
                      }`}
                    >
                      Custom Amount
                    </button>
                  </div>

                  {paymentMode === 'custom' && (
                    <div>
                      <label
                        htmlFor="pay-custom-amount"
                        className="sr-only"
                      >
                        Custom dollar amount
                      </label>
                      <input
                        id="pay-custom-amount"
                        type="number"
                        min={0.01}
                        max={selectedInvoiceRemaining}
                        step="0.01"
                        value={customAmount}
                        onChange={(e) => {
                          setCustomAmount(e.target.value);
                          setPayError(null);
                        }}
                        placeholder="0.00"
                        className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2 text-[16px] text-[var(--rc-ink)]"
                      />
                    </div>
                  )}
                </div>

                {/* Payment Method Picker */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold text-[var(--rc-ink)]">
                      Payment Method
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddMethod((prev) => !prev);
                        setMethodError(null);
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-[8px] px-2 text-[13px] font-semibold text-[var(--rc-primary)] hover:bg-[var(--rc-primary-tint)]"
                    >
                      <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{showAddMethod ? 'Close' : 'Add Method'}</span>
                    </button>
                  </div>

                  {activeProfilePaymentMethods.length === 0 ? (
                    <p className="text-[14px] text-[var(--rc-body-muted)]">
                      No saved payment methods. Click Add Method above to attach a card, HSA, or bank account.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {activeProfilePaymentMethods.map((pm) => {
                        const isSelected = selectedMethod?.id === pm.id;
                        return (
                          <li
                            key={pm.id}
                            className={`flex items-center justify-between gap-2 rounded-[12px] border px-3 py-2 transition-colors ${
                              isSelected
                                ? 'border-[var(--rc-primary)] bg-[var(--rc-primary-tint)]'
                                : 'border-[var(--rc-hairline)] bg-[var(--rc-canvas)]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedMethodId(pm.id)}
                              className="flex min-h-[40px] min-w-0 flex-1 items-center gap-2.5 text-left"
                            >
                              {pm.type === 'ach' ? (
                                <Building2
                                  className="h-4 w-4 shrink-0 text-[var(--rc-primary)]"
                                  aria-hidden="true"
                                />
                              ) : (
                                <CreditCard
                                  className="h-4 w-4 shrink-0 text-[var(--rc-primary)]"
                                  aria-hidden="true"
                                />
                              )}
                              <div className="min-w-0">
                                <p className="truncate text-[14px] font-semibold text-[var(--rc-ink)]">
                                  {pm.label}
                                </p>
                                <p className="tabular-nums-strict text-[12px] text-[var(--rc-body-muted)]">
                                  {pm.type.toUpperCase()}
                                  {pm.expiry ? ` · Exp ${pm.expiry}` : ''}
                                  {pm.isDefault ? ' · Default' : ''}
                                </p>
                              </div>
                            </button>

                            <div className="flex shrink-0 items-center gap-1">
                              {!pm.isDefault && (
                                <button
                                  type="button"
                                  onClick={() => setDefaultPaymentMethod(pm.id)}
                                  className="min-h-[40px] whitespace-nowrap rounded-[8px] px-2 text-[12px] font-semibold text-[var(--rc-primary)] hover:bg-[var(--rc-canvas)]"
                                >
                                  Set Default
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => removePaymentMethod(pm.id)}
                                aria-label={`Remove ${pm.label}`}
                                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[8px] text-[var(--rc-body-muted)] hover:bg-[var(--rc-status-alert-bg)] hover:text-[var(--rc-status-alert)]"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting || !selectedMethod || isOffline}
                  className="tabular-nums-strict inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2.5 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Processing Payment...'
                      : `Submit Payment (${formatUsd(
                          paymentMode === 'full'
                            ? selectedInvoiceRemaining
                            : Math.max(0, Number(customAmount) || 0),
                        )})`}
                  </span>
                </button>

                {isOffline && (
                  <p className="text-[13px] font-semibold text-[var(--rc-status-caution)]">
                    Offline mode: reconnect to submit payments. Statements and receipts remain viewable.
                  </p>
                )}

                {payError && (
                  <p
                    role="alert"
                    className="text-[13px] font-semibold text-[var(--rc-status-alert)]"
                  >
                    {payError}
                  </p>
                )}

                {latestReceipt && (
                  <div
                    role="status"
                    className="space-y-2 rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-status-safe-bg)] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <StatusIndicator status="safe" label="Payment Confirmed" />
                      <span className="tabular-nums-strict text-[13px] font-semibold text-[var(--rc-ink)]">
                        {latestReceipt.confirmationCode}
                      </span>
                    </div>
                    <p className="tabular-nums-strict text-[13px] text-[var(--rc-body)]">
                      Settled {formatUsd(latestReceipt.amount)} toward{' '}
                      {latestReceipt.invoiceNumber} using{' '}
                      {latestReceipt.methodLabel}.
                    </p>
                  </div>
                )}
              </form>
            )}

            {/* Add Payment Method Form */}
            {showAddMethod && (
              <form
                onSubmit={handleAddMethodSubmit}
                className="mt-4 space-y-3 border-t border-[var(--rc-divider-soft)] pt-4"
              >
                <h3 className="text-[15px] font-semibold text-[var(--rc-ink)]">
                  Add Payment Method
                </h3>
                <div className="grid grid-cols-3 gap-1.5 rounded-[12px] bg-[var(--rc-surface-subtle)] p-1">
                  {(
                    [
                      { id: 'card', label: 'Card' },
                      { id: 'hsa', label: 'HSA / FSA' },
                      { id: 'ach', label: 'Bank ACH' },
                    ] as { id: PaymentMethodKind; label: string }[]
                  ).map((kind) => (
                    <button
                      key={kind.id}
                      type="button"
                      onClick={() => {
                        setNewMethodType(kind.id);
                        setMethodError(null);
                      }}
                      className={`min-h-[40px] whitespace-nowrap rounded-[8px] px-2 py-1 text-[13px] font-semibold transition-colors ${
                        newMethodType === kind.id
                          ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                          : 'text-[var(--rc-body-muted)]'
                      }`}
                    >
                      {kind.label}
                    </button>
                  ))}
                </div>

                <div>
                  <label
                    htmlFor="pm-holder"
                    className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                  >
                    Nickname / Account Holder (optional)
                  </label>
                  <input
                    id="pm-holder"
                    type="text"
                    value={newMethodHolder}
                    onChange={(e) => setNewMethodHolder(e.target.value)}
                    placeholder="e.g., Personal Checking"
                    className="mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[14px] text-[var(--rc-ink)]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className={newMethodType === 'ach' ? 'sm:col-span-3' : 'sm:col-span-2'}>
                    <label
                      htmlFor="pm-number"
                      className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                    >
                      {newMethodType === 'ach' ? 'Account Number' : 'Card Number'}
                    </label>
                    <input
                      id="pm-number"
                      type="text"
                      inputMode="numeric"
                      value={newMethodNumber}
                      onChange={(e) => {
                        setNewMethodNumber(e.target.value);
                        setMethodError(null);
                      }}
                      placeholder={
                        newMethodType === 'ach' ? '000123456789' : '4242 0000 0000 4242'
                      }
                      className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[14px] text-[var(--rc-ink)]"
                    />
                  </div>

                  {newMethodType !== 'ach' && (
                    <div>
                      <label
                        htmlFor="pm-expiry"
                        className="block text-[13px] font-semibold text-[var(--rc-ink)]"
                      >
                        Exp (MM/YY)
                      </label>
                      <input
                        id="pm-expiry"
                        type="text"
                        value={newMethodExpiry}
                        onChange={(e) => {
                          setNewMethodExpiry(e.target.value);
                          setMethodError(null);
                        }}
                        placeholder="08/28"
                        className="tabular-nums-strict mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[14px] text-[var(--rc-ink)]"
                      />
                    </div>
                  )}
                </div>

                <p className="text-[12px] text-[var(--rc-text-subtle)]">
                  Only the last 4 digits and brand label are stored locally; full numbers are never persisted.
                </p>

                {methodError && (
                  <p
                    role="alert"
                    className="text-[13px] font-semibold text-[var(--rc-status-alert)]"
                  >
                    {methodError}
                  </p>
                )}

                <button
                  type="submit"
                  className="inline-flex min-h-[44px] w-full items-center justify-center whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
                >
                  Save Payment Method
                </button>
              </form>
            )}
          </section>

          {/* Payment History & Receipts */}
          <section
            aria-label="Payment receipts history"
            className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6"
          >
            <div className="flex items-center gap-2 border-b border-[var(--rc-divider-soft)] pb-3">
              <Receipt
                className="h-5 w-5 shrink-0 text-[var(--rc-primary)]"
                aria-hidden="true"
              />
              <h2 className="text-[18px] font-semibold text-[var(--rc-ink)]">
                Payment Receipts ({activeProfileReceipts.length})
              </h2>
            </div>

            {activeProfileReceipts.length === 0 ? (
              <p className="mt-3 text-[14px] text-[var(--rc-body-muted)]">
                No completed payments recorded yet.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-[var(--rc-divider-soft)]">
                {activeProfileReceipts.map((rcpt) => (
                  <li
                    key={rcpt.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-2 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="tabular-nums-strict text-[14px] font-semibold text-[var(--rc-ink)]">
                        {formatUsd(rcpt.amount)} · {rcpt.invoiceNumber}
                      </p>
                      <p className="tabular-nums-strict text-[12px] text-[var(--rc-text-subtle)]">
                        {rcpt.confirmationCode} · {rcpt.paidAtLabel} · {rcpt.methodLabel}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        downloadReceiptPdf(
                          rcpt,
                          activeProfile.displayName,
                          activeProfile.modalityLabel,
                        )
                      }
                      aria-label={`Download receipt ${rcpt.confirmationCode}`}
                      className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-2.5 py-1.5 text-[12px] font-semibold text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
                    >
                      <FileDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Receipt PDF</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
