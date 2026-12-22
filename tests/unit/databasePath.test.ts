import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { copyLegacyDatabaseIfNeeded } from '../../server/db/databasePath.ts';

describe('SQLite persistent database path migration', () => {
  it('copies a legacy database and its WAL sidecar only when using the new default path', () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'renalcare-db-path-'));
    try {
      const legacy = path.join(root, 'renalcare.db');
      const destination = path.join(root, 'data', 'renalcare.db');
      writeFileSync(legacy, 'legacy-db');
      writeFileSync(`${legacy}-wal`, 'legacy-wal');

      assert.equal(copyLegacyDatabaseIfNeeded(destination, legacy, destination), true);
      assert.equal(readFileSync(destination, 'utf8'), 'legacy-db');
      assert.equal(readFileSync(`${destination}-wal`, 'utf8'), 'legacy-wal');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('does not copy a legacy production database into a custom test or override path', () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'renalcare-db-custom-'));
    try {
      const legacy = path.join(root, 'renalcare.db');
      const custom = path.join(root, 'tests', 'integration.db');
      const defaultPath = path.join(root, 'data', 'renalcare.db');
      writeFileSync(legacy, 'legacy-db');

      assert.equal(copyLegacyDatabaseIfNeeded(custom, legacy, defaultPath), false);
      assert.equal(existsSync(custom), false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
