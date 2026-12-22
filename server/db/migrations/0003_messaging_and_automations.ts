import type { Migration } from '../migrator.ts';

export const migration0003MessagingAndAutomations: Migration = {
  id: '0003_messaging_and_automations',
  name: 'Create WhatsApp/Telegram messaging connections, automation rules, and execution logs',
  up(database) {
    database.exec(`
      CREATE TABLE IF NOT EXISTS messaging_connections (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        profile_id TEXT NOT NULL,
        channel TEXT NOT NULL,
        destination TEXT NOT NULL,
        display_label TEXT NOT NULL,
        verified INTEGER NOT NULL DEFAULT 0,
        link_code TEXT,
        enabled INTEGER NOT NULL DEFAULT 1,
        last_inbound_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_messaging_account
        ON messaging_connections(account_id, profile_id, channel);

      CREATE UNIQUE INDEX IF NOT EXISTS idx_messaging_link_code
        ON messaging_connections(link_code) WHERE link_code IS NOT NULL AND link_code <> '';

      CREATE TABLE IF NOT EXISTS automation_rules (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        profile_id TEXT NOT NULL,
        rule_type TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        schedule_time TEXT NOT NULL,
        channels_json TEXT NOT NULL,
        timezone_offset_min INTEGER NOT NULL DEFAULT 0,
        last_triggered_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(account_id, profile_id, rule_type),
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_automation_rules_account
        ON automation_rules(account_id, profile_id, enabled);

      CREATE TABLE IF NOT EXISTS automation_execution_logs (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        profile_id TEXT NOT NULL,
        rule_id TEXT NOT NULL,
        rule_type TEXT NOT NULL,
        channel TEXT NOT NULL,
        recipient_preview TEXT NOT NULL,
        status TEXT NOT NULL,
        message_preview TEXT NOT NULL,
        detail TEXT NOT NULL,
        dedupe_key TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_automation_logs_account
        ON automation_execution_logs(account_id, created_at DESC);

      CREATE UNIQUE INDEX IF NOT EXISTS idx_automation_logs_dedupe
        ON automation_execution_logs(dedupe_key) WHERE dedupe_key <> '';
    `);
  },
  down(database) {
    database.exec(`
      DROP INDEX IF EXISTS idx_automation_logs_dedupe;
      DROP INDEX IF EXISTS idx_automation_logs_account;
      DROP TABLE IF EXISTS automation_execution_logs;
      DROP INDEX IF EXISTS idx_automation_rules_account;
      DROP TABLE IF EXISTS automation_rules;
      DROP INDEX IF EXISTS idx_messaging_link_code;
      DROP INDEX IF EXISTS idx_messaging_account;
      DROP TABLE IF EXISTS messaging_connections;
    `);
  },
};
