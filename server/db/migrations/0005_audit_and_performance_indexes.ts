import type { Migration } from '../migrator.ts';

export const migration0005AuditAndPerformanceIndexes: Migration = {
  id: '0005_audit_and_performance_indexes',
  name: 'Add composite indexes for multi-profile lookups, push logs, and email audits',
  up(database) {
    database.exec(`
      CREATE INDEX IF NOT EXISTS idx_care_profiles_account
        ON care_profiles(account_id, created_at ASC);

      CREATE INDEX IF NOT EXISTS idx_fcm_devices_profile
        ON fcm_device_tokens(account_id, profile_id, enabled);

      CREATE INDEX IF NOT EXISTS idx_fcm_logs_category_created
        ON fcm_dispatch_logs(account_id, category, created_at DESC);

      CREATE INDEX IF NOT EXISTS idx_email_logs_type_created
        ON email_notification_logs(account_id, email_type, created_at DESC);
    `);
  },
  down(database) {
    database.exec(`
      DROP INDEX IF EXISTS idx_email_logs_type_created;
      DROP INDEX IF EXISTS idx_fcm_logs_category_created;
      DROP INDEX IF EXISTS idx_fcm_devices_profile;
      DROP INDEX IF EXISTS idx_care_profiles_account;
    `);
  },
};
