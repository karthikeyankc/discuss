import { Readable } from 'stream';
import { prepareComment } from '../comment-pipeline.js';
import { getGravatarUrl } from '../gravatar.js';
import { normaliseThreadKey } from '../thread-link.js';
import { parseDisqus } from './disqus.js';
import { parseWordPress } from './wordpress.js';

// Imports comments exported from Disqus or WordPress into one site.
//
// Imported comments go through the same save pipeline as any other comment, but
// they skip moderation checks and never send notifications. They're stored with
// a reference to where they came from, so running the same import twice adds
// nothing the second time. They get a Gravatar from their email, the same as a
// new comment. Their emails are only kept when the site owner asks, because a
// kept email means reply notifications from a server the commenter never used.

export const FORMATS = { disqus: parseDisqus, wordpress: parseWordPress };

// Guesses the format from the root element in the first few kilobytes of the file.
export function detectFormat(head) {
    if (/<disqus\b[^>]*xmlns="http:\/\/disqus\.com"/.test(head)) return 'disqus';
    if (/<rss\b[^>]*xmlns:wp="http:\/\/wordpress\.org\/export\/1\.\d+\/"/.test(head)) return 'wordpress';
    return null;
}

// Reads the comments out of an export, given as a Buffer or a stream. A Buffer is
// fed to the parser in small pieces, so the server keeps answering while it reads.
export function parseExport(source, format) {
    return FORMATS[format](Buffer.isBuffer(source) ? Readable.from(pieces(source)) : source);
}

async function* pieces(buffer, size = 64 * 1024) {
    for (let i = 0; i < buffer.length; i += size) {
        yield buffer.subarray(i, i + size);
        await breathe();
    }
}

// The thread a comment belongs to, as Discuss stores it: the page's path with
// trailing slashes removed, and "/" for the home page. Comments for another
// domain's copy of the same page land on the same thread, which is what moving
// a blog to a new domain needs.
export function threadPath(url) {
    try {
        return normaliseThreadKey(new URL(url).pathname);
    } catch {
        return '';
    }
}

const SKIPPED = { spam: 'spam', deleted: 'deleted', pingback: 'pingbacks', other: 'other', 'no-thread': 'without a thread' };

// Lets the server answer other requests during a long import.
const breathe = () => new Promise(resolve => setImmediate(resolve));
const BATCH = 500;

// Plans and, when `write` is true, runs an import. Returns a summary either way.
export async function importComments(db, { site, records, write = false, authorEmail = '', keepEmails = false }) {
    const owner = authorEmail.trim().toLowerCase();
    const summary = { found: records.length, imported: 0, pending: 0, alreadyImported: 0, threads: new Set(), skipped: {}, replies: 0, movedUp: 0 };
    const skip = (why) => { summary.skipped[why] = (summary.skipped[why] || 0) + 1; };

    // The first record with each ref is the one that counts.
    const byRef = new Map();
    const keep = [];
    for (const r of records) {
        const path = threadPath(r.url);
        if (!r.ref) skip('without an id');
        else if (byRef.has(r.ref)) skip('duplicate');
        else {
            byRef.set(r.ref, r);
            if (SKIPPED[r.status]) skip(SKIPPED[r.status]);
            else if (!path) skip('without a page address');
            else if (!r.name || !r.raw) skip('empty');
            else if (Number.isNaN(r.createdAt)) skip('without a date');
            else keep.push({ ...r, path });
        }
    }
    const kept = new Set(keep.map(r => r.ref));

    // A reply whose parent isn't imported (deleted or spam, say) moves up to the
    // nearest comment above it that is, or becomes a comment of its own. A parent
    // on another page doesn't count, and a broken export can make parents point
    // at each other in a loop, so the climb stops at the first repeat.
    for (const r of keep) {
        let parent = r.parentRef;
        const seen = new Set([r.ref]);
        while (parent && !kept.has(parent) && !seen.has(parent)) {
            seen.add(parent);
            parent = byRef.get(parent)?.parentRef ?? null;
        }
        if (parent && (!kept.has(parent) || parent === r.ref)) parent = null;
        if (parent && threadPath(byRef.get(parent).url) !== r.path) parent = null;
        if (parent !== r.parentRef) summary.movedUp++;
        r.parentRef = parent;
    }

    // Parents are written before their replies. Sorting by date does that for
    // almost every export, and the plan below catches a reply dated before its parent.
    keep.sort((a, b) => a.createdAt - b.createdAt);
    const existing = db.prepare('SELECT id, post_url, is_deleted FROM comments WHERE domain_id = ? AND import_ref = ?');
    const usable = (row, path) => !row.is_deleted && row.post_url === path;

    // The plan: which comments are new, in an order where every parent comes
    // before its replies, and where each reply's parent is. A dry run stops here,
    // so its summary is the import's.
    const PLANNED = -1;
    const ids = new Map();
    const plan = [];
    let queue = keep;
    while (queue.length) {
        const waiting = [];
        for (const r of queue) {
            const found = existing.get(site.id, r.ref);
            if (found) {
                // Replies only attach to it if it's still there, on the same page.
                ids.set(r.ref, usable(found, r.path) ? found.id : 0);
                summary.alreadyImported++;
                continue;
            }
            if (r.parentRef && !ids.has(r.parentRef) && !existing.get(site.id, r.parentRef)) {
                waiting.push(r);
                continue;
            }
            if (r.parentRef) {
                const parent = ids.has(r.parentRef) ? ids.get(r.parentRef) : existing.get(site.id, r.parentRef);
                if (parent === PLANNED) r.parentId = PLANNED;
                else if (typeof parent === 'number') r.parentId = parent;
                else r.parentId = usable(parent, r.path) ? parent.id : 0;
                if (!r.parentId) summary.movedUp++;
            }
            ids.set(r.ref, PLANNED);
            plan.push(r);
            summary.imported++;
            if (r.status !== 'approved') summary.pending++;
            if (r.parentId) summary.replies++;
            summary.threads.add(r.path);
        }
        if (waiting.length && waiting.length === queue.length) {
            // Every comment left is waiting on another one that's waiting too, so
            // the export's parents form a loop. Walk one chain until it repeats,
            // and make the comment where it repeats a comment of its own.
            const waitingByRef = new Map(waiting.map(r => [r.ref, r]));
            const seen = new Set();
            let r = waiting[0];
            while (!seen.has(r.ref) && waitingByRef.has(r.parentRef)) {
                seen.add(r.ref);
                r = waitingByRef.get(r.parentRef);
            }
            r.parentRef = null;
            summary.movedUp++;
        }
        queue = waiting;
    }

    if (!write) return { ...summary, threads: summary.threads.size };

    // The import is written in batches, each in its own transaction, with a pause
    // between them so the server keeps answering readers and memory stays small.
    // If it stops partway, importing the same file again finishes it, since
    // comments that are already in are skipped.
    const insert = db.prepare(`
        INSERT INTO comments (name, email, avatar, content, content_raw, render_key, created_at, updated_at,
                              parent_id, post_url, domain_id, is_author, is_approved, import_ref)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const recount = db.prepare(`
        UPDATE comments SET reply_count = (
            SELECT COUNT(*) FROM comments AS r WHERE r.parent_id = ? AND r.is_deleted = 0
        ) WHERE id = ?
    `);
    for (let i = 0; i < plan.length; i += BATCH) {
        const batch = plan.slice(i, i + BATCH);
        for (const r of batch) {
            const { contentRaw, content, renderKey } = await prepareComment({ site, raw: r.raw, by: 'import' });
            r.raw = contentRaw;
            r.content = content;
            r.renderKey = renderKey;
        }
        db.transaction(() => {
            const parents = new Set();
            for (const r of batch) {
                const parentId = r.parentId === PLANNED ? ids.get(r.parentRef) : (r.parentId || 0);
                const approved = r.status === 'approved' ? 1 : 0;
                const isAuthor = owner && r.email.toLowerCase() === owner ? 1 : 0;
                const id = insert.run(r.name, keepEmails ? r.email : '', r.email ? getGravatarUrl(r.email) : null,
                    r.content, r.raw, r.renderKey, r.createdAt, r.createdAt, parentId, r.path, site.id, isAuthor, approved, r.ref).lastInsertRowid;
                ids.set(r.ref, id);
                if (parentId) parents.add(parentId);
                r.raw = r.content = null;
            }
            for (const id of parents) recount.run(id, id);
        })();
        await breathe();
    }

    return { ...summary, threads: summary.threads.size };
}
