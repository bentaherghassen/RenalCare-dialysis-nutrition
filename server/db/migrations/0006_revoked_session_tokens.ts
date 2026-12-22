import type { Migration } from '../migrator.ts';

export const migration0006RevokedSessionTokens: Migration = {
  id: '0006_revoked_session_tokens',
  name: 'Add hashed per-session token revocation records',
  up(database) {
    database.exec(`
      CREATE TABLE IF NOT EXISTS revoked_session_tokens (
        token_hash TEXT PRIMARY KEY,
        expires_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_revoked_session_tokens_expires
        ON revoked_session_tokens(expires_at);
    `);
  },
  down(database) {
    database.exec(`
      DROP INDEX IF EXISTS idx_revoked_session_tokens_expires;
      DROP TABLE IF EXISTS revoked_session_tokens;
    `);
  },
};
