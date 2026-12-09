import Database from 'better-sqlite3';
import fs from 'fs';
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

// Initialize schema if not exists
const schemaPath = path.join(__dirname, 'schema.sql');
const schema = fs.readFileSync(schemaPath, 'utf8');
db.exec(schema);

// Migrations
try { db.exec('ALTER TABLE domains ADD COLUMN primary_color TEXT'); } catch {}
try { db.exec('ALTER TABLE domains ADD COLUMN blocked_words TEXT'); } catch {}
try { db.exec('ALTER TABLE domains ADD COLUMN smtp_host TEXT'); } catch {}
try { db.exec('ALTER TABLE domains ADD COLUMN smtp_port INTEGER DEFAULT 587'); } catch {}
try { db.exec('ALTER TABLE domains ADD COLUMN smtp_secure INTEGER DEFAULT 0'); } catch {}
try { db.exec('ALTER TABLE domains ADD COLUMN smtp_user TEXT'); } catch {}
try { db.exec('ALTER TABLE domains ADD COLUMN smtp_pass TEXT'); } catch {}
try { db.exec('ALTER TABLE domains ADD COLUMN smtp_from TEXT'); } catch {}
try { db.exec('ALTER TABLE domains ADD COLUMN notify_email TEXT'); } catch {}
try { db.exec('ALTER TABLE domains ADD COLUMN notify_on_comment INTEGER DEFAULT 0'); } catch {}
try { db.exec('ALTER TABLE domains ADD COLUMN notify_on_reply INTEGER DEFAULT 0'); } catch {}
try { db.exec('ALTER TABLE domains ADD COLUMN allowed_origins TEXT'); } catch {}
try { db.exec('ALTER TABLE comments ADD COLUMN content_raw TEXT'); } catch {}
try { db.exec('ALTER TABLE comments ADD COLUMN edited_at INTEGER'); } catch {}
try { db.exec('ALTER TABLE comments ADD COLUMN import_ref TEXT'); } catch {}
// What a comment was rendered with, so turning a render plugin on or off re-renders the comments that need it.
try { db.exec('ALTER TABLE comments ADD COLUMN render_key TEXT'); } catch {}
// Why a comment is held, and the request details a spam plugin reports back with
// a moderator's decision. The request details are deleted once a moderator decides.
try { db.exec('ALTER TABLE comments ADD COLUMN moderation_reason TEXT'); } catch {}
try { db.exec('ALTER TABLE comments ADD COLUMN request_ip TEXT'); } catch {}
try { db.exec('ALTER TABLE comments ADD COLUMN request_ua TEXT'); } catch {}
try { db.exec('ALTER TABLE comments ADD COLUMN request_referrer TEXT'); } catch {}
try { db.exec('ALTER TABLE domains ADD COLUMN hold_for_review INTEGER DEFAULT 0'); } catch {}
try { db.exec('ALTER TABLE admins ADD COLUMN token_version INTEGER DEFAULT 0'); } catch {}
try { db.exec('ALTER TABLE domains ADD COLUMN notify_commenters INTEGER DEFAULT 1'); } catch {}
try { db.exec('ALTER TABLE domains ADD COLUMN smtp_allow_insecure INTEGER DEFAULT 0'); } catch {}
try { db.exec('ALTER TABLE domains ADD COLUMN smtp_from_address TEXT'); } catch {}
// An imported comment is stored once per site, however many times its export is imported.
try { db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_comments_import_ref ON comments (domain_id, import_ref) WHERE import_ref IS NOT NULL'); } catch {}
// Backfill: existing rows get content (rendered HTML) as their raw value — not ideal
// but recoverable; any admin edit will replace it with true markdown going forward.
try { db.exec("UPDATE comments SET content_raw = content WHERE content_raw IS NULL"); } catch {}

// Normalize post_url: strip trailing slashes so /guestbook and /guestbook/ resolve to the same post.
// The home page keeps "/" as its key, since an empty key can't be read back.
try { db.exec("UPDATE comments SET post_url = CASE WHEN RTRIM(post_url, '/') = '' THEN '/' ELSE RTRIM(post_url, '/') END WHERE post_url LIKE '%/' AND post_url != '/'"); } catch {}
try { db.exec("UPDATE comments SET post_url = '/' WHERE post_url = ''"); } catch {}
// Browsers send hostnames in lowercase, so a domain saved as "Example.com" never matched.
try { db.exec("UPDATE domains SET domain = lower(domain) WHERE domain != lower(domain) AND lower(domain) NOT IN (SELECT domain FROM domains)"); } catch {}

// Backfill comments that were written before domain_id was wired up (domain_id = 0).
// Assigns them to the first domain in the database so they show up in the admin.
// Safe to run repeatedly — only touches rows where domain_id is 0 or orphaned.
try {
    const firstDomain = db.prepare('SELECT id FROM domains ORDER BY id ASC LIMIT 1').get();
    if (firstDomain) {
        db.prepare(`
            UPDATE comments SET domain_id = ?
            WHERE domain_id = 0
               OR domain_id NOT IN (SELECT id FROM domains)
        `).run(firstDomain.id);
    }
} catch {}

// fav_count was never written or shown. Likes come back with the engagement plugin.
try { db.exec('ALTER TABLE comments DROP COLUMN fav_count'); } catch {}

// Thread reads filter on the site and the post. Without this index every read
// scans the whole comments table.
try { db.exec('CREATE INDEX IF NOT EXISTS idx_comments_domain_post ON comments (domain_id, post_url)'); } catch {}
// Counting a comment's replies looks them up by parent.
try { db.exec('CREATE INDEX IF NOT EXISTS idx_comments_parent ON comments (parent_id)'); } catch {}

// Fold the -wal file into the database file. That covers the migrations above,
// and any writes a previous run left there by exiting without closing the
// database.
db.pragma('wal_checkpoint(TRUNCATE)');

export default db;
