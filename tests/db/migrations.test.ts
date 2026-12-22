import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';
import { MIGRATIONS } from '../../server/db/migrations/index.ts';
import {
  getMigrationStatus,
  rollbackLastMigration,
  runMigrations,
} from '../../server/db/migrator.ts';

describe('versioned SQLite migrations', () => {
  it('applies all migrations cleanly on an empty database and stays idempotent', () => {
    const memDb = new DatabaseSync(':memory:');
    try {
      const firstRun = runMigrations(memDb, MIGRATIONS);
      assert.equal(firstRun.applied.length, MIGRATIONS.length);
      assert.equal(firstRun.skipped.length, 0);

      const secondRun = runMigrations(memDb, MIGRATIONS);
      assert.equal(secondRun.applied.length, 0);
      assert.equal(secondRun.skipped.length, MIGRATIONS.length);

      const status = getMigrationStatus(memDb, MIGRATIONS);
      assert.equal(status.applied.length, MIGRATIONS.length);
      assert.equal(status.pending.length, 0);

      const tables = memDb
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name ASC")
        .all() as Array<{ name: string }>;
      const tableNames = new Set(tables.map((t) => t.name));

      for (const expectedTable of [
        '_schema_migrations',
        'accounts',
        'care_profiles',
        'password_reset_tokens',
        'patient_workspace_records',
        'fcm_device_tokens',
        'fcm_medication_schedules',
        'fcm_dispatch_logs',
        'fcm_dialysis_schedules',
        'messaging_connections',
        'automation_rules',
        'automation_execution_logs',
        'email_notification_logs',
      ]) {
        assert.ok(tableNames.has(expectedTable), `Missing migrated table ${expectedTable}`);
      }
    } finally {
      memDb.close();
    }
  });

  it('upgrades a legacy pre-migration database without losing existing patient accounts', () => {
    const legacyDb = new DatabaseSync(':memory:');
    try {
      legacyDb.exec(`
        CREATE TABLE accounts (
          id TEXT PRIMARY KEY,
          full_name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          password_salt TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        INSERT INTO accounts (id, full_name, email, password_hash, password_salt, created_at)
        VALUES ('acc-legacy', 'Legacy Patient', 'legacy@example.com', 'hash', 'salt', '2026-01-01T00:00:00.000Z');

        CREATE TABLE fcm_dispatch_logs (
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
          created_at TEXT NOT NULL
        );
      `);

      const runResult = runMigrations(legacyDb, MIGRATIONS);
      assert.equal(runResult.applied.length, MIGRATIONS.length);

      const migratedAccount = legacyDb
        .prepare(
          'SELECT id, email, auth_provider, login_alerts_enabled FROM accounts WHERE id = ?',
        )
        .get('acc-legacy') as {
        id: string;
        email: string;
        auth_provider: string;
        login_alerts_enabled: number;
      };
      assert.equal(migratedAccount.email, 'legacy@example.com');
      assert.equal(migratedAccount.auth_provider, 'password');
      assert.equal(migratedAccount.login_alerts_enabled, 1);

      const fcmCols = legacyDb
        .prepare('PRAGMA table_info(fcm_dispatch_logs)')
        .all() as Array<{ name: string }>;
      assert.ok(fcmCols.some((col) => col.name === 'category'));
    } finally {
      legacyDb.close();
    }
  });

  it('fails safely when an applied migration checksum has drifted', () => {
    const memDb = new DatabaseSync(':memory:');
    try {
      runMigrations(memDb, MIGRATIONS);
      memDb.prepare('UPDATE _schema_migrations SET checksum = ? WHERE id = ?').run('tampered-checksum', MIGRATIONS[0].id);
      assert.throws(() => runMigrations(memDb, MIGRATIONS), /does not match the checked-in migration/);
      assert.throws(() => getMigrationStatus(memDb, MIGRATIONS), /does not match the checked-in migration/);
    } finally {
      memDb.close();
    }
  });

  it('rolls back and reapplies the latest migration cleanly', () => {
    const memDb = new DatabaseSync(':memory:');
    try {
      runMigrations(memDb, MIGRATIONS);
      const rolled = rollbackLastMigration(memDb, MIGRATIONS);
      assert.equal(rolled.rolledBack, MIGRATIONS[MIGRATIONS.length - 1].id);

      const midStatus = getMigrationStatus(memDb, MIGRATIONS);
      assert.equal(midStatus.applied.length, MIGRATIONS.length - 1);
      assert.equal(midStatus.pending.length, 1);

      const reapplied = runMigrations(memDb, MIGRATIONS);
      assert.deepEqual(reapplied.applied, [MIGRATIONS[MIGRATIONS.length - 1].id]);
    } finally {
      memDb.close();
    }
  });
});
