import type { Migration } from '../migrator.ts';
import { migration0001InitialCoreSchema } from './0001_initial_core_schema.ts';
import { migration0002FcmPushAndDialysis } from './0002_fcm_push_and_dialysis.ts';
import { migration0003MessagingAndAutomations } from './0003_messaging_and_automations.ts';
import { migration0004EmailNotificationsAndAccountAlerts } from './0004_email_notifications_and_account_alerts.ts';
import { migration0005AuditAndPerformanceIndexes } from './0005_audit_and_performance_indexes.ts';
import { migration0006RevokedSessionTokens } from './0006_revoked_session_tokens.ts';

export const MIGRATIONS: readonly Migration[] = [
  migration0001InitialCoreSchema,
  migration0002FcmPushAndDialysis,
  migration0003MessagingAndAutomations,
  migration0004EmailNotificationsAndAccountAlerts,
  migration0005AuditAndPerformanceIndexes,
  migration0006RevokedSessionTokens,
];
