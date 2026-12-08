import { getPluginHost } from './plugins/host.js';
import { threadLink } from './thread-link.js';

// A spam plugin such as Akismet reports a moderator's decision back to its
// service with the same details it checked the comment with: the commenter's IP
// address, browser, and referrer. Discuss keeps those with a comment only while
// a site has such a plugin on. They're deleted once the comment is published or
// deleted, or after 30 days. A comment in spam or held for review keeps them,
// since a moderator may still reverse the call.

export const REQUEST_DATA_DAYS = 30;

// Whether a site's plugins want a moderator's decisions, so its comments keep their request details.
export function wantsModeration(plugins) {
    return Boolean(plugins?.afterModerate?.length);
}

// The request details to store with a comment, or nulls when no plugin needs them.
export function requestColumns(plugins, request) {
    if (!wantsModeration(plugins) || !request) return [null, null, null];
    return [request.ip || null, request.userAgent || null, request.referrer || null];
}

// Tells a site's plugins about a moderator's decision. `action` is 'approve',
// 'hold', 'spam', or 'not-spam', and `row` is the comment as it now stands.
// Plugins run in the background and their errors are logged, never shown to
// the moderator.
export function afterModeration(db, site, row, action) {
    const host = getPluginHost();
    const plugins = host?.forSite(site);
    if (wantsModeration(plugins)) {
        const input = {
            action,
            comment: {
                id: row.id,
                name: row.name,
                email: row.email,
                content: row.content_raw,
                html: row.content,
                postUrl: row.post_url,
                permalink: threadLink(site, row.post_url),
                parentId: row.parent_id || 0,
                createdAt: row.created_at,
            },
            request: { ip: row.request_ip, userAgent: row.request_ua, referrer: row.request_referrer },
        };
        for (const entry of plugins.afterModerate) {
            host.guardedCall(entry, 'afterModerate', input, site)
                .catch(err => console.error(`[plugin ${entry.plugin.name}] afterModerate:`, err.message || err));
        }
    }
    if (row.is_approved) clearRequestData(db, row.id);
}

export function clearRequestData(db, id) {
    db.prepare('UPDATE comments SET request_ip = NULL, request_ua = NULL, request_referrer = NULL WHERE id = ?').run(id);
}

export function clearSiteRequestData(db, siteId) {
    db.prepare('UPDATE comments SET request_ip = NULL, request_ua = NULL, request_referrer = NULL WHERE domain_id = ? AND (request_ip IS NOT NULL OR request_ua IS NOT NULL OR request_referrer IS NOT NULL)').run(siteId);
}

// Deletes request details older than REQUEST_DATA_DAYS, and wipes spam that
// old the same way Delete does.
export function sweepRequestData(db, now = Date.now()) {
    const cutoff = now - REQUEST_DATA_DAYS * 86_400_000;
    db.prepare(`
        UPDATE comments SET is_deleted = 1, name = '', email = '', avatar = NULL, content = '', content_raw = '', updated_at = ?
        WHERE is_spam = 1 AND is_deleted = 0 AND created_at < ?
    `).run(now, cutoff);
    return db.prepare(`
        UPDATE comments SET request_ip = NULL, request_ua = NULL, request_referrer = NULL
        WHERE (request_ip IS NOT NULL OR request_ua IS NOT NULL OR request_referrer IS NOT NULL) AND created_at < ?
    `).run(cutoff).changes;
}
