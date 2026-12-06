import express from 'express';
import defaultDb from '../../db/index.js';
import { prepareComment } from '../../lib/comment-pipeline.js';
import { sendCommentNotification, sendReplyNotification } from '../../lib/mailer.js';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../../config.js';

export function buildCommentsRouter(db) {
const router = express.Router();

// Helper to get domain by origin or return error
function getDomainOrError(req, res) {
    const origin = req.headers.origin;

    let domainToMatch;
    if (origin) {
        try {
            domainToMatch = new URL(origin).hostname;
        } catch(e) {
            domainToMatch = origin;
        }
    } else {
        // Same-origin request — no Origin header. Fall back to Host.
        const host = req.headers.host;
        if (!host) return null;
        domainToMatch = host.split(':')[0];
    }

    const domain = db.prepare('SELECT * FROM domains WHERE domain = ?').get(domainToMatch);
    if (domain) return domain;

    // Check allowed_origins — origin must match a specific domain's list (scoped, not server-wide)
    if (origin) {
        const candidates = db.prepare('SELECT * FROM domains WHERE allowed_origins IS NOT NULL').all();
        for (const candidate of candidates) {
            const list = candidate.allowed_origins.split('\n').map(s => s.trim()).filter(Boolean);
            if (list.includes(origin)) return candidate;
        }
    }

    return null;
}

// The site whose dashboard the signed-in admin is using, when the request comes
// from the dashboard instead of a registered site.
function getAdminDomain(req, domainId) {
    if (!domainId || !req.cookies || !req.cookies.admin_token) return null;
    try {
        const decoded = jwt.verify(req.cookies.admin_token, JWT_SECRET);
        if (!decoded || !decoded.id) return null;
        return db.prepare('SELECT * FROM domains WHERE id = ? AND admin_id = ?')
            .get(parseInt(domainId, 10), decoded.id) || null;
    } catch {
        return null;
    }
}

// Generate Gravatar URL (returns 404 if no image exists to allow client-side fallback)
function getGravatarUrl(email) {
    const hash = crypto.createHash('md5').update(email.trim().toLowerCase()).digest('hex');
    return `https://www.gravatar.com/avatar/${hash}?d=404`;
}

router.get('/', (req, res) => {
    const post_url = (req.query.post_url || '').replace(/\/+$/, '') || null;
    if (!post_url) {
        return res.status(400).json({ error: 'post_url is required' });
    }

    // post_url is only a path by default, so two sites on one server can share it.
    // Resolve the caller's site the same way POST does, and never mix their comments.
    const domain = getDomainOrError(req, res);
    if (!domain) {
        return res.status(403).json({ error: 'Unauthorized domain' });
    }

    try {
        const comments = db.prepare(`
            SELECT id, name, avatar, content, content_raw, created_at, edited_at, parent_id, reply_count, is_pinned, is_author
            FROM comments
            WHERE post_url = ? AND domain_id = ? AND is_approved = 1 AND is_deleted = 0
            ORDER BY is_pinned DESC, created_at ASC
        `).all(post_url, domain.id);

        res.json(comments);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch comments' });
    }
});

router.post('/', async (req, res) => {
    let { name, email, content, post_url, parent_id, honeypot_answer_given, honeypot_field, domain_id } = req.body;

    if (!name || !content || !post_url) {
        return res.status(400).json({ error: 'Name, content, and post_url are required' });
    }

    post_url = post_url.replace(/\/+$/, '');
    name = name.trim();
    email = email && email.trim() ? email.trim() : '';

    // Simple Honeypot: A hidden field that bots might fill
    if (honeypot_field) {
        return res.status(400).json({ error: 'Spam detected' });
    }

    // Domain validation — try origin/host first, then fall back to admin token + explicit domain_id
    const domain = getDomainOrError(req, res) || getAdminDomain(req, domain_id);
    if (!domain) {
        return res.status(403).json({ error: 'Unauthorized domain' });
    }

    // Custom Honeypot Question check (acts as a honeypot, shouldn't be filled by human)
    if (domain.honeypot_question) {
        const given = honeypot_answer_given || '';
        if (given.trim() !== '') {
            return res.status(400).json({ error: 'Spam detected' });
        }
    }

    try {
        const prepared = await prepareComment({ site: domain, raw: content, by: 'visitor' });
        if (!prepared.contentRaw) {
            return res.status(400).json({ error: 'Name, content, and post_url are required' });
        }
        const cleanHtml = prepared.content;

        let isAuthor = 0;
        let finalAvatar = getGravatarUrl(email);

        if (req.cookies && req.cookies.admin_token) {
            try {
                const decoded = jwt.verify(req.cookies.admin_token, JWT_SECRET);
                if (decoded && decoded.id === domain.admin_id) {
                    isAuthor = 1;
                    const adminProfile = db.prepare('SELECT email, avatar_url FROM admins WHERE id = ?').get(decoded.id);
                    if (adminProfile && adminProfile.avatar_url) {
                        finalAvatar = adminProfile.avatar_url;
                    } else if (adminProfile) {
                        finalAvatar = getGravatarUrl(adminProfile.email);
                    }
                }
            } catch (err) {}
        }

        const now = Date.now();
        const pId = parseInt(parent_id, 10) || 0;

        // A reply has to answer a comment in the same thread on the same site.
        if (pId > 0) {
            const parent = db.prepare(
                'SELECT id FROM comments WHERE id = ? AND domain_id = ? AND post_url = ? AND is_deleted = 0'
            ).get(pId, domain.id, post_url);
            if (!parent) {
                return res.status(400).json({ error: 'The comment you replied to no longer exists' });
            }
        }

        const isApproved = prepared.verdict === 'allow' ? 1 : 0;

        const info = db.prepare(`
            INSERT INTO comments (name, email, avatar, content, content_raw, created_at, updated_at, parent_id, post_url, domain_id, is_author, is_approved)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(name, email, finalAvatar, cleanHtml, prepared.contentRaw, now, now, pId, post_url, domain.id, isAuthor, isApproved);

        // If parent_id, update reply count
        if (pId > 0) {
            db.prepare('UPDATE comments SET reply_count = reply_count + 1 WHERE id = ?').run(pId);
        }

        const newId = info.lastInsertRowid;
        const editToken = crypto.createHmac('sha256', JWT_SECRET)
            .update(`${newId}:${now}`)
            .digest('hex');
        res.status(201).json({ id: newId, editToken });

        // Fire notifications asynchronously — don't block the response
        const newComment = { id: newId, name, content: cleanHtml, post_url, parent_id: pId };
        const isReply = pId > 0;

        if (!isReply && domain.notify_on_comment) {
            sendCommentNotification(domain, newComment, { isReply: false }).catch(e => console.error('Notify error:', e));
        }

        if (isReply) {
            const parent = db.prepare('SELECT id, name, email, content, post_url, is_author FROM comments WHERE id = ?').get(pId);
            if (parent) {
                // Notify admin if the reply is to their comment
                if (parent.is_author && domain.notify_on_reply) {
                    sendCommentNotification(domain, newComment, { isReply: true }).catch(e => console.error('Notify error:', e));
                }
                // Notify the original commenter if they left an email (and they are not the admin)
                if (!parent.is_author && parent.email) {
                    sendReplyNotification(domain, parent, newComment).catch(e => console.error('Notify error:', e));
                }
            }
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to post comment' });
    }
});

const EDIT_WINDOW_MS = 15 * 60 * 1000;

router.patch('/:id', async (req, res) => {
    const id = parseInt(req.params.id, 10);
    const token = req.headers['x-edit-token'];
    const { content } = req.body;

    if (!token) return res.status(403).json({ error: 'Edit token required' });
    if (!content || !content.trim()) return res.status(400).json({ error: 'Content is required' });

    const comment = db.prepare('SELECT id, created_at, is_deleted, domain_id FROM comments WHERE id = ?').get(id);
    if (!comment || comment.is_deleted) return res.status(404).json({ error: 'Comment not found' });

    const domain = getDomainOrError(req, res) || getAdminDomain(req, comment.domain_id);
    if (!domain || domain.id !== comment.domain_id) {
        return res.status(403).json({ error: 'Unauthorized domain' });
    }

    const elapsed = Date.now() - comment.created_at;
    if (elapsed > EDIT_WINDOW_MS) return res.status(403).json({ error: 'Edit window expired' });

    const expected = crypto.createHmac('sha256', JWT_SECRET)
        .update(`${id}:${comment.created_at}`)
        .digest('hex');

    let tokensMatch = false;
    try {
        tokensMatch = crypto.timingSafeEqual(Buffer.from(token, 'hex'), Buffer.from(expected, 'hex'));
    } catch {
        tokensMatch = false;
    }
    if (!tokensMatch) return res.status(403).json({ error: 'Invalid edit token' });

    const prepared = await prepareComment({ site: domain, raw: content, by: 'visitor' });
    const now = Date.now();
    // An edit that fails a check goes back to moderation. An edit never
    // approves a comment that was held.
    const hold = prepared.verdict === 'allow' ? 0 : 1;
    db.prepare(`
        UPDATE comments
        SET content = ?, content_raw = ?, edited_at = ?, updated_at = ?,
            is_approved = CASE WHEN ? THEN 0 ELSE is_approved END
        WHERE id = ?
    `).run(prepared.content, prepared.contentRaw, now, now, hold, id);

    res.json({ id, edited_at: now });
});

// Needs a route to get the honeypot question for the domain
router.get('/config', (req, res) => {
    const domain = getDomainOrError(req, res);
    if (!domain) {
        return res.status(403).json({ error: 'Unauthorized domain' });
    }

    res.json({
        honeypot_question: domain.honeypot_question || null,
        primary_color: domain.primary_color || null,
    });
});

return router;
}

export default buildCommentsRouter(defaultDb);
