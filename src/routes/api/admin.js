import express from 'express';
import argon2 from 'argon2';
import { rateLimit } from 'express-rate-limit';
import { prepareComment } from '../../lib/comment-pipeline.js';
import { encrypt, decrypt, canEncrypt } from '../../lib/encrypt.js';
import { sendTestEmail, previewEmailHtml, sendReplyNotification } from '../../lib/mailer.js';
import defaultDb from '../../db/index.js';
import { buildAuthenticateAdmin, generateToken, verifyAdminToken } from '../../middleware/auth.js';
import { requireSameOriginWrites } from '../../middleware/same-origin.js';
import { getGravatarUrl } from '../../lib/gravatar.js';
import { detectFormat, parseExport, importComments } from '../../lib/import/index.js';
import { getPluginHost, PluginError } from '../../lib/plugins/host.js';
import { rerenderSite } from '../../lib/plugins/rerender.js';
import { normaliseDomain } from '../../lib/domain-name.js';
import { isSingleEmail } from '../../lib/email-address.js';
import { afterModeration, clearRequestData, clearSiteRequestData, wantsModeration } from '../../lib/moderation.js';


const SMTP_ENCRYPTED_FIELDS = ['smtp_host', 'smtp_user', 'smtp_pass', 'smtp_from', 'smtp_from_address', 'notify_email'];

// Decrypt sensitive fields for API responses; never expose smtp_pass — return smtp_pass_set instead.
function decryptDomain(d) {
    if (!d) return d;
    const out = { ...d };
    for (const f of SMTP_ENCRYPTED_FIELDS) {
        if (f === 'smtp_pass') {
            out.smtp_pass_set = !!d.smtp_pass;
            delete out.smtp_pass;
        } else {
            out[f] = decrypt(d[f]);
        }
    }
    return out;
}

// The request details kept for spam plugins are for those plugins only, so the
// dashboard never receives them.
function withoutRequestData({ request_ip, request_ua, request_referrer, ...row }) {
    return row;
}

// Checked against when a username doesn't exist, so a wrong username takes as
// long as a wrong password and doesn't reveal which usernames exist.
const DUMMY_HASH = argon2.hash('not-a-real-password-for-timing');

// What the site list sends. SMTP credentials and the notification address stay
// on the server, as AGENTS.md promises.
function listedDomain({ smtp_host, smtp_user, smtp_pass, smtp_from, smtp_from_address, notify_email, honeypot_answer, ...row }) {
    return row;
}

const loginRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many login attempts. Please try again later.' },
});

export function buildAdminRouter(db) {
const router = express.Router();
router.use(requireSameOriginWrites);

// --- Auth Routes ---
router.post('/login', loginRateLimit, async (req, res) => {
    const { username, password } = req.body;
    try {
        if (typeof username !== 'string' || typeof password !== 'string') {
            return res.status(400).json({ error: 'Username and password are required' });
        }
        const admin = db.prepare('SELECT * FROM admins WHERE username = ?').get(username);
        if (!admin) {
            await argon2.verify(await DUMMY_HASH, password).catch(() => false);
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const isValid = await argon2.verify(admin.password, password);
        if (!isValid) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const token = generateToken(admin.id, admin.token_version ?? 0);
        db.prepare('UPDATE admins SET last_login = ? WHERE id = ?').run(Date.now(), admin.id);

        res.cookie('admin_token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 24 * 60 * 60 * 1000 // 1 day
        });
        res.json({ message: 'Logged in successfully', username: admin.username });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Signing out ends every session of this admin, on every device, by raising
// the token version that each token has to match.
router.post('/logout', (req, res) => {
    const adminId = verifyAdminToken(db, req.cookies?.admin_token);
    if (adminId) db.prepare('UPDATE admins SET token_version = COALESCE(token_version, 0) + 1 WHERE id = ?').run(adminId);
    res.clearCookie('admin_token');
    res.clearCookie('admin_hint');
    res.json({ message: 'Logged out successfully' });
});

// Protect all routes below this middleware
router.use(buildAuthenticateAdmin(db));

// --- Me ---
router.get('/me', (req, res) => {
    try {
        const admin = db.prepare('SELECT id, username FROM admins WHERE id = ?').get(req.adminId);
        if (!admin) return res.status(404).json({ error: 'Not found' });
        res.json({ id: admin.id, username: admin.username });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// --- Stats ---
router.get('/stats', (req, res) => {
    try {
        const stats = db.prepare(`
            SELECT
                COUNT(CASE WHEN c.is_deleted = 0 AND c.is_spam = 0 THEN 1 END)        AS total_comments,
                COUNT(CASE WHEN c.is_approved = 0 AND c.is_spam = 0 AND c.is_deleted = 0 THEN 1 END) AS pending_comments,
                COUNT(CASE WHEN c.is_approved = 1 AND c.is_deleted = 0 THEN 1 END)    AS approved_comments
            FROM comments c
            JOIN domains d ON c.domain_id = d.id
            WHERE d.admin_id = ?
        `).get(req.adminId);
        const domainCount = db.prepare('SELECT COUNT(*) AS count FROM domains WHERE admin_id = ?').get(req.adminId);
        res.json({ ...stats, domain_count: domainCount.count });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
});

// --- Domain Management ---
router.get('/domains', (req, res) => {
    try {
        const domains = db.prepare(`
            SELECT d.*,
                COUNT(CASE WHEN c.is_approved = 0 AND c.is_spam = 0 AND c.is_deleted = 0 THEN 1 END) AS pending_count,
                COUNT(CASE WHEN c.is_spam = 1 AND c.is_deleted = 0 THEN 1 END)      AS spam_count,
                COUNT(CASE WHEN c.is_deleted = 0 AND c.is_spam = 0 THEN 1 END)      AS total_count
            FROM domains d
            LEFT JOIN comments c ON c.domain_id = d.id
            WHERE d.admin_id = ?
            GROUP BY d.id
        `).all(req.adminId);
        res.json(domains.map(listedDomain));
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch domains' });
    }
});

const BAD_DOMAIN = 'Enter the domain on its own, such as example.com, with no path or port.';

router.post('/domains', (req, res) => {
    const { site_name, honeypot_question, honeypot_answer } = req.body;
    if (!req.body.domain || !site_name) {
        return res.status(400).json({ error: 'Domain and site name are required' });
    }
    const domain = normaliseDomain(req.body.domain);
    if (!domain) return res.status(400).json({ error: BAD_DOMAIN });

    try {
        const now = Date.now();
        const info = db.prepare(`
            INSERT INTO domains (domain, site_name, honeypot_question, honeypot_answer, admin_id, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(domain, site_name, honeypot_question, honeypot_answer, req.adminId, now, now);

        res.status(201).json({ id: info.lastInsertRowid, domain, site_name });
    } catch (err) {
        if (err.message.includes('UNIQUE constraint failed')) {
            return res.status(400).json({ error: 'Domain already exists' });
        }
        res.status(500).json({ error: 'Failed to add domain' });
    }
});

router.get('/domains/:id', (req, res) => {
    try {
        const domain = db.prepare('SELECT * FROM domains WHERE id = ? AND admin_id = ?').get(req.params.id, req.adminId);
        if (!domain) return res.status(404).json({ error: 'Domain not found or unauthorized' });
        res.json(decryptDomain(domain));
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch domain' });
    }
});

router.get('/domains/:id/config', (req, res) => {
    try {
        const domain = db.prepare('SELECT * FROM domains WHERE id = ? AND admin_id = ?').get(req.params.id, req.adminId);
        if (!domain) return res.status(404).json({ error: 'Domain not found or unauthorized' });
        res.json({ honeypot_question: domain.honeypot_question || null, primary_color: domain.primary_color || null, plugin_css: getPluginHost()?.stylesFor(domain) ?? null });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch config' });
    }
});

router.patch('/domains/:id', (req, res) => {
    const {
        site_name, honeypot_question, primary_color, blocked_words,
        allowed_origins,
        smtp_host, smtp_port, smtp_secure, smtp_user, smtp_pass, smtp_from, smtp_from_address,
        notify_email, notify_on_comment, notify_on_reply, hold_for_review,
        notify_commenters, smtp_allow_insecure,
    } = req.body;
    if (!req.body.domain || !site_name) {
        return res.status(400).json({ error: 'Domain and site name are required' });
    }
    const domain = normaliseDomain(req.body.domain);
    if (!domain) return res.status(400).json({ error: BAD_DOMAIN });
    // The colour reaches every page that embeds the widget, so it's checked here.
    if (primary_color && !/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(primary_color)) {
        return res.status(400).json({ error: 'The brand colour must be a hex colour, such as #2563eb.' });
    }
    if (smtp_from_address && smtp_from_address.trim() && !isSingleEmail(smtp_from_address.trim())) {
        return res.status(400).json({ error: 'The From address must be one email address, such as comments@example.com.' });
    }
    if (smtp_pass && smtp_pass.trim() && !canEncrypt()) {
        return res.status(400).json({ error: 'Set ENCRYPTION_KEY before saving an SMTP password, so it can be stored encrypted.' });
    }

    const blockedJson = Array.isArray(blocked_words) && blocked_words.length > 0
        ? JSON.stringify(blocked_words.map(w => w.toLowerCase().trim()).filter(Boolean))
        : null;

    try {
        const now = Date.now();

        // Keep the stored password when none is sent, but only for the same SMTP
        // host. Otherwise anyone who could change the settings could send the
        // saved password to a server of their own.
        let passVal;
        if (smtp_pass && smtp_pass.trim()) {
            passVal = encrypt(smtp_pass.trim());
        } else {
            const existing = db.prepare('SELECT smtp_host, smtp_pass FROM domains WHERE id = ? AND admin_id = ?').get(req.params.id, req.adminId);
            passVal = existing ? existing.smtp_pass : null;
            const oldHost = existing ? (decrypt(existing.smtp_host) || '').trim().toLowerCase() : '';
            const newHost = (smtp_host || '').trim().toLowerCase();
            if (passVal && newHost && newHost !== oldHost) {
                return res.status(400).json({ error: 'Enter the SMTP password again when you change the SMTP host.' });
            }
        }

        const originsVal = allowed_origins
            ? allowed_origins.split('\n').map(s => s.trim()).filter(Boolean).join('\n') || null
            : null;

        const info = db.prepare(`
            UPDATE domains
            SET domain = ?, site_name = ?, honeypot_question = ?, primary_color = ?, blocked_words = ?,
                allowed_origins = ?,
                smtp_host = ?, smtp_port = ?, smtp_secure = ?, smtp_user = ?, smtp_pass = ?,
                smtp_from = ?, smtp_from_address = ?, notify_email = ?, notify_on_comment = ?, notify_on_reply = ?,
                hold_for_review = ?, notify_commenters = ?, smtp_allow_insecure = ?, updated_at = ?
            WHERE id = ? AND admin_id = ?
        `).run(
            domain.trim(), site_name.trim(), honeypot_question || null, primary_color || null, blockedJson,
            originsVal,
            encrypt(smtp_host || null), smtp_port ? parseInt(smtp_port, 10) : 587, smtp_secure ? 1 : 0,
            encrypt(smtp_user || null), passVal,
            encrypt(smtp_from || null), encrypt(smtp_from_address?.trim() || null), encrypt(notify_email || null),
            notify_on_comment ? 1 : 0, notify_on_reply ? 1 : 0,
            hold_for_review ? 1 : 0, notify_commenters === undefined ? 1 : (notify_commenters ? 1 : 0), smtp_allow_insecure ? 1 : 0,
            now, req.params.id, req.adminId,
        );

        if (info.changes === 0) {
            return res.status(404).json({ error: 'Domain not found or unauthorized' });
        }
        res.json({ message: 'Domain updated successfully' });
    } catch (err) {
        if (err.message.includes('UNIQUE constraint failed')) {
            return res.status(400).json({ error: 'Domain already exists' });
        }
        res.status(500).json({ error: 'Failed to update domain' });
    }
});

router.delete('/domains/:id', (req, res) => {
    try {
        const info = db.prepare('DELETE FROM domains WHERE id = ? AND admin_id = ?').run(req.params.id, req.adminId);
        if (info.changes === 0) {
            return res.status(404).json({ error: 'Domain not found or unauthorized' });
        }
        res.json({ message: 'Domain deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete domain' });
    }
});

router.get('/domains/:id/email-preview', (req, res) => {
    try {
        const domain = db.prepare('SELECT * FROM domains WHERE id = ? AND admin_id = ?').get(req.params.id, req.adminId);
        if (!domain) return res.status(404).json({ error: 'Domain not found or unauthorized' });
        const type = req.query.type || 'comment';
        const html = previewEmailHtml(decryptDomain(domain), type);
        res.setHeader('Content-Type', 'text/html');
        res.send(html);
    } catch (err) {
        res.status(500).json({ error: 'Failed to render preview' });
    }
});

router.post('/domains/:id/test-email', async (req, res) => {
    try {
        const domain = db.prepare('SELECT * FROM domains WHERE id = ? AND admin_id = ?').get(req.params.id, req.adminId);
        if (!domain) return res.status(404).json({ error: 'Domain not found or unauthorized' });
        await sendTestEmail(domain);
        res.json({ message: 'Test email sent' });
    } catch (err) {
        res.status(500).json({ error: err.message || 'Failed to send test email' });
    }
});

// A plugin's icon or banner. An SVG can carry script, so it's served with a
// policy that sandboxes it if someone opens the address directly.
router.get('/plugins/:name/:kind', (req, res) => {
    const kind = ['icon', 'banner'].includes(req.params.kind) ? req.params.kind : null;
    const image = kind && getPluginHost()?.plugins.get(req.params.name)?.images?.[kind];
    if (!image) return res.status(404).json({ error: 'No such image' });
    res.set({
        'Content-Type': image.type,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        'Cache-Control': 'private, max-age=86400',
    });
    res.send(image.data);
});

// A site's plugins: every plugin this server has, whether the site turned it on,
// its settings (never a secret's value), and why it isn't running if it failed to load.
router.get('/domains/:id/plugins', (req, res) => {
    const site = db.prepare('SELECT * FROM domains WHERE id = ? AND admin_id = ?').get(req.params.id, req.adminId);
    if (!site) return res.status(404).json({ error: 'Domain not found' });
    const host = getPluginHost();
    res.json({ plugins: host ? host.listForSite(site.id) : [] });
});

// Turns a plugin on or off for a site and saves its settings. When that changes
// how comments look, the site's comments are re-rendered in the background.
router.put('/domains/:id/plugins/:name', (req, res) => {
    const site = db.prepare('SELECT * FROM domains WHERE id = ? AND admin_id = ?').get(req.params.id, req.adminId);
    if (!site) return res.status(404).json({ error: 'Domain not found' });
    const host = getPluginHost();
    if (!host) return res.status(404).json({ error: 'Plugins are not available on this server.' });

    const before = host.forSite(site).renderKey;
    try {
        host.configure(site.id, req.params.name, {
            enabled: Boolean(req.body?.enabled),
            settings: req.body?.settings && typeof req.body.settings === 'object' ? req.body.settings : {},
        });
    } catch (err) {
        if (err instanceof PluginError) return res.status(400).json({ error: err.message });
        console.error(err);
        return res.status(500).json({ error: 'Failed to save the plugin settings' });
    }
    const after = host.forSite(site).renderKey;
    const rerendering = Boolean(after && after !== before);
    if (rerendering) rerenderSite(db, site).catch(err => console.error(`[plugins] re-render for ${site.domain} failed:`, err));
    res.json({ plugins: host.listForSite(site.id), rerendering });
});

// Adds a plugin to a site, or removes it with its settings. Either can change
// how comments look, so the site is re-rendered when its render key changes.
function pluginChange(req, res, change) {
    const site = db.prepare('SELECT * FROM domains WHERE id = ? AND admin_id = ?').get(req.params.id, req.adminId);
    if (!site) return res.status(404).json({ error: 'Domain not found' });
    const host = getPluginHost();
    if (!host) return res.status(404).json({ error: 'Plugins are not available on this server.' });

    const before = host.forSite(site).renderKey;
    try {
        change(host, site);
    } catch (err) {
        if (err instanceof PluginError) return res.status(400).json({ error: err.message });
        console.error(err);
        return res.status(500).json({ error: 'Failed to change the plugin' });
    }
    const after = host.forSite(site);
    const rerendering = Boolean(after.renderKey && after.renderKey !== before);
    if (rerendering) rerenderSite(db, site).catch(err => console.error(`[plugins] re-render for ${site.domain} failed:`, err));
    res.json({ plugins: host.listForSite(site.id), rerendering });
}

router.post('/domains/:id/plugins/:name', (req, res) => pluginChange(req, res, (host, site) => {
    host.install(site.id, req.params.name);
}));

// Without a plugin that reports moderators' decisions, nothing needs the
// commenters' request details any more, so they go with the plugin.
router.delete('/domains/:id/plugins/:name', (req, res) => pluginChange(req, res, (host, site) => {
    if (!host.uninstall(site.id, req.params.name)) throw new PluginError(`${req.params.name} isn't installed on this site.`);
    if (!wantsModeration(host.forSite(site))) clearSiteRequestData(db, site.id);
}));

// Imports a Disqus or WordPress export into one site. The body is the export
// itself. Without ?write=1 it's a dry run that only reports what would happen.
// 50 MB is tens of thousands of comments, and parsing it stays within a small server's memory.
const IMPORT_LIMIT = '50mb';
router.post('/domains/:id/import', express.raw({ type: ['application/xml', 'text/xml'], limit: IMPORT_LIMIT }), async (req, res) => {
    const site = db.prepare('SELECT * FROM domains WHERE id = ? AND admin_id = ?').get(req.params.id, req.adminId);
    if (!site) return res.status(404).json({ error: 'Domain not found' });
    if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: 'Send the export file as XML.' });
    const format = detectFormat(req.body.subarray(0, 4096).toString('utf8'));
    if (!format) return res.status(400).json({ error: "This doesn't look like a Disqus or WordPress export." });

    let records;
    try {
        records = await parseExport(req.body, format);
    } catch {
        return res.status(400).json({ error: "This file isn't valid XML, so it can't be imported." });
    }

    try {
        const summary = await importComments(db, {
            site,
            records,
            write: req.query.write === '1',
            authorEmail: String(req.query.author_email || ''),
            keepEmails: req.query.keep_emails === '1',
        });
        res.json({ format, ...summary });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'The import stopped partway. Import the same file again to finish it, and the comments already imported will be skipped.' });
    }
});

router.get('/domains/:id/posts', (req, res) => {
    try {
        // Ensure the domain belongs to the admin
        const domain = db.prepare('SELECT id, domain FROM domains WHERE id = ? AND admin_id = ?').get(req.params.id, req.adminId);
        if (!domain) {
            return res.status(404).json({ error: 'Domain not found or unauthorized' });
        }

        const posts = db.prepare(`
            SELECT post_url, count(*) as comment_count, max(created_at) as last_comment_at
            FROM comments
            WHERE domain_id = ? AND is_deleted = 0 AND is_spam = 0
            GROUP BY post_url
            ORDER BY last_comment_at DESC
        `).all(domain.id);
        
        res.json({ domain: domain.domain, posts });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch posts' });
    }
});

// --- Comment Moderation ---
router.get('/comments', (req, res) => {
    const { domain_id, post_url, status } = req.query;
    try {
        let query = `
            SELECT c.*, d.domain
            FROM comments c
            JOIN domains d ON c.domain_id = d.id
            WHERE d.admin_id = ?
        `;
        const params = [req.adminId];

        if (domain_id) { query += ' AND d.id = ?'; params.push(domain_id); }
        if (post_url)   { query += ' AND c.post_url = ?'; params.push(post_url); }

        if (status === 'pending')  query += ' AND c.is_approved = 0 AND c.is_spam = 0 AND c.is_deleted = 0';
        else if (status === 'approved') query += ' AND c.is_approved = 1 AND c.is_deleted = 0';
        else if (status === 'spam')     query += ' AND c.is_spam = 1 AND c.is_deleted = 0';
        else query += ' AND c.is_deleted = 0 AND c.is_spam = 0'; // default: everything but spam and deleted

        query += ' ORDER BY c.created_at DESC';

        const comments = db.prepare(query).all(...params);
        res.json(comments.map(withoutRequestData));
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch comments' });
    }
});

router.patch('/comments/:id', async (req, res) => {
    const { name, email, content, created_at } = req.body;
    if (!name || !content || !String(content).trim()) {
        return res.status(400).json({ error: 'Name and content are required' });
    }

    try {
        const site = db.prepare(`
            SELECT d.* FROM comments c JOIN domains d ON d.id = c.domain_id
            WHERE c.id = ? AND d.admin_id = ?
        `).get(req.params.id, req.adminId);
        if (!site) return res.status(404).json({ error: 'Comment not found or unauthorized' });

        const prepared = await prepareComment({ site, raw: content, by: 'admin' });
        const cleanHtml = prepared.content;
        const now = Date.now();
        const ts = created_at ? parseInt(created_at) : null;
        const nameVal  = name.trim();
        const emailVal = email ? email.trim() : '';

        const avatarUrl = emailVal ? getGravatarUrl(emailVal) : getGravatarUrl('');

        let info;
        if (ts) {
            info = db.prepare(`
                UPDATE comments
                SET name = ?, email = ?, avatar = ?, content = ?, content_raw = ?, render_key = ?, created_at = ?, updated_at = ?
                WHERE id = ? AND domain_id IN (SELECT id FROM domains WHERE admin_id = ?)
            `).run(nameVal, emailVal, avatarUrl, cleanHtml, prepared.contentRaw, prepared.renderKey, ts, now, req.params.id, req.adminId);
        } else {
            info = db.prepare(`
                UPDATE comments
                SET name = ?, email = ?, avatar = ?, content = ?, content_raw = ?, render_key = ?, updated_at = ?
                WHERE id = ? AND domain_id IN (SELECT id FROM domains WHERE admin_id = ?)
            `).run(nameVal, emailVal, avatarUrl, cleanHtml, prepared.contentRaw, prepared.renderKey, now, req.params.id, req.adminId);
        }

        if (info.changes === 0) return res.status(404).json({ error: 'Comment not found or unauthorized' });
        res.json({ message: 'Comment updated', content: cleanHtml, avatar: avatarUrl });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to update comment' });
    }
});

// The comment and its site, if the comment belongs to one of this admin's sites.
function ownedComment(id, adminId) {
    const row = db.prepare(`
        SELECT c.*, d.id AS site_id FROM comments c JOIN domains d ON d.id = c.domain_id
        WHERE c.id = ? AND d.admin_id = ?
    `).get(id, adminId);
    if (!row) return null;
    const site = db.prepare('SELECT * FROM domains WHERE id = ?').get(row.site_id);
    return { row, site };
}

// Approving a comment also takes it out of spam. Unapproving holds it for review.
router.patch('/comments/:id/approve', (req, res) => {
    const approve = Boolean(req.body.is_approved);
    try {
        const owned = ownedComment(req.params.id, req.adminId);
        if (!owned) return res.status(404).json({ error: 'Comment not found or unauthorized' });
        const { row, site } = owned;

        db.prepare('UPDATE comments SET is_approved = ?, is_spam = CASE WHEN ? THEN 0 ELSE is_spam END, updated_at = ? WHERE id = ?')
            .run(approve ? 1 : 0, approve ? 1 : 0, Date.now(), row.id);

        const changed = approve ? (!row.is_approved || row.is_spam) : row.is_approved;
        if (changed) {
            const action = approve ? (row.is_spam ? 'not-spam' : 'approve') : 'hold';
            afterModeration(db, site, { ...row, is_approved: approve ? 1 : 0 }, action);
        }

        // A held reply emails the person it answers once it's approved, and only
        // if their own comment is published.
        if (approve && !row.is_approved && row.parent_id) {
            const parent = db.prepare('SELECT id, email, post_url, is_author FROM comments WHERE id = ? AND is_deleted = 0 AND is_approved = 1 AND is_spam = 0').get(row.parent_id);
            if (parent && !parent.is_author && parent.email && !row.is_author) {
                sendReplyNotification(site, parent).catch(e => console.error('Notify error:', e));
            }
        }
        res.json({ message: 'Comment approval status updated' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to update comment' });
    }
});

// Marking a comment as spam unpublishes it. Taking it out of spam holds it for review.
router.patch('/comments/:id/spam', (req, res) => {
    const spam = Boolean(req.body.is_spam);
    try {
        const owned = ownedComment(req.params.id, req.adminId);
        if (!owned) return res.status(404).json({ error: 'Comment not found or unauthorized' });
        const { row, site } = owned;

        db.prepare('UPDATE comments SET is_spam = ?, is_approved = 0, updated_at = ? WHERE id = ?')
            .run(spam ? 1 : 0, Date.now(), row.id);
        if (Boolean(row.is_spam) !== spam) {
            afterModeration(db, site, { ...row, is_approved: 0, is_spam: spam ? 1 : 0 }, spam ? 'spam' : 'not-spam');
        }
        res.json({ message: spam ? 'Marked as spam' : 'Moved out of spam' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to update comment' });
    }
});

router.patch('/comments/:id/pin', (req, res) => {
    const { is_pinned } = req.body;
    try {
        const info = db.prepare(`
            UPDATE comments 
            SET is_pinned = ?, updated_at = ? 
            WHERE id = ? AND domain_id IN (SELECT id FROM domains WHERE admin_id = ?)
        `).run(is_pinned ? 1 : 0, Date.now(), req.params.id, req.adminId);

        if (info.changes === 0) {
            return res.status(404).json({ error: 'Comment not found or unauthorized' });
        }
        res.json({ message: 'Comment pin status updated' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update comment' });
    }
});

router.get('/search', (req, res) => {
    const { q } = req.query;
    if (!q || q.trim().length < 2) {
        return res.json([]);
    }
    const term = `%${q.trim()}%`;
    try {
        const results = db.prepare(`
            SELECT c.*, d.domain
            FROM comments c
            JOIN domains d ON c.domain_id = d.id
            WHERE d.admin_id = ?
              AND c.is_deleted = 0
              AND (c.content_raw LIKE ? OR c.name LIKE ? OR c.email LIKE ? OR c.post_url LIKE ?)
            ORDER BY c.created_at DESC
            LIMIT 50
        `).all(req.adminId, term, term, term, term);
        res.json(results.map(withoutRequestData));
    } catch (err) {
        res.status(500).json({ error: 'Search failed' });
    }
});

router.delete('/comments/:id', (req, res) => {
    try {
        // The row stays, so replies keep their place and a repeated import doesn't
        // bring the comment back, but everything the commenter wrote is wiped.
        const info = db.prepare(`
            UPDATE comments
            SET is_deleted = 1, name = '', email = '', avatar = NULL, content = '', content_raw = '', updated_at = ?
            WHERE id = ? AND domain_id IN (SELECT id FROM domains WHERE admin_id = ?)
        `).run(Date.now(), req.params.id, req.adminId);

        if (info.changes === 0) {
            return res.status(404).json({ error: 'Comment not found or unauthorized' });
        }
        clearRequestData(db, req.params.id);
        res.json({ message: 'Comment deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete comment' });
    }
});

return router;
}

export default buildAdminRouter(defaultDb);
