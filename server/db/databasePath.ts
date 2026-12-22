import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { DB_PATH, DEFAULT_DB_PATH, LEGACY_DB_PATH } from '../config/env.ts';
import { logger } from '../shared/logger.ts';

export function copyLegacyDatabaseIfNeeded(
  destinationPath: string,
  legacyPath: string,
  defaultPath: string,
): boolean {
  if (
    destinationPath !== defaultPath ||
    destinationPath === legacyPath ||
    existsSync(destinationPath) ||
    !existsSync(legacyPath)
  ) {
    return false;
  }

  mkdirSync(path.dirname(destinationPath), { recursive: true });
  copyFileSync(legacyPath, destinationPath);
  for (const suffix of ['-wal', '-shm', '-journal']) {
    const legacySidecar = `${legacyPath}${suffix}`;
    if (existsSync(legacySidecar)) {
      copyFileSync(legacySidecar, `${destinationPath}${suffix}`);
    }
  }
  return true;
}

export function prepareDatabasePath() {
  mkdirSync(path.dirname(DB_PATH), { recursive: true });
  if (copyLegacyDatabaseIfNeeded(DB_PATH, LEGACY_DB_PATH, DEFAULT_DB_PATH)) {
    logger.warn('legacy_sqlite_database_copied_to_persistent_path');
  }
}
