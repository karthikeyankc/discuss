import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const schema = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql'), 'utf8');

// Columns added since the first release. schema.sql already has them, so a new
// database skips this list, and an older one gets each column it lacks. A new
// column goes in schema.sql and at the end of this list.
const COLUMNS = [
    ['domains', 'primary_color', 'TEXT'],
    ['domains', 'blocked_words', 'TEXT'],
    ['domains', 'smtp_host', 'TEXT'],
    ['domains', 'smtp_port', 'INTEGER DEFAULT 587'],
    ['domains', 'smtp_secure', 'INTEGER DEFAULT 0'],
    ['domains', 'smtp_user', 'TEXT'],
    ['domains', 'smtp_pass', 'TEXT'],
    ['domains', 'smtp_from', 'TEXT'],
    ['domains', 'notify_email', 'TEXT'],
    ['domains', 'notify_on_comment', 'INTEGER DEFAULT 0'],
    ['domains', 'notify_on_reply', 'INTEGER DEFAULT 0'],
    ['domains', 'allowed_origins', 'TEXT'],
    ['comments', 'content_raw', 'TEXT'],
    ['comments', 'edited_at', 'INTEGER'],
    ['comments', 'import_ref', 'TEXT'],
    // What a comment was rendered with, so turning a render plugin on or off re-renders the comments that need it.
    ['comments', 'render_key', 'TEXT'],
    // Why a comment is held, and the request details a spam plugin reports back with
    // a moderator's decision. The request details are deleted once a moderator decides.
    ['comments', 'moderation_reason', 'TEXT'],
    ['comments', 'request_ip', 'TEXT'],
    ['comments', 'request_ua', 'TEXT'],
    ['comments', 'request_referrer', 'TEXT'],
    ['domains', 'hold_for_review', 'INTEGER DEFAULT 0'],
    ['admins', 'token_version', 'INTEGER DEFAULT 0'],
    ['domains', 'notify_commenters', 'INTEGER DEFAULT 1'],
    ['domains', 'smtp_allow_insecure', 'INTEGER DEFAULT 0'],
    ['domains', 'smtp_from_address', 'TEXT'],
];

const INDEXES = `
    -- An imported comment is stored once per site, however many times its export is imported.
    CREATE UNIQUE INDEX IF NOT EXISTS idx_comments_import_ref ON comments (domain_id, import_ref) WHERE import_ref IS NOT NULL;
    -- Thread reads filter on the site and the post.
    CREATE INDEX IF NOT EXISTS idx_comments_domain_post ON comments (domain_id, post_url);
    -- Counting a comment's replies looks them up by parent.
    CREATE INDEX IF NOT EXISTS idx_comments_parent ON comments (parent_id);
`;

// Fixes to existing rows, each run once. user_version records the last one
// applied, so a new fix takes the next number.
const FIXES = [
    // 1. Rows from before v0.8.1, when these ran on every start.
    db => {
        // Comments from before content_raw get their HTML as the raw text. An admin edit replaces it.
        db.exec('UPDATE comments SET content_raw = content WHERE content_raw IS NULL');
        // Thread keys lose trailing slashes, and the home page is "/".
        db.exec("UPDATE comments SET post_url = CASE WHEN RTRIM(post_url, '/') = '' THEN '/' ELSE RTRIM(post_url, '/') END WHERE post_url LIKE '%/' AND post_url != '/'");
        db.exec("UPDATE comments SET post_url = '/' WHERE post_url = ''");
        // Browsers send hostnames in lowercase, so a domain saved as "Example.com" never matched.
        db.exec('UPDATE domains SET domain = lower(domain) WHERE domain != lower(domain) AND lower(domain) NOT IN (SELECT domain FROM domains)');
        // Comments written before domain_id existed go to the first site.
        const first = db.prepare('SELECT id FROM domains ORDER BY id LIMIT 1').get();
        if (first) db.prepare('UPDATE comments SET domain_id = ? WHERE domain_id = 0').run(first.id);
    },
];

// Brings a database of any earlier version up to date in one transaction, so a
// failure leaves it exactly as it was and the error stops the start.
export function migrate(db) {
    const columns = table => new Set(db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name));
    db.transaction(() => {
        db.exec(schema);
        for (const [table, column, definition] of COLUMNS) {
            if (!columns(table).has(column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
        }
        // fav_count was never written or shown. Likes come back with the engagement plugin.
        if (columns('comments').has('fav_count')) db.exec('ALTER TABLE comments DROP COLUMN fav_count');
        db.exec(INDEXES);
        const applied = db.pragma('user_version', { simple: true });
        for (let i = applied; i < FIXES.length; i++) FIXES[i](db);
        if (applied < FIXES.length) db.pragma(`user_version = ${FIXES.length}`);
    }).immediate();
}
