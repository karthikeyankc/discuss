import express from 'express';
import defaultDb from '../../db/index.js';
import { prepareComment, pluginsFor } from '../../lib/comment-pipeline.js';
import { getPluginHost } from '../../lib/plugins/host.js';
import { requestColumns } from '../../lib/moderation.js';
import { sendCommentNotification, sendReplyNotification } from '../../lib/mailer.js';
import crypto from 'crypto';
import { JWT_SECRET } from '../../config.js';
import { getGravatarUrl } from '../../lib/gravatar.js';
import { rateLimit } from 'express-rate-limit';
import { verifyAdminToken } from '../../middleware/auth.js';
import { checkCommentInput } from '../../lib/comment-input.js';
import { normaliseThreadKey, threadLink } from '../../lib/thread-link.js';
import { trustsAdminCookie } from '../../lib/origins.js';

const envNumber = (name, fallback) => {
    const n = parseInt(process.env[name], 10);
    return Number.isFinite(n) && n > 0 ? n : fallback;
};

// How fast one visitor can post and edit. A signed-in site owner isn't limited.
// Tests pass { limits: false } because their fake requests carry no address.
function commentLimiters(db, limits) {
    if (limits === false) return { post: [], edit: [] };
    const options = (windowMs, limit) => rateLimit({
        windowMs,
        limit,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: { error: 'You are posting too quickly. Please wait a minute and try again.' },
        skip: req => Boolean(verifyAdminToken(db, req.cookies?.admin_token)),
    });
    return {
        post: [
            options(60_000, limits?.perMinute ?? envNumber('COMMENT_RATE_PER_MINUTE', 5)),
            options(3600_000, limits?.perHour ?? envNumber('COMMENT_RATE_PER_HOUR', 30)),
        ],
        edit: [options(60_000, limits?.editsPerMinute ?? 10)],
    };
}

export function buildCommentsRouter(db, { limits } = {}) {
const router = express.Router();
const limiters = commentLimiters(db, limits);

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

// What a spam check needs to know about the request that sent a comment. Read
// only when one of the site's plugins checks or reports comments.
function requestDetails(req, plugins) {
    if (!plugins?.beforeSave?.length && !plugins?.afterModerate?.length) return null;
    return {
        ip: req.ip || null,
        userAgent: String(req.headers['user-agent'] || '').slice(0, 500) || null,
        referrer: String(req.headers.referer || '').slice(0, 2000) || null,
    };
}

// The site whose dashboard the signed-in admin is using, when the request comes
// from the dashboard instead of a registered site.
function getAdminDomain(req, domainId) {
    if (!domainId) return null;
    const adminId = verifyAdminToken(db, req.cookies?.admin_token);
    if (!adminId) return null;
    return db.prepare('SELECT * FROM domains WHERE id = ? AND admin_id = ?')
        .get(parseInt(domainId, 10), adminId) || null;
}


router.get('/', (req, res) => {
    const post_url = typeof req.query.post_url === 'string' ? normaliseThreadKey(req.query.post_url) : null;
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

router.post('/', ...limiters.post, async (req, res) => {
    let { name, email, content, post_url, parent_id, honeypot_answer_given, honeypot_field, domain_id } = req.body || {};

    if (!content || typeof content !== 'string') {
        return res.status(400).json({ error: 'Name, content, and post_url are required' });
    }
    const invalid = checkCommentInput({ name, email, post_url, parent_id });
    if (invalid) return res.status(400).json({ error: invalid });

    post_url = normaliseThreadKey(post_url);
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
        let isAuthor = 0;
        let finalAvatar = getGravatarUrl(email);

        const adminId = trustsAdminCookie(req, domain) ? verifyAdminToken(db, req.cookies?.admin_token) : null;
        if (adminId) {
            try {
                if (adminId === domain.admin_id) {
                    isAuthor = 1;
                    const adminProfile = db.prepare('SELECT email, avatar_url FROM admins WHERE id = ?').get(adminId);
                    if (adminProfile && adminProfile.avatar_url) {
                        finalAvatar = adminProfile.avatar_url;
                    } else if (adminProfile) {
                        finalAvatar = getGravatarUrl(adminProfile.email);
                    }
                }
            } catch (err) {}
        }

        const pId = parseInt(parent_id, 10) || 0;

        // A reply has to answer a comment in the same thread on the same site.
        // A reply has to answer a published comment, so a held or spam comment
        // can't be used to send mail. The site owner can reply to anything.
        if (pId > 0) {
            const parent = db.prepare(`
                SELECT id FROM comments WHERE id = ? AND domain_id = ? AND post_url = ? AND is_deleted = 0
                  AND (? OR (is_approved = 1 AND is_spam = 0))
            `).get(pId, domain.id, post_url, isAuthor);
            if (!parent) {
                return res.status(400).json({ error: 'The comment you replied to no longer exists' });
            }
        }

        const plugins = pluginsFor(domain);
        const request = requestDetails(req, plugins);
        const prepared = await prepareComment({
            site: domain,
            raw: content,
            by: isAuthor ? 'admin' : 'visitor',
            comment: { name, email, postUrl: post_url, permalink: threadLink(domain, post_url), parentId: pId },
            request,
            plugins,
        });
        if (prepared.verdict === 'reject') {
            return res.status(400).json({ error: prepared.message });
        }
        if (!prepared.contentRaw) {
            return res.status(400).json({ error: 'Name, content, and post_url are required' });
        }
        const cleanHtml = prepared.content;
        const now = Date.now();
        const isApproved = prepared.verdict === 'allow' ? 1 : 0;
        const isSpam = prepared.verdict === 'spam' ? 1 : 0;
        const [requestIp, requestUa, requestReferrer] = requestColumns(plugins, request);

        const info = db.prepare(`
            INSERT INTO comments (name, email, avatar, content, content_raw, render_key, created_at, updated_at, parent_id, post_url, domain_id, is_author, is_approved, is_spam, moderation_reason, request_ip, request_ua, request_referrer)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(name, email, finalAvatar, cleanHtml, prepared.contentRaw, prepared.renderKey, now, now, pId, post_url, domain.id, isAuthor, isApproved, isSpam, prepared.reason, requestIp, requestUa, requestReferrer);

        // If parent_id, update reply count
        if (pId > 0) {
            db.prepare('UPDATE comments SET reply_count = reply_count + 1 WHERE id = ?').run(pId);
        }

        const newId = info.lastInsertRowid;
        const editToken = crypto.createHmac('sha256', JWT_SECRET)
            .update(`${newId}:${now}`)
            .digest('hex');
        res.status(201).json({ id: newId, editToken, status: isApproved ? 'published' : 'pending' });

        // Fire notifications asynchronously — don't block the response
        const newComment = { id: newId, name, content: cleanHtml, post_url, parent_id: pId };
        const isReply = pId > 0;

        // Spam is filed quietly. Nobody gets an email about it.
        if (isSpam) return;

        // The site owner hears about every comment, replies between visitors
        // included, and replies to their own comments under its own setting.
        const parent = isReply
            ? db.prepare('SELECT id, email, post_url, is_author, is_approved, is_spam FROM comments WHERE id = ?').get(pId)
            : null;
        if (isAuthor) {
            // The owner doesn't need an email about their own comment.
        } else if (parent?.is_author) {
            if (domain.notify_on_reply) sendCommentNotification(domain, newComment, { isReply: true }).catch(e => console.error('Notify error:', e));
        } else if (domain.notify_on_comment) {
            sendCommentNotification(domain, newComment, { isReply: false }).catch(e => console.error('Notify error:', e));
        }
        // The commenter being answered hears only about a published reply to their published comment.
        if (isApproved && parent && !parent.is_author && parent.is_approved && !parent.is_spam && parent.email) {
            sendReplyNotification(domain, parent).catch(e => console.error('Notify error:', e));
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to post comment' });
    }
});

const EDIT_WINDOW_MS = 15 * 60 * 1000;

router.patch('/:id', ...limiters.edit, async (req, res) => {
    const id = parseInt(req.params.id, 10);
    const token = req.headers['x-edit-token'];
    const { content } = req.body || {};

    if (!token) return res.status(403).json({ error: 'Edit token required' });
    if (typeof content !== 'string' || !content.trim()) return res.status(400).json({ error: 'Content is required' });

    const comment = db.prepare('SELECT id, name, email, post_url, parent_id, is_author, created_at, is_deleted, domain_id FROM comments WHERE id = ?').get(id);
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

    const plugins = pluginsFor(domain);
    const request = requestDetails(req, plugins);
    const prepared = await prepareComment({
        site: domain,
        raw: content,
        by: comment.is_author ? 'admin' : 'visitor',
        comment: {
            name: comment.name,
            email: comment.email,
            postUrl: comment.post_url,
            permalink: threadLink(domain, comment.post_url),
            parentId: comment.parent_id || 0,
        },
        request,
        plugins,
        isEdit: true,
    });
    if (prepared.verdict === 'reject') return res.status(400).json({ error: prepared.message });
    const now = Date.now();
    // An edit that fails a check goes back to moderation, or to spam. An edit
    // never approves a comment that was held.
    const hold = prepared.verdict === 'allow' ? 0 : 1;
    const spam = prepared.verdict === 'spam' ? 1 : 0;
    const [requestIp, requestUa, requestReferrer] = requestColumns(plugins, request);
    db.prepare(`
        UPDATE comments
        SET content = ?, content_raw = ?, render_key = ?, edited_at = ?, updated_at = ?,
            is_approved = CASE WHEN ? THEN 0 ELSE is_approved END,
            is_spam = CASE WHEN ? THEN 1 ELSE is_spam END,
            moderation_reason = CASE WHEN ? THEN ? ELSE moderation_reason END,
            request_ip = COALESCE(?, request_ip), request_ua = COALESCE(?, request_ua), request_referrer = COALESCE(?, request_referrer)
        WHERE id = ?
    `).run(prepared.content, prepared.contentRaw, prepared.renderKey, now, now, hold, spam, hold, prepared.reason, requestIp, requestUa, requestReferrer, id);

    const { is_approved } = db.prepare('SELECT is_approved FROM comments WHERE id = ?').get(id);
    res.json({ id, edited_at: now, status: is_approved ? 'published' : 'pending' });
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
        plugin_css: getPluginHost()?.stylesFor(domain) ?? null,
    });
});

return router;
}

export default buildCommentsRouter(defaultDb);
