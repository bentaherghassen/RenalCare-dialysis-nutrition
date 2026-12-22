import { getTableColumns, type Migration } from '../migrator.ts';

export const migration0004EmailNotificationsAndAccountAlerts: Migration = {
  id: '0004_email_notifications_and_account_alerts',
  name: 'Create email notification logs and ensure legacy account/fcm columns exist',
  up(database) {
    database.exec(`
      CREATE TABLE IF NOT EXISTS email_notification_logs (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        email_type TEXT NOT NULL,
        recipient_email TEXT NOT NULL,
        subject TEXT NOT NULL,
        status TEXT NOT NULL,
        detail TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_email_logs_account
        ON email_notification_logs(account_id, created_at DESC);
    `);

    const accountCols = getTableColumns(database, 'accounts');
    if (!accountCols.has('auth_provider')) {
      database.exec("ALTER TABLE accounts ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'password'");
    }
    if (!accountCols.has('google_sub')) {
      database.exec('ALTER TABLE accounts ADD COLUMN google_sub TEXT');
    }
    if (!accountCols.has('login_alerts_enabled')) {
      database.exec('ALTER TABLE accounts ADD COLUMN login_alerts_enabled INTEGER NOT NULL DEFAULT 1');
    }
    database.exec(
      'CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_google_sub ON accounts(google_sub) WHERE google_sub IS NOT NULL',
    );

    const fcmLogCols = getTableColumns(database, 'fcm_dispatch_logs');
    if (!fcmLogCols.has('category')) {
      database.exec(
        "ALTER TABLE fcm_dispatch_logs ADD COLUMN category TEXT NOT NULL DEFAULT 'medication'",
      );
    }
  },
  down(database) {
    database.exec(`
      DROP INDEX IF EXISTS idx_email_logs_account;
      DROP TABLE IF EXISTS email_notification_logs;
    `);
  },
};
