import { logger } from '../../shared/logger.ts';
import crypto from 'crypto';
import { getTelegramEnvConfig, getWhatsAppEnvConfig } from '../../config/env.ts';
import {
  db,
  type DbAutomationLogRow,
  type DbAutomationRuleRow,
  type DbMessagingConnectionRow,
} from '../../db/sqlite.ts';
import {
  computeLocalClock,
  getProfileDialysisWeekdays,
  maskDestinationPreview,
  parseSlotTimeToMinutes,
  sanitizePhoneOrId,
  sanitizeText,
  verifyProfileOwnership,
} from '../../shared/sanitize.ts';
import { dispatchFcmMedicationNotification } from '../notifications/fcm.service.ts';
import type { HdProfileInputBody } from '../users/profiles.service.ts';
import { readWorkspaceRecords } from '../workspace/workspace.service.ts';
import { sendTelegramMessage, sendWhatsAppMessage } from './messaging.service.ts';

function pOrUndefined(
  cadence?: string,
  map?: Record<string, { fluid?: { dailyLimit?: number }; potassium?: { dailyLimit?: number } }>,
) {
  return cadence && map ? map[cadence] : undefined;
}

export function seedAutomationsForProfile(
  accountId: string,
  profileId: string,
  input: HdProfileInputBody,
) {
  const nowIso = new Date().toISOString();
  const prefs = input.automationPreferences ?? {};
  const waPhone = sanitizePhoneOrId(prefs.whatsappPhone);
  const tgChatId = sanitizeText(prefs.telegramChatId, 40);
  const defaultChannels: Array<'whatsapp' | 'telegram' | 'fcm'> = ['fcm'];
  if (waPhone) defaultChannels.push('whatsapp');
  if (tgChatId) defaultChannels.push('telegram');

  if (waPhone) {
    db.prepare(
      `INSERT INTO messaging_connections (id, account_id, profile_id, channel, destination, display_label, verified, link_code, enabled, last_inbound_at, created_at, updated_at)
       VALUES (?, ?, ?, 'whatsapp', ?, 'Primary WhatsApp', 1, NULL, 1, NULL, ?, ?)`,
    ).run(`msg-${crypto.randomUUID().slice(0, 10)}`, accountId, profileId, waPhone, nowIso, nowIso);
  }
  if (tgChatId) {
    db.prepare(
      `INSERT INTO messaging_connections (id, account_id, profile_id, channel, destination, display_label, verified, link_code, enabled, last_inbound_at, created_at, updated_at)
       VALUES (?, ?, ?, 'telegram', ?, 'Primary Telegram Chat', 1, NULL, 1, NULL, ?, ?)`,
    ).run(`msg-${crypto.randomUUID().slice(0, 10)}`, accountId, profileId, tgChatId, nowIso, nowIso);
  }

  const defaultRules: Array<{
    ruleType: DbAutomationRuleRow['rule_type'];
    title: string;
    description: string;
    enabled: boolean;
    scheduleTime: string;
  }> = [
    {
      ruleType: 'med_reminder',
      title: 'Scheduled Medication & Binder Reminders',
      description: 'Dispatches dose & phosphate binder reminders across paired messaging and push channels.',
      enabled: prefs.enableMedicationReminders !== false,
      scheduleTime: '08:00 AM',
    },
    {
      ruleType: 'lab_threshold_alert',
      title: 'Critical Lab Threshold Alert',
      description: 'Immediately alerts you when potassium, phosphorus, or BUN breaches safe modality bounds.',
      enabled: prefs.enableLabAlerts !== false,
      scheduleTime: 'Immediate',
    },
    {
      ruleType: 'dialysis_checkin',
      title: 'Pre-Session / Morning Care Check-In',
      description: 'Morning prompt to log weight, blood pressure, and check dialytic fluid targets.',
      enabled: prefs.enableDialysisCheckin !== false,
      scheduleTime: '06:45 AM',
    },
    {
      ruleType: 'fluid_cap_warning',
      title: 'Daily Fluid & Potassium Budget Warning',
      description: 'Notifies you automatically when daily fluid or potassium reaches 85%+ of your budget.',
      enabled: true,
      scheduleTime: 'Immediate',
    },
    {
      ruleType: 'daily_digest',
      title: 'Evening Care Summary Digest',
      description: 'Daily recap of potassium, phosphorus, fluid intake, and remaining medication doses.',
      enabled: Boolean(prefs.enableDailyDigest),
      scheduleTime: '08:30 PM',
    },
  ];

  const stmt = db.prepare(
    `INSERT OR IGNORE INTO automation_rules
     (id, account_id, profile_id, rule_type, title, description, enabled, schedule_time, channels_json, timezone_offset_min, last_triggered_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?)`,
  );

  for (const r of defaultRules) {
    stmt.run(
      `auto-${crypto.randomUUID().slice(0, 10)}`,
      accountId,
      profileId,
      r.ruleType,
      r.title,
      r.description,
      r.enabled ? 1 : 0,
      r.scheduleTime,
      JSON.stringify(defaultChannels),
      nowIso,
      nowIso,
    );
  }
}

export function buildAutomationMessageForRule(
  accountId: string,
  profileId: string,
  ruleType: DbAutomationRuleRow['rule_type'],
  customSummary?: string,
): string {
  const profileRow = db
    .prepare('SELECT profile_json FROM care_profiles WHERE id = ? AND account_id = ?')
    .get(profileId, accountId) as { profile_json: string } | undefined;
  let profileName = 'RenalCare Patient';
  let modality = 'CKD';
  let fluidLimit = 1000;
  let potassiumLimit = 2000;

  if (profileRow) {
    try {
      const p = JSON.parse(profileRow.profile_json) as {
        displayName?: string;
        modality?: string;
        defaultCadence?: string;
        targetsByCadence?: Record<
          string,
          { fluid?: { dailyLimit?: number }; potassium?: { dailyLimit?: number } }
        >;
      };
      profileName = p.displayName || profileName;
      modality = p.modality || modality;
      const targets = p.defaultCadence ? p.targetsByCadence?.[p.defaultCadence] : undefined;
      fluidLimit = targets?.fluid?.dailyLimit ?? fluidLimit;
      potassiumLimit = targets?.potassium?.dailyLimit ?? potassiumLimit;
    } catch {
      // Ignore malformed profile json
    }
  }

  const workspace = readWorkspaceRecords(accountId, profileId);
  const totalFluid = workspace.logs.reduce(
    (sum, item) => sum + (Number(item.fluidMl) || 0),
    0,
  );
  const totalPotassium = workspace.logs.reduce(
    (sum, item) => sum + (Number(item.potassiumMg) || 0),
    0,
  );

  if (customSummary && customSummary.trim()) {
    return `RenalCare Alert (${profileName} · ${modality})\n${customSummary.trim()}`;
  }

  switch (ruleType) {
    case 'med_reminder': {
      const dueMeds = workspace.medications.filter((m) => m.reminderEnabled !== false);
      const medList =
        dueMeds.length > 0
          ? dueMeds
              .slice(0, 4)
              .map((m) => `• ${String(m.name)} (${String(m.dose || '')})`)
              .join('\n')
          : '• Check your medication schedule in RenalCare.';
      return `RenalCare Medication Reminder (${profileName})\nScheduled doses for today:\n${medList}\n\nReply /taken to confirm your next dose or /status for today's remaining budget.`;
    }
    case 'lab_threshold_alert': {
      const latestLab = workspace.monthlyLabs[0];
      const labSummary = latestLab
        ? `K+ ${String(latestLab.potassiumMeqL)} mEq/L, Phosphorus ${String(latestLab.phosphorusMgDl)} mg/dL, Creatinine ${String(latestLab.creatinineMgDl)} mg/dL`
        : 'Recent renal panel markers need clinician review';
      return `RenalCare Lab Threshold Alert (${profileName})\n${labSummary}.\nPlease review low-potassium / binder guidance in your Lab Dashboard and contact your care team if symptomatic.`;
    }
    case 'dialysis_checkin':
      return `RenalCare Morning Check-In (${profileName} · ${modality})\nRemember to record your morning weight & blood pressure before today's session.\nFluid budget: ${fluidLimit} mL.\nReply /weight 70.5 or /fluid 250 to log quickly.`;
    case 'fluid_cap_warning':
      return `RenalCare Budget Alert (${profileName})\nToday's logged intake: Fluid ${Math.round(totalFluid)}/${fluidLimit} mL, Potassium ${Math.round(totalPotassium)}/${potassiumLimit} mg.\nChoose low-potassium swaps and pace remaining fluids carefully.`;
    case 'daily_digest':
    default:
      return `RenalCare Evening Digest (${profileName} · ${modality})\n• Fluid: ${Math.round(totalFluid)} / ${fluidLimit} mL\n• Potassium: ${Math.round(totalPotassium)} / ${potassiumLimit} mg\n• Active meds tracked: ${workspace.medications.length}\nReply /status anytime for live numbers.`;
  }
}

export function toPublicMessagingConnection(row: DbMessagingConnectionRow) {
  return {
    id: row.id,
    profileId: row.profile_id,
    channel: row.channel,
    destinationPreview: maskDestinationPreview(row.channel, row.destination),
    displayLabel: row.display_label,
    verified: Boolean(row.verified),
    linkCode: row.link_code,
    enabled: Boolean(row.enabled),
    lastInboundAt: row.last_inbound_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toPublicAutomationRule(row: DbAutomationRuleRow) {
  let channels: Array<'whatsapp' | 'telegram' | 'fcm'> = ['fcm'];
  try {
    const parsed = JSON.parse(row.channels_json);
    if (Array.isArray(parsed)) {
      channels = parsed.filter(
        (c): c is 'whatsapp' | 'telegram' | 'fcm' =>
          c === 'whatsapp' || c === 'telegram' || c === 'fcm',
      );
    }
  } catch {
    channels = ['fcm'];
  }
  return {
    id: row.id,
    profileId: row.profile_id,
    ruleType: row.rule_type,
    title: row.title,
    description: row.description,
    enabled: Boolean(row.enabled),
    scheduleTime: row.schedule_time,
    channels,
    lastTriggeredAt: row.last_triggered_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toPublicAutomationLog(row: DbAutomationLogRow) {
  return {
    id: row.id,
    profileId: row.profile_id,
    ruleId: row.rule_id,
    ruleType: row.rule_type,
    channel: row.channel,
    recipientPreview: row.recipient_preview,
    status: row.status,
    messagePreview: row.message_preview,
    detail: row.detail,
    createdAt: row.created_at,
  };
}

export function listAccountAutomationsState(accountId: string, profileId: string) {
  const waCfg = getWhatsAppEnvConfig();
  const tgCfg = getTelegramEnvConfig();

  const connections = db
    .prepare(
      'SELECT id, account_id, profile_id, channel, destination, display_label, verified, link_code, enabled, last_inbound_at, created_at, updated_at FROM messaging_connections WHERE account_id = ? AND profile_id = ? ORDER BY created_at DESC',
    )
    .all(accountId, profileId) as unknown as DbMessagingConnectionRow[];

  let rules = db
    .prepare(
      'SELECT id, account_id, profile_id, rule_type, title, description, enabled, schedule_time, channels_json, timezone_offset_min, last_triggered_at, created_at, updated_at FROM automation_rules WHERE account_id = ? AND profile_id = ? ORDER BY created_at ASC',
    )
    .all(accountId, profileId) as unknown as DbAutomationRuleRow[];

  if (rules.length === 0 && verifyProfileOwnership(accountId, profileId)) {
    seedAutomationsForProfile(accountId, profileId, {});
    rules = db
      .prepare(
        'SELECT id, account_id, profile_id, rule_type, title, description, enabled, schedule_time, channels_json, timezone_offset_min, last_triggered_at, created_at, updated_at FROM automation_rules WHERE account_id = ? AND profile_id = ? ORDER BY created_at ASC',
      )
      .all(accountId, profileId) as unknown as DbAutomationRuleRow[];
  }

  const logs = db
    .prepare(
      'SELECT id, account_id, profile_id, rule_id, rule_type, channel, recipient_preview, status, message_preview, detail, dedupe_key, created_at FROM automation_execution_logs WHERE account_id = ? AND profile_id = ? ORDER BY created_at DESC LIMIT 25',
    )
    .all(accountId, profileId) as unknown as DbAutomationLogRow[];

  return {
    whatsappConfigured: waCfg.configured,
    whatsappPhoneNumberIdSet: Boolean(waCfg.phoneNumberId),
    whatsappWebhookVerifySet: Boolean(waCfg.verifyToken),
    telegramConfigured: tgCfg.configured,
    telegramBotUsername: tgCfg.botUsername,
    connections: connections.map(toPublicMessagingConnection),
    rules: rules.map(toPublicAutomationRule),
    logs: logs.map(toPublicAutomationLog),
  };
}

export function recordAutomationExecutionLog(params: {
  accountId: string;
  profileId: string;
  ruleId: string;
  ruleType: string;
  channel: string;
  recipientPreview: string;
  status: 'sent' | 'skipped' | 'failed';
  messagePreview: string;
  detail: string;
  dedupeKey?: string;
}) {
  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT INTO automation_execution_logs
     (id, account_id, profile_id, rule_id, rule_type, channel, recipient_preview, status, message_preview, detail, dedupe_key, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    `alog-${crypto.randomUUID().slice(0, 12)}`,
    params.accountId,
    params.profileId,
    params.ruleId,
    params.ruleType,
    params.channel,
    params.recipientPreview,
    params.status,
    params.messagePreview.slice(0, 180),
    params.detail.slice(0, 240),
    params.dedupeKey || '',
    nowIso,
  );
}

export async function executeAutomationRule(
  rule: DbAutomationRuleRow,
  options?: { dedupeKey?: string; customSummary?: string },
) {
  let channels: Array<'whatsapp' | 'telegram' | 'fcm'> = ['fcm'];
  try {
    const parsed = JSON.parse(rule.channels_json);
    if (Array.isArray(parsed) && parsed.length > 0) {
      channels = parsed.filter(
        (c): c is 'whatsapp' | 'telegram' | 'fcm' =>
          c === 'whatsapp' || c === 'telegram' || c === 'fcm',
      );
    }
  } catch {
    channels = ['fcm'];
  }

  const messageBody = buildAutomationMessageForRule(
    rule.account_id,
    rule.profile_id,
    rule.rule_type,
    options?.customSummary,
  );

  const activeConnections = db
    .prepare(
      'SELECT id, account_id, profile_id, channel, destination, display_label, verified, link_code, enabled, last_inbound_at, created_at, updated_at FROM messaging_connections WHERE account_id = ? AND profile_id = ? AND enabled = 1',
    )
    .all(rule.account_id, rule.profile_id) as unknown as DbMessagingConnectionRow[];

  const baseDedupe = options?.dedupeKey || '';
  let deliveredAny = false;

  for (const channel of channels) {
    const channelDedupe = baseDedupe ? `${baseDedupe}::${channel}` : '';
    if (channelDedupe) {
      const existing = db
        .prepare('SELECT id FROM automation_execution_logs WHERE dedupe_key = ?')
        .get(channelDedupe) as { id: string } | undefined;
      if (existing) continue;
    }

    if (channel === 'fcm') {
      const fcmRes = await dispatchFcmMedicationNotification({
        accountId: rule.account_id,
        profileId: rule.profile_id,
        medId: `auto-${rule.rule_type}`,
        medName: rule.title,
        dose: rule.schedule_time,
        timeLabel: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        clinicalNote: options?.customSummary || rule.description,
        targetScope: 'all',
        dedupeKey: channelDedupe,
      });
      if (fcmRes.ok) deliveredAny = true;
      recordAutomationExecutionLog({
        accountId: rule.account_id,
        profileId: rule.profile_id,
        ruleId: rule.id,
        ruleType: rule.rule_type,
        channel: 'fcm',
        recipientPreview: `${fcmRes.targetCount} device(s)`,
        status: fcmRes.ok ? 'sent' : 'skipped',
        messagePreview: messageBody,
        detail: fcmRes.logEntry.detail,
        dedupeKey: channelDedupe,
      });
      continue;
    }

    const targets = activeConnections.filter((c) => c.channel === channel && c.destination);
    if (targets.length === 0) {
      recordAutomationExecutionLog({
        accountId: rule.account_id,
        profileId: rule.profile_id,
        ruleId: rule.id,
        ruleType: rule.rule_type,
        channel,
        recipientPreview: 'Not connected',
        status: 'skipped',
        messagePreview: messageBody,
        detail: `No active ${channel} recipient paired for this care profile.`,
        dedupeKey: channelDedupe,
      });
      continue;
    }

    for (const target of targets) {
      const result =
        channel === 'whatsapp'
          ? await sendWhatsAppMessage(target.destination, messageBody)
          : await sendTelegramMessage(target.destination, messageBody);
      if (result.ok) deliveredAny = true;
      recordAutomationExecutionLog({
        accountId: rule.account_id,
        profileId: rule.profile_id,
        ruleId: rule.id,
        ruleType: rule.rule_type,
        channel,
        recipientPreview: maskDestinationPreview(channel, target.destination),
        status: result.status,
        messagePreview: messageBody,
        detail: result.detail,
        dedupeKey: channelDedupe ? `${channelDedupe}::${target.id}` : '',
      });
    }
  }

  const nowIso = new Date().toISOString();
  db.prepare('UPDATE automation_rules SET last_triggered_at = ?, updated_at = ? WHERE id = ?').run(
    nowIso,
    nowIso,
    rule.id,
  );

  return { deliveredAny };
}

let automationSchedulerRunning = false;
export async function runScheduledAutomationRulesSweep() {
  if (automationSchedulerRunning) return;
  automationSchedulerRunning = true;
  try {
    const enabledRules = db
      .prepare(
        `SELECT id, account_id, profile_id, rule_type, title, description, enabled, schedule_time,
                channels_json, timezone_offset_min, last_triggered_at, created_at, updated_at
         FROM automation_rules
         WHERE enabled = 1 AND rule_type IN ('med_reminder', 'dialysis_checkin', 'daily_digest')`,
      )
      .all() as unknown as DbAutomationRuleRow[];

    for (const rule of enabledRules) {
      const slotMin = parseSlotTimeToMinutes(rule.schedule_time);
      if (slotMin === null) continue;
      const clock = computeLocalClock(rule.timezone_offset_min);
      if (clock.minutesSinceMidnight < slotMin || clock.minutesSinceMidnight > slotMin + 1) {
        continue;
      }

      if (rule.rule_type === 'dialysis_checkin') {
        const hdDays = getProfileDialysisWeekdays(rule.account_id, rule.profile_id);
        if (!hdDays.has(clock.weekday)) continue;
      }

      const dedupeKey = `${rule.account_id}::${rule.profile_id}::${rule.rule_type}::${clock.dateKey}::${rule.schedule_time}`;
      await executeAutomationRule(rule, { dedupeKey });
    }
  } catch (err) {
    logger.error('automation_scheduler_sweep_failed', { errorName: err instanceof Error ? err.name : 'UnknownError' });
  } finally {
    automationSchedulerRunning = false;
  }
}

export async function handleInboundChatCommand(
  accountId: string,
  profileId: string,
  rawText: string,
): Promise<string> {
  const trimmed = rawText.trim();
  const cmd = trimmed.toLowerCase();

  const workspace = readWorkspaceRecords(accountId, profileId);
  const profileRow = db
    .prepare('SELECT profile_json FROM care_profiles WHERE id = ? AND account_id = ?')
    .get(profileId, accountId) as { profile_json: string } | undefined;

  let displayName = 'RenalCare Patient';
  let fluidLimit = 1000;
  let potassiumLimit = 2000;
  let dryWeightKg: number | null = null;

  if (profileRow) {
    try {
      const parsed = JSON.parse(profileRow.profile_json) as {
        displayName?: string;
        dryWeightKg?: number | null;
        defaultCadence?: string;
        targetsByCadence?: Record<
          string,
          { fluid?: { dailyLimit?: number }; potassium?: { dailyLimit?: number } }
        >;
      };
      displayName = parsed.displayName || displayName;
      dryWeightKg = parsed.dryWeightKg ?? null;
      const targets = pOrUndefined(parsed.defaultCadence, parsed.targetsByCadence);
      fluidLimit = targets?.fluid?.dailyLimit ?? fluidLimit;
      potassiumLimit = targets?.potassium?.dailyLimit ?? potassiumLimit;
    } catch {
      // Ignore profile parse error
    }
  }

  if (cmd === '/status' || cmd === 'status') {
    const fluidUsed = workspace.logs.reduce((s, l) => s + (Number(l.fluidMl) || 0), 0);
    const kUsed = workspace.logs.reduce((s, l) => s + (Number(l.potassiumMg) || 0), 0);
    const medCount = workspace.medications.length;
    return `RenalCare Status (${displayName})\n• Fluid logged: ${Math.round(fluidUsed)} / ${fluidLimit} mL\n• Potassium logged: ${Math.round(kUsed)} / ${potassiumLimit} mg\n• Medications tracked: ${medCount}\nCommands: /taken, /fluid 250, /weight 70.5`;
  }

  if (cmd === '/taken' || cmd === 'taken') {
    const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    let updatedMedName = '';
    const nextMeds = workspace.medications.map((med) => {
      if (updatedMedName) return med;
      const times = Array.isArray(med.scheduledTimes) ? (med.scheduledTimes as string[]) : [];
      const taken = Array.isArray(med.takenTimesToday) ? (med.takenTimesToday as string[]) : [];
      const nextSlot = times.find((slot) => !taken.includes(slot));
      if (!nextSlot) return med;
      updatedMedName = `${String(med.name)} (${nextSlot})`;
      return {
        ...med,
        takenTimesToday: [...taken, nextSlot],
      };
    });

    if (updatedMedName) {
      db.prepare(
        'UPDATE patient_workspace_records SET records_json = ?, updated_at = ? WHERE account_id = ? AND profile_id = ?',
      ).run(
        JSON.stringify({ ...workspace, medications: nextMeds }),
        new Date().toISOString(),
        accountId,
        profileId,
      );
      return `Logged dose at ${timeLabel}: ${updatedMedName} marked taken in your RenalCare workspace.`;
    }
    return `All scheduled medication slots in your RenalCare workspace are already marked taken today.`;
  }

  const fluidMatch = cmd.match(/^\/?fluid\s+(\d{1,4})(?:\s*ml)?$/i);
  if (fluidMatch) {
    const ml = Math.max(10, Math.min(3000, Number(fluidMatch[1])));
    const entry = {
      id: `log-chat-${crypto.randomUUID().slice(0, 8)}`,
      patientId: profileId,
      type: 'fluid',
      title: 'Quick Fluid Log (Messaging)',
      portionOrAmount: `${ml} mL`,
      timestampLabel: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      potassiumMg: 0,
      phosphorusMg: 0,
      sodiumMg: 0,
      proteinG: 0,
      fluidMl: ml,
      note: 'Logged via WhatsApp/Telegram command',
    };
    const nextLogs = [entry, ...workspace.logs];
    db.prepare(
      'UPDATE patient_workspace_records SET records_json = ?, updated_at = ? WHERE account_id = ? AND profile_id = ?',
    ).run(
      JSON.stringify({ ...workspace, logs: nextLogs }),
      new Date().toISOString(),
      accountId,
      profileId,
    );
    const totalFluid = nextLogs.reduce((s, l) => s + (Number(l.fluidMl) || 0), 0);
    return `Logged +${ml} mL fluid. Today's total: ${Math.round(totalFluid)} / ${fluidLimit} mL.`;
  }

  const weightMatch = cmd.match(/^\/?weight\s+(\d{2,3}(?:\.\d{1,2})?)(?:\s*kg)?$/i);
  if (weightMatch) {
    const wt = Math.max(20, Math.min(250, Number(weightMatch[1])));
    const entry = {
      id: `log-wt-${crypto.randomUUID().slice(0, 8)}`,
      patientId: profileId,
      type: 'weight',
      title: 'Weight Check-In (Messaging)',
      portionOrAmount: `${wt.toFixed(1)} kg`,
      timestampLabel: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      potassiumMg: 0,
      phosphorusMg: 0,
      sodiumMg: 0,
      proteinG: 0,
      fluidMl: 0,
      weightKg: wt,
      note: 'Logged via WhatsApp/Telegram command',
    };
    const nextLogs = [entry, ...workspace.logs];
    db.prepare(
      'UPDATE patient_workspace_records SET records_json = ?, updated_at = ? WHERE account_id = ? AND profile_id = ?',
    ).run(
      JSON.stringify({ ...workspace, logs: nextLogs }),
      new Date().toISOString(),
      accountId,
      profileId,
    );
    const dryNote = dryWeightKg ? ` (Target dry weight: ${dryWeightKg} kg)` : '';
    return `Recorded weight ${wt.toFixed(1)} kg${dryNote}.`;
  }

  return `RenalCare Bot Ready (${displayName}). Available commands:\n• /status — View fluid & potassium budget\n• /taken — Mark next scheduled medication taken\n• /fluid 250 — Log fluid intake (mL)\n• /weight 70.5 — Log morning weight (kg)`;
}
