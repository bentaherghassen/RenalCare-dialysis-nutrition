import crypto from 'crypto';
import type { DatabaseSync } from 'node:sqlite';
import { assertSafeSqlIdentifier } from '../shared/sqlSecurity.ts';

export interface Migration {
  id: string;
  name: string;
  up: (database: DatabaseSync) => void;
  down?: (database: DatabaseSync) => void;
}

export interface AppliedMigrationRecord {
  id: string;
  name: string;
  checksum: string;
  applied_at: string;
}

export interface MigrationRunResult {
  applied: string[];
  skipped: string[];
  total: number;
}

export interface MigrationRollbackResult {
  rolledBack: string | null;
}

export interface MigrationStatusReport {
  applied: AppliedMigrationRecord[];
  pending: Array<{ id: string; name: string }>;
}

function computeMigrationChecksum(migration: Migration): string {
  return crypto
    .createHash('sha256')
    .update(`${migration.id}:${migration.name}:${migration.up.toString()}`)
    .digest('hex')
    .slice(0, 16);
}

export function ensureMigrationsTable(database: DatabaseSync): void {
  database.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS _schema_migrations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      checksum TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);
}

const KNOWN_SCHEMA_TABLES = new Set([
  '_schema_migrations',
  'accounts',
  'password_reset_tokens',
  'care_profiles',
  'patient_workspace_records',
  'fcm_device_tokens',
  'fcm_medication_schedules',
  'fcm_dispatch_logs',
  'fcm_dialysis_schedules',
  'email_notification_logs',
  'messaging_connections',
  'automation_rules',
  'automation_execution_logs',
  'revoked_session_tokens',
]);

export function getTableColumns(database: DatabaseSync, tableName: string): Set<string> {
  const safeTable = assertSafeSqlIdentifier(tableName, KNOWN_SCHEMA_TABLES);
  const rows = database
    .prepare(`PRAGMA table_info(${safeTable})`)
    .all() as Array<{ name: string }>;
  return new Set(rows.map((row) => row.name));
}

function validateAppliedMigrationHistory(appliedRows: AppliedMigrationRecord[], migrations: readonly Migration[]): void {
  for (const record of appliedRows) {
    const known = migrations.find((migration) => migration.id === record.id);
    if (!known) throw new Error('Database contains unknown migration "' + record.id + '".');
    const expectedChecksum = computeMigrationChecksum(known);
    if (record.name !== known.name || record.checksum !== expectedChecksum) {
      throw new Error('Applied migration "' + record.id + '" does not match the checked-in migration. Restore the original migration and add a new forward migration instead of editing applied migrations.');
    }
  }
}

export function runMigrations(
  database: DatabaseSync,
  migrations: readonly Migration[],
): MigrationRunResult {
  ensureMigrationsTable(database);

  const appliedRows = database
    .prepare('SELECT id, name, checksum, applied_at FROM _schema_migrations ORDER BY id ASC')
    .all() as unknown as AppliedMigrationRecord[];
  const appliedMap = new Map(appliedRows.map((row) => [row.id, row]));

  validateAppliedMigrationHistory(appliedRows, migrations);

  const applied: string[] = [];
  const skipped: string[] = [];

  for (const migration of migrations) {
    if (appliedMap.has(migration.id)) {
      skipped.push(migration.id);
      continue;
    }

    const checksum = computeMigrationChecksum(migration);
    database.exec('BEGIN IMMEDIATE');
    try {
      migration.up(database);
      database
        .prepare(
          'INSERT INTO _schema_migrations (id, name, checksum, applied_at) VALUES (?, ?, ?, ?)',
        )
        .run(migration.id, migration.name, checksum, new Date().toISOString());
      database.exec('COMMIT');
      applied.push(migration.id);
    } catch (err) {
      database.exec('ROLLBACK');
      throw err;
    }
  }

  return {
    applied,
    skipped,
    total: migrations.length,
  };
}

export function rollbackLastMigration(
  database: DatabaseSync,
  migrations: readonly Migration[],
): MigrationRollbackResult {
  ensureMigrationsTable(database);

  const appliedRows = database
    .prepare('SELECT id, name, checksum, applied_at FROM _schema_migrations ORDER BY id ASC')
    .all() as unknown as AppliedMigrationRecord[];
  validateAppliedMigrationHistory(appliedRows, migrations);
  const lastApplied = appliedRows[appliedRows.length - 1];

  if (!lastApplied) {
    return { rolledBack: null };
  }

  const target = migrations.find((m) => m.id === lastApplied.id);
  if (!target) {
    throw new Error(`Cannot roll back unknown migration "${lastApplied.id}".`);
  }
  if (!target.down) {
    throw new Error(`Migration "${lastApplied.id}" does not define a rollback handler.`);
  }

  database.exec('BEGIN IMMEDIATE');
  try {
    target.down(database);
    database.prepare('DELETE FROM _schema_migrations WHERE id = ?').run(target.id);
    database.exec('COMMIT');
    return { rolledBack: target.id };
  } catch (err) {
    database.exec('ROLLBACK');
    throw err;
  }
}

export function getMigrationStatus(
  database: DatabaseSync,
  migrations: readonly Migration[],
): MigrationStatusReport {
  ensureMigrationsTable(database);
  const applied = database
    .prepare('SELECT id, name, checksum, applied_at FROM _schema_migrations ORDER BY id ASC')
    .all() as unknown as AppliedMigrationRecord[];
  validateAppliedMigrationHistory(applied, migrations);
  const appliedIds = new Set(applied.map((row) => row.id));
  const pending = migrations
    .filter((m) => !appliedIds.has(m.id))
    .map((m) => ({ id: m.id, name: m.name }));
  return { applied, pending };
}
