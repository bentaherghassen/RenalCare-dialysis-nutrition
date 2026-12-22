import type { Migration } from '../migrator.ts';

export const migration0002FcmPushAndDialysis: Migration = {
  id: '0002_fcm_push_and_dialysis',
  name: 'Create FCM device tokens, medication schedules, dispatch logs, and dialysis schedule tables',
  up(database) {
    database.exec(`
      CREATE TABLE IF NOT EXISTS fcm_device_tokens (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        profile_id TEXT NOT NULL,
        token TEXT NOT NULL,
        platform TEXT NOT NULL,
        device_label TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        last_seen_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(account_id, token),
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_fcm_tokens_account
        ON fcm_device_tokens(account_id, enabled);

      CREATE TABLE IF NOT EXISTS fcm_medication_schedules (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        profile_id TEXT NOT NULL,
        med_id TEXT NOT NULL,
        med_name TEXT NOT NULL,
        dose TEXT NOT NULL,
        frequency TEXT NOT NULL,
        scheduled_times_json TEXT NOT NULL,
        taken_times_today_json TEXT NOT NULL,
        taken_date TEXT NOT NULL,
        timezone_offset_min INTEGER NOT NULL DEFAULT 0,
        reminder_enabled INTEGER NOT NULL DEFAULT 1,
        clinical_note TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(account_id, profile_id, med_id),
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_fcm_meds_account
        ON fcm_medication_schedules(account_id, profile_id, reminder_enabled);

      CREATE TABLE IF NOT EXISTS fcm_dispatch_logs (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        profile_id TEXT NOT NULL,
        med_id TEXT NOT NULL,
        med_name TEXT NOT NULL,
        time_label TEXT NOT NULL,
        dedupe_key TEXT NOT NULL,
        status TEXT NOT NULL,
        sent_count INTEGER NOT NULL DEFAULT 0,
        target_count INTEGER NOT NULL DEFAULT 0,
        detail TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'medication',
        created_at TEXT NOT NULL,
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_fcm_logs_account
        ON fcm_dispatch_logs(account_id, created_at DESC);

      CREATE UNIQUE INDEX IF NOT EXISTS idx_fcm_logs_dedupe
        ON fcm_dispatch_logs(dedupe_key) WHERE dedupe_key <> '';

      CREATE TABLE IF NOT EXISTS fcm_dialysis_schedules (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        profile_id TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        modality TEXT NOT NULL DEFAULT 'HD',
        schedule_label TEXT NOT NULL DEFAULT 'Mon / Wed / Fri',
        weekdays_json TEXT NOT NULL DEFAULT '[1,3,5]',
        session_time TEXT NOT NULL DEFAULT '07:30 AM',
        lead_minutes INTEGER NOT NULL DEFAULT 60,
        timezone_offset_min INTEGER NOT NULL DEFAULT 0,
        dry_weight_kg REAL,
        access_type TEXT NOT NULL DEFAULT 'AV Fistula',
        updated_at TEXT NOT NULL,
        UNIQUE(account_id, profile_id),
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_fcm_dialysis_account
        ON fcm_dialysis_schedules(account_id, profile_id, enabled);
    `);
  },
  down(database) {
    database.exec(`
      DROP INDEX IF EXISTS idx_fcm_dialysis_account;
      DROP TABLE IF EXISTS fcm_dialysis_schedules;
      DROP INDEX IF EXISTS idx_fcm_logs_dedupe;
      DROP INDEX IF EXISTS idx_fcm_logs_account;
      DROP TABLE IF EXISTS fcm_dispatch_logs;
      DROP INDEX IF EXISTS idx_fcm_meds_account;
      DROP TABLE IF EXISTS fcm_medication_schedules;
      DROP INDEX IF EXISTS idx_fcm_tokens_account;
      DROP TABLE IF EXISTS fcm_device_tokens;
    `);
  },
};
