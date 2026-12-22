import type { Migration } from '../migrator.ts';

export const migration0001InitialCoreSchema: Migration = {
  id: '0001_initial_core_schema',
  name: 'Create core accounts, care profiles, password resets, and patient workspace tables',
  up(database) {
    database.exec(`
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        password_salt TEXT NOT NULL,
        auth_provider TEXT NOT NULL DEFAULT 'password',
        google_sub TEXT,
        login_alerts_enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS care_profiles (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        profile_json TEXT NOT NULL,
        quick_contacts_json TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS password_reset_tokens (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        email TEXT NOT NULL,
        code_hash TEXT NOT NULL,
        code_salt TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        expires_at INTEGER NOT NULL,
        used_at TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_password_reset_email
        ON password_reset_tokens(email, used_at);

      CREATE TABLE IF NOT EXISTS patient_workspace_records (
        account_id TEXT NOT NULL,
        profile_id TEXT NOT NULL,
        records_json TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (account_id, profile_id),
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
      );
    `);
  },
  down(database) {
    database.exec(`
      DROP TABLE IF EXISTS patient_workspace_records;
      DROP INDEX IF EXISTS idx_password_reset_email;
      DROP TABLE IF EXISTS password_reset_tokens;
      DROP TABLE IF EXISTS care_profiles;
      DROP TABLE IF EXISTS accounts;
    `);
  },
};
