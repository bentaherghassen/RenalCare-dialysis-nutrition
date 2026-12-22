import { DatabaseSync } from 'node:sqlite';
import { DB_PATH } from '../config/env.ts';
import { MIGRATIONS } from './migrations/index.ts';
import { runMigrations } from './migrator.ts';
import { prepareDatabasePath } from './databasePath.ts';

prepareDatabasePath();

export const db = new DatabaseSync(DB_PATH);

runMigrations(db, MIGRATIONS);

export interface DbAccountRow {
  id: string;
  full_name: string;
  email: string;
  password_hash: string;
  password_salt: string;
  auth_provider: string;
  google_sub: string | null;
  login_alerts_enabled?: number;
  created_at: string;
}

export interface DbPasswordResetRow {
  id: string;
  account_id: string;
  email: string;
  code_hash: string;
  code_salt: string;
  attempts: number;
  expires_at: number;
  used_at: string | null;
  created_at: string;
}

export interface DbCareProfileRow {
  id: string;
  account_id: string;
  profile_json: string;
  quick_contacts_json: string | null;
  created_at: string;
}

export interface DbFcmDeviceRow {
  id: string;
  account_id: string;
  profile_id: string;
  token: string;
  platform: 'android' | 'ios' | 'web';
  device_label: string;
  enabled: number;
  last_seen_at: string;
  created_at: string;
}

export interface DbFcmMedicationRow {
  id: string;
  account_id: string;
  profile_id: string;
  med_id: string;
  med_name: string;
  dose: string;
  frequency: string;
  scheduled_times_json: string;
  taken_times_today_json: string;
  taken_date: string;
  timezone_offset_min: number;
  reminder_enabled: number;
  clinical_note: string;
  updated_at: string;
}

export interface DbFcmDispatchLogRow {
  id: string;
  account_id: string;
  profile_id: string;
  med_id: string;
  med_name: string;
  time_label: string;
  dedupe_key: string;
  status: 'sent' | 'partial' | 'skipped' | 'failed';
  sent_count: number;
  target_count: number;
  detail: string;
  category?: 'medication' | 'binder' | 'hemodialysis';
  created_at: string;
}

export interface DbFcmDialysisScheduleRow {
  id: string;
  account_id: string;
  profile_id: string;
  enabled: number;
  modality: string;
  schedule_label: string;
  weekdays_json: string;
  session_time: string;
  lead_minutes: number;
  timezone_offset_min: number;
  dry_weight_kg: number | null;
  access_type: string;
  updated_at: string;
}

export interface DbEmailNotificationLogRow {
  id: string;
  account_id: string;
  email_type: 'welcome' | 'login_alert' | 'password_reset' | 'security_change';
  recipient_email: string;
  subject: string;
  status: 'sent' | 'skipped' | 'failed';
  detail: string;
  created_at: string;
}

export interface DbMessagingConnectionRow {
  id: string;
  account_id: string;
  profile_id: string;
  channel: 'whatsapp' | 'telegram';
  destination: string;
  display_label: string;
  verified: number;
  link_code: string | null;
  enabled: number;
  last_inbound_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbAutomationRuleRow {
  id: string;
  account_id: string;
  profile_id: string;
  rule_type:
    | 'med_reminder'
    | 'lab_threshold_alert'
    | 'dialysis_checkin'
    | 'fluid_cap_warning'
    | 'daily_digest';
  title: string;
  description: string;
  enabled: number;
  schedule_time: string;
  channels_json: string;
  timezone_offset_min: number;
  last_triggered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbAutomationLogRow {
  id: string;
  account_id: string;
  profile_id: string;
  rule_id: string;
  rule_type: string;
  channel: string;
  recipient_preview: string;
  status: 'sent' | 'skipped' | 'failed';
  message_preview: string;
  detail: string;
  dedupe_key: string;
  created_at: string;
}
