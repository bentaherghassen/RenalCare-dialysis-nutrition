import { DatabaseSync } from 'node:sqlite';
import { DB_PATH } from '../config/env.ts';
import { prepareDatabasePath } from './databasePath.ts';
import { MIGRATIONS } from './migrations/index.ts';
import {
  getMigrationStatus,
  rollbackLastMigration,
  runMigrations,
} from './migrator.ts';

const command = (process.argv[2] || 'up').toLowerCase();
prepareDatabasePath();
const database = new DatabaseSync(DB_PATH);

try {
  if (command === 'status') {
    const report = getMigrationStatus(database, MIGRATIONS);
    console.log(
      JSON.stringify(
        {
          database: DB_PATH,
          appliedCount: report.applied.length,
          pendingCount: report.pending.length,
          applied: report.applied,
          pending: report.pending,
        },
        null,
        2,
      ),
    );
  } else if (command === 'down' || command === 'rollback') {
    const result = rollbackLastMigration(database, MIGRATIONS);
    console.log(JSON.stringify({ database: DB_PATH, ...result }, null, 2));
  } else if (command === 'up' || command === 'migrate') {
    const result = runMigrations(database, MIGRATIONS);
    console.log(JSON.stringify({ database: DB_PATH, ...result }, null, 2));
  } else {
    console.error(`Unknown migration command "${command}". Use: up | status | down`);
    process.exitCode = 1;
  }
} finally {
  database.close();
}
