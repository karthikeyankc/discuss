import Database from 'better-sqlite3';
import { migrate } from './migrate.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize database (DB_PATH overrides the default location in the project root)
const dbPath = process.env.DB_PATH || path.join(__dirname, '../../discuss.db');
const db = new Database(dbPath);

// The busy timeout comes first, so switching to WAL waits for another process
// that has the database open instead of failing with "database is locked".
db.pragma('busy_timeout = 5000');
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Bring the schema up to date. A failure changes nothing and stops the start,
// so the server never runs on a half-upgraded database.
try {
    migrate(db);
} catch (err) {
    console.error(`FATAL: Discuss couldn't upgrade its database at ${dbPath}. Nothing was changed. ${err.message}`);
    process.exit(1);
}

// Fold the -wal file into the database file. That covers the migration above,
// and any writes a previous run left there by exiting without closing the
// database.
db.pragma('wal_checkpoint(TRUNCATE)');

export default db;
