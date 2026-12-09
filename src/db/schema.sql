CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    avatar_url TEXT,
    role TEXT DEFAULT 'admin',
    last_login INTEGER,
    token_version INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS domains (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    domain TEXT UNIQUE NOT NULL,
    site_name TEXT NOT NULL,
    honeypot_question TEXT,
    honeypot_answer TEXT,
    primary_color TEXT,
    blocked_words TEXT,
    smtp_host TEXT,
    smtp_port INTEGER DEFAULT 587,
    smtp_secure INTEGER DEFAULT 0,
    smtp_user TEXT,
    smtp_pass TEXT,
    smtp_from TEXT,
    smtp_from_address TEXT,
    notify_email TEXT,
    notify_on_comment INTEGER DEFAULT 0,
    notify_on_reply INTEGER DEFAULT 0,
    allowed_origins TEXT,
    hold_for_review INTEGER DEFAULT 0,
    notify_commenters INTEGER DEFAULT 1,
    smtp_allow_insecure INTEGER DEFAULT 0,
    admin_id INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY(admin_id) REFERENCES admins(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    avatar TEXT,
    content TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    parent_id INTEGER DEFAULT 0,
    permalink TEXT,
    reply_count INTEGER DEFAULT 0,
    content_raw TEXT,
    post_url TEXT NOT NULL,
    is_spam INTEGER DEFAULT 0,
    is_deleted INTEGER DEFAULT 0,
    is_pinned INTEGER DEFAULT 0,
    is_approved INTEGER DEFAULT 1,
    is_author INTEGER DEFAULT 0,
    edited_at INTEGER,
    import_ref TEXT,
    render_key TEXT,
    moderation_reason TEXT,
    request_ip TEXT,
    request_ua TEXT,
    request_referrer TEXT,
    domain_id INTEGER NOT NULL,
    FOREIGN KEY(domain_id) REFERENCES domains(id) ON DELETE CASCADE
);

-- Which plugins each site has turned on, and their settings as JSON. Secret
-- settings are stored encrypted. Removing a plugin keeps its row.
CREATE TABLE IF NOT EXISTS site_plugins (
    domain_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 0,
    settings TEXT,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (domain_id, name),
    FOREIGN KEY(domain_id) REFERENCES domains(id) ON DELETE CASCADE
);
