import React, { useState } from 'react';
import {
  BellRing,
  Bot,
  CheckCircle2,
  MessageCircle,
  Play,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import {
  AutomationChannelTarget,
  MessagingConnection,
} from '../../../auth/domain/types';

function toHtmlTimeInput(scheduleTime: string): string {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(scheduleTime.trim());
  if (!match) {
    if (/^\d{2}:\d{2}$/.test(scheduleTime.trim())) return scheduleTime.trim();
    return '08:00';
  }
  let hour = Number(match[1]);
  const minute = match[2];
  const period = match[3].toUpperCase();
  if (period === 'PM' && hour < 12) hour += 12;
  if (period === 'AM' && hour === 12) hour = 0;
  return `${String(hour).padStart(2, '0')}:${minute}`;
}

function fromHtmlTimeInput(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  if (!Number.isFinite(h) || !mStr) return '08:00 AM';
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${mStr} ${period}`;
}

export const AutomationsPage: React.FC = () => {
  const {
    profiles,
    activeProfile,
    openOnboardingModal,
    automationsState,
    automationsBusy,
    refreshAutomationsState,
    addMessagingConnection,
    toggleMessagingConnection,
    deleteMessagingConnection,
    testMessagingConnection,
    updateAutomationRule,
    runAutomationRule,
  } = useCareContext();

  const [waPhone, setWaPhone] = useState('');
  const [waLabel, setWaLabel] = useState('My WhatsApp');
  const [tgChatId, setTgChatId] = useState('');
  const [tgLabel, setTgLabel] = useState('My Telegram');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (profiles.length === 0 || activeProfile.id === '__no_profile__') {
    return (
      <div className="space-y-6 pb-16">
        <header className="space-y-2 border-b border-[var(--rc-divider-soft)] pb-5">
          <h1 className="text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] text-[var(--rc-ink)] sm:text-[32px]">
            WhatsApp, Telegram &amp; Care Automations
          </h1>
          <p className="max-w-[70ch] text-[16px] text-[var(--rc-body-muted)]">
            Pair messaging channels and scheduled clinical workflows under your private care profile.
          </p>
        </header>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-6 shadow-[var(--rc-shadow-card)]">
          <div className="space-y-1">
            <h2 className="text-[18px] font-semibold text-[var(--rc-ink)]">
              Create your care profile to activate automations
            </h2>
            <p className="text-[14px] text-[var(--rc-body-muted)]">
              Complete the 3-step onboarding setup first so reminders and lab alerts match your potassium, phosphorus, and fluid targets.
            </p>
          </div>
          <button
            type="button"
            onClick={openOnboardingModal}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2.5 text-[14px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)]"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Start 3-Step Setup</span>
          </button>
        </section>
      </div>
    );
  }

  const whatsappConnections = (automationsState?.connections ?? []).filter(
    (c) => c.channel === 'whatsapp',
  );
  const telegramConnections = (automationsState?.connections ?? []).filter(
    (c) => c.channel === 'telegram',
  );

  const handlePairWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    setErrorMessage(null);
    if (!waPhone.trim()) {
      setErrorMessage('Enter a WhatsApp phone number in international format (e.g. +15551234567).');
      return;
    }
    try {
      await addMessagingConnection({
        channel: 'whatsapp',
        destination: waPhone.trim(),
        displayLabel: waLabel.trim() || 'WhatsApp Contact',
      });
      setWaPhone('');
      setStatusMessage('WhatsApp contact saved under your care profile.');
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to pair WhatsApp number.',
      );
    }
  };

  const handlePairTelegram = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const next = await addMessagingConnection({
        channel: 'telegram',
        destination: tgChatId.trim() || undefined,
        displayLabel: tgLabel.trim() || 'Telegram Bot',
      });
      setTgChatId('');
      const latestPending = next.connections.find(
        (c) => c.channel === 'telegram' && !c.verified && c.linkCode,
      );
      setStatusMessage(
        latestPending
          ? `Telegram pairing code generated: /link ${latestPending.linkCode}. Send that command to your bot.`
          : 'Telegram chat paired and verified.',
      );
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to pair Telegram chat.',
      );
    }
  };

  const handleTestConnection = async (conn: MessagingConnection) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await testMessagingConnection(conn.id);
      const detail = res.delivery?.detail || 'Test dispatch recorded.';
      if (res.delivery?.ok) {
        setStatusMessage(detail);
      } else {
        setErrorMessage(detail);
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to dispatch test message.',
      );
    }
  };

  const handleChannelToggle = async (
    ruleId: string,
    currentChannels: AutomationChannelTarget[],
    targetChannel: AutomationChannelTarget,
  ) => {
    setStatusMessage(null);
    setErrorMessage(null);
    const exists = currentChannels.includes(targetChannel);
    const nextChannels = exists
      ? currentChannels.filter((c) => c !== targetChannel)
      : [...currentChannels, targetChannel];
    try {
      await updateAutomationRule({
        ruleId,
        channels: nextChannels,
      });
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to update workflow channels.',
      );
    }
  };

  const handleRunRuleNow = async (ruleId: string, title: string) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await runAutomationRule(ruleId);
      setStatusMessage(
        res.deliveredAny
          ? `Triggered "${title}" across active channels.`
          : `Executed "${title}" — check execution log below for channel delivery status.`,
      );
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to run workflow.',
      );
    }
  };

  return (
    <div className="space-y-6 pb-20">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--rc-divider-soft)] pb-5">
        <div className="space-y-1.5">
          <p className="text-[13px] font-semibold text-[var(--rc-primary)]">
            {activeProfile.displayName} · {activeProfile.modality} Automations
          </p>
          <h1 className="text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] text-[var(--rc-ink)] sm:text-[32px]">
            WhatsApp, Telegram &amp; Care Workflows
          </h1>
          <p className="max-w-[72ch] text-[16px] text-[var(--rc-body-muted)]">
            Pair WhatsApp Cloud API and Telegram Bot endpoints to receive medication reminders, critical lab alerts, dialysis check-ins, and log intake via chat commands.
          </p>
        </div>

        <button
          type="button"
          disabled={automationsBusy}
          onClick={() => void refreshAutomationsState()}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)] disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${automationsBusy ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh Status</span>
        </button>
      </header>

      {statusMessage && (
        <p
          role="status"
          className="rounded-[12px] border border-[var(--rc-status-safe)] bg-[var(--rc-status-safe-bg)] px-4 py-3 text-[14px] font-medium text-[var(--rc-status-safe)]"
        >
          {statusMessage}
        </p>
      )}

      {errorMessage && (
        <p
          role="alert"
          className="rounded-[12px] border border-[var(--rc-status-alert)] bg-[var(--rc-status-alert-bg)] px-4 py-3 text-[14px] font-medium text-[var(--rc-status-alert)]"
        >
          {errorMessage}
        </p>
      )}

      {/* Channel Pairing Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* WhatsApp Cloud API */}
        <section className="space-y-4 rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <MessageCircle className="h-5 w-5 text-[var(--rc-status-safe)]" aria-hidden="true" />
                <h2 className="text-[19px] font-semibold text-[var(--rc-ink)]">
                  WhatsApp Cloud API
                </h2>
              </div>
              <p className="text-[13px] text-[var(--rc-body-muted)]">
                Server env status:{' '}
                <strong className="font-semibold text-[var(--rc-ink)]">
                  {automationsState?.whatsappConfigured
                    ? 'Token & Phone ID loaded from .env'
                    : 'Awaiting WHATSAPP_ACCESS_TOKEN / PHONE_NUMBER_ID in .env'}
                </strong>
                {' · '}
                Webhook Verify:{' '}
                <strong className="font-semibold text-[var(--rc-ink)]">
                  {automationsState?.whatsappWebhookVerifySet ? 'Ready' : 'Not set'}
                </strong>
              </p>
            </div>
          </div>

          <form onSubmit={handlePairWhatsApp} className="grid grid-cols-1 gap-3 sm:grid-cols-5">
            <input
              type="tel"
              value={waPhone}
              onChange={(e) => setWaPhone(e.target.value)}
              placeholder="+15551234567"
              maxLength={32}
              aria-label="WhatsApp phone number"
              className="min-h-[44px] rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)] sm:col-span-2"
            />
            <input
              type="text"
              value={waLabel}
              onChange={(e) => setWaLabel(e.target.value)}
              placeholder="Label (e.g. Personal)"
              maxLength={48}
              aria-label="WhatsApp connection label"
              className="min-h-[44px] rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)] sm:col-span-2"
            />
            <button
              type="submit"
              disabled={automationsBusy}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--rc-primary)] px-4 text-[14px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] disabled:opacity-60"
            >
              Pair
            </button>
          </form>

          {whatsappConnections.length === 0 ? (
            <p className="text-[14px] text-[var(--rc-text-subtle)]">
              No WhatsApp recipient paired for this care profile yet.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--rc-divider-soft)]">
              {whatsappConnections.map((conn) => (
                <li
                  key={conn.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[15px] font-semibold text-[var(--rc-ink)]">
                      {conn.displayLabel} · {conn.destinationPreview}
                    </p>
                    <p className="text-[12px] text-[var(--rc-body-muted)]">
                      {conn.enabled ? 'Active' : 'Paused'}
                      {conn.lastInboundAt ? ` · Last inbound ${conn.lastInboundAt}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={automationsBusy}
                      onClick={() => void handleTestConnection(conn)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[13px] font-semibold text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Test</span>
                    </button>
                    <button
                      type="button"
                      disabled={automationsBusy}
                      onClick={() =>
                        void toggleMessagingConnection(conn.id, !conn.enabled)
                      }
                      className="min-h-[38px] rounded-[8px] border border-[var(--rc-hairline)] px-3 text-[13px] font-semibold text-[var(--rc-body-muted)] hover:bg-[var(--rc-surface-subtle)] hover:text-[var(--rc-ink)]"
                    >
                      {conn.enabled ? 'Pause' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      disabled={automationsBusy}
                      onClick={() => void deleteMessagingConnection(conn.id)}
                      aria-label={`Remove ${conn.displayLabel}`}
                      className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-[8px] text-[var(--rc-body-muted)] hover:bg-[var(--rc-status-alert-bg)] hover:text-[var(--rc-status-alert)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Telegram Bot API */}
        <section className="space-y-4 rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-[var(--rc-primary)]" aria-hidden="true" />
                <h2 className="text-[19px] font-semibold text-[var(--rc-ink)]">
                  Telegram Bot Workflow
                </h2>
              </div>
              <p className="text-[13px] text-[var(--rc-body-muted)]">
                Server env status:{' '}
                <strong className="font-semibold text-[var(--rc-ink)]">
                  {automationsState?.telegramConfigured
                    ? `Bot token ready (${automationsState.telegramBotUsername || 'configured'})`
                    : 'Awaiting TELEGRAM_BOT_TOKEN in .env'}
                </strong>
              </p>
            </div>
          </div>

          <form onSubmit={handlePairTelegram} className="grid grid-cols-1 gap-3 sm:grid-cols-5">
            <input
              type="text"
              value={tgChatId}
              onChange={(e) => setTgChatId(e.target.value)}
              placeholder="Chat ID or leave blank for /link"
              maxLength={40}
              aria-label="Telegram Chat ID"
              className="min-h-[44px] rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)] sm:col-span-2"
            />
            <input
              type="text"
              value={tgLabel}
              onChange={(e) => setTgLabel(e.target.value)}
              placeholder="Label (e.g. Phone)"
              maxLength={48}
              aria-label="Telegram connection label"
              className="min-h-[44px] rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[14px] text-[var(--rc-ink)] sm:col-span-2"
            />
            <button
              type="submit"
              disabled={automationsBusy}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--rc-primary)] px-4 text-[14px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] disabled:opacity-60"
            >
              {tgChatId.trim() ? 'Pair' : 'Get Code'}
            </button>
          </form>

          {telegramConnections.length === 0 ? (
            <p className="text-[14px] text-[var(--rc-text-subtle)]">
              Enter your numeric Chat ID or click &ldquo;Get Code&rdquo; to generate a private <code className="font-mono">/link</code> pairing command.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--rc-divider-soft)]">
              {telegramConnections.map((conn) => (
                <li
                  key={conn.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[15px] font-semibold text-[var(--rc-ink)]">
                      {conn.displayLabel} · {conn.destinationPreview}
                    </p>
                    <p className="text-[12px] text-[var(--rc-body-muted)]">
                      {conn.verified ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--rc-status-safe)]">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Verified
                        </span>
                      ) : conn.linkCode ? (
                        <span className="font-semibold text-[var(--rc-primary)]">
                          Send /link {conn.linkCode} to bot
                        </span>
                      ) : (
                        'Pending verification'
                      )}
                      {' · '}
                      {conn.enabled ? 'Active' : 'Paused'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={automationsBusy || !conn.verified}
                      onClick={() => void handleTestConnection(conn)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[13px] font-semibold text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)] disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Test</span>
                    </button>
                    <button
                      type="button"
                      disabled={automationsBusy}
                      onClick={() =>
                        void toggleMessagingConnection(conn.id, !conn.enabled)
                      }
                      className="min-h-[38px] rounded-[8px] border border-[var(--rc-hairline)] px-3 text-[13px] font-semibold text-[var(--rc-body-muted)] hover:bg-[var(--rc-surface-subtle)] hover:text-[var(--rc-ink)]"
                    >
                      {conn.enabled ? 'Pause' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      disabled={automationsBusy}
                      onClick={() => void deleteMessagingConnection(conn.id)}
                      aria-label={`Remove ${conn.displayLabel}`}
                      className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-[8px] text-[var(--rc-body-muted)] hover:bg-[var(--rc-status-alert-bg)] hover:text-[var(--rc-status-alert)]"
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

      {/* Automation Rules */}
      <section className="space-y-4 rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6">
        <div className="flex items-center gap-2 border-b border-[var(--rc-divider-soft)] pb-3">
          <BellRing className="h-5 w-5 text-[var(--rc-primary)]" aria-hidden="true" />
          <div>
            <h2 className="text-[19px] font-semibold text-[var(--rc-ink)]">
              Scheduled &amp; Event-Driven Care Workflows
            </h2>
            <p className="text-[13px] text-[var(--rc-body-muted)]">
              Choose delivery channels (`WhatsApp`, `Telegram`, `Push FCM`) and schedules for each clinical rule.
            </p>
          </div>
        </div>

        <div className="divide-y divide-[var(--rc-divider-soft)]">
          {(automationsState?.rules ?? []).map((rule) => {
            const isImmediate = rule.scheduleTime.toLowerCase() === 'immediate';
            return (
              <div
                key={rule.id}
                className="flex flex-col justify-between gap-4 py-4 lg:flex-row lg:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[16px] font-semibold text-[var(--rc-ink)]">
                      {rule.title}
                    </h3>
                    <span className="text-[12px] font-semibold text-[var(--rc-text-subtle)]">
                      · {rule.enabled ? 'Enabled' : 'Paused'}
                      {rule.lastTriggeredAt
                        ? ` · Last run ${new Date(rule.lastTriggeredAt).toLocaleString()}`
                        : ''}
                    </span>
                  </div>
                  <p className="max-w-[65ch] text-[14px] text-[var(--rc-body-muted)]">
                    {rule.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    {(['whatsapp', 'telegram', 'fcm'] as AutomationChannelTarget[]).map(
                      (ch) => (
                        <label
                          key={ch}
                          className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-[var(--rc-ink)]"
                        >
                          <input
                            type="checkbox"
                            disabled={automationsBusy}
                            checked={rule.channels.includes(ch)}
                            onChange={() =>
                              void handleChannelToggle(rule.id, rule.channels, ch)
                            }
                            className="h-4 w-4 rounded border-[var(--rc-border-strong)] text-[var(--rc-primary)]"
                          />
                          <span className="uppercase">{ch}</span>
                        </label>
                      ),
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {isImmediate ? (
                    <span className="rounded-[10px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] px-3 py-2 text-[13px] font-semibold text-[var(--rc-body-muted)]">
                      Event-driven
                    </span>
                  ) : (
                    <input
                      type="time"
                      aria-label={`Schedule time for ${rule.title}`}
                      disabled={automationsBusy}
                      value={toHtmlTimeInput(rule.scheduleTime)}
                      onChange={(e) =>
                        void updateAutomationRule({
                          ruleId: rule.id,
                          scheduleTime: fromHtmlTimeInput(e.target.value),
                        })
                      }
                      className="tabular-nums-strict min-h-[40px] rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-2.5 text-[13px] text-[var(--rc-ink)]"
                    />
                  )}

                  <button
                    type="button"
                    disabled={automationsBusy}
                    onClick={() =>
                      void updateAutomationRule({
                        ruleId: rule.id,
                        enabled: !rule.enabled,
                      })
                    }
                    className={`min-h-[40px] rounded-[10px] border px-3.5 text-[13px] font-semibold transition-colors ${
                      rule.enabled
                        ? 'border-[var(--rc-status-safe)] bg-[var(--rc-status-safe-bg)] text-[var(--rc-status-safe)]'
                        : 'border-[var(--rc-hairline)] bg-[var(--rc-canvas)] text-[var(--rc-body-muted)]'
                    }`}
                  >
                    {rule.enabled ? 'Enabled' : 'Paused'}
                  </button>

                  <button
                    type="button"
                    disabled={automationsBusy}
                    onClick={() => void handleRunRuleNow(rule.id, rule.title)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] bg-[var(--rc-primary)] px-3.5 text-[13px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] disabled:opacity-60"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Run Now</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bot Commands & Recent Execution Log */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="space-y-3 rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] lg:col-span-5">
          <div className="flex items-center gap-2">
            <Terminal className="h-5 w-5 text-[var(--rc-primary)]" aria-hidden="true" />
            <h2 className="text-[17px] font-semibold text-[var(--rc-ink)]">
              Interactive Chat Commands
            </h2>
          </div>
          <p className="text-[13px] text-[var(--rc-body-muted)]">
            Reply directly from WhatsApp or Telegram to check daily headroom or log measurements into your server workspace:
          </p>
          <ul className="space-y-2 text-[13px] text-[var(--rc-ink)]">
            <li>
              <code className="font-mono font-semibold text-[var(--rc-primary)]">/link CODE</code>{' '}
              — Verify your Telegram chat with your profile
            </li>
            <li>
              <code className="font-mono font-semibold text-[var(--rc-primary)]">/status</code>{' '}
              — View remaining potassium, phosphorus &amp; fluid room
            </li>
            <li>
              <code className="font-mono font-semibold text-[var(--rc-primary)]">/fluid 250</code>{' '}
              — Log 250 mL beverage intake automatically
            </li>
            <li>
              <code className="font-mono font-semibold text-[var(--rc-primary)]">/weight 70.5</code>{' '}
              — Log today&apos;s weight check in kg
            </li>
            <li>
              <code className="font-mono font-semibold text-[var(--rc-primary)]">/taken</code>{' '}
              — Mark next scheduled medication dose as taken
            </li>
          </ul>
          <div className="border-t border-[var(--rc-divider-soft)] pt-3 text-[12px] text-[var(--rc-body-muted)]">
            <p className="flex items-center gap-1.5 font-semibold text-[var(--rc-ink)]">
              <ShieldCheck className="h-4 w-4 text-[var(--rc-status-safe)]" aria-hidden="true" />
              Webhook endpoints (server .env authenticated)
            </p>
            <p className="mt-1 font-mono text-[11px]">
              POST /api/webhooks/whatsapp · POST /api/webhooks/telegram
            </p>
          </div>
        </section>

        <section className="space-y-3 rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] lg:col-span-7">
          <h2 className="text-[17px] font-semibold text-[var(--rc-ink)]">
            Recent Automation Activity Log
          </h2>
          {!automationsState || automationsState.logs.length === 0 ? (
            <p className="text-[14px] text-[var(--rc-body-muted)]">
              No workflow runs logged yet. Pair a channel or click &ldquo;Run Now&rdquo; to inspect dispatch history.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--rc-divider-soft)]">
              {automationsState.logs.slice(0, 12).map((entry) => (
                <li key={entry.id} className="space-y-1 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                    <span className="font-semibold text-[var(--rc-ink)]">
                      {entry.ruleType} · {entry.channel.toUpperCase()} ({entry.recipientPreview})
                    </span>
                    <span
                      className={`font-semibold ${
                        entry.status === 'sent'
                          ? 'text-[var(--rc-status-safe)]'
                          : entry.status === 'failed'
                            ? 'text-[var(--rc-status-alert)]'
                            : 'text-[var(--rc-text-subtle)]'
                      }`}
                    >
                      {entry.status} · {new Date(entry.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--rc-body-muted)]">
                    {entry.detail}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
