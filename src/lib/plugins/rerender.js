import { renderForSite, pluginsFor } from '../comment-pipeline.js';
import { BASE_RENDER_KEY } from './host.js';

// Re-renders a site's comments after its render plugins change: one turned on
// or off, updated, or given a different setting. Each comment records the key
// it was rendered with, and the job re-renders every comment whose key doesn't
// match the site's current one.
//
// It works in batches with a pause between them, so the server keeps answering
// readers. A write only goes through if the comment hasn't changed since the
// job read it, so an edit made meanwhile is never overwritten. Comments from
// before Discuss kept the commenter's Markdown hold HTML as their source, and
// are left as they are.

const BATCH = 150;
const PAUSE_MS = 25;

const running = new Map();

// Starts a re-render for a site, or queues one more pass if it's already running.
export function rerenderSite(db, site, options) {
    const state = running.get(site.id);
    if (state) {
        state.again = true;
        return state.promise;
    }
    const entry = { again: false };
    entry.promise = (async () => {
        let total = 0;
        try {
            do {
                entry.again = false;
                total += await rerenderOnce(db, site, options);
            } while (entry.again);
        } finally {
            running.delete(site.id);
        }
        return total;
    })();
    running.set(site.id, entry);
    return entry.promise;
}

// One pass over a site. Returns how many comments it re-rendered.
export async function rerenderOnce(db, site, { pauseMs = PAUSE_MS } = {}) {
    const plugins = pluginsFor(site);
    const target = plugins ? plugins.renderKey : BASE_RENDER_KEY;
    // A render plugin the site turned on didn't load. Keep what's stored until it does.
    if (!target) return 0;

    const select = db.prepare(`
        SELECT id, content, content_raw, updated_at FROM comments
        WHERE domain_id = ? AND id > ? AND COALESCE(render_key, ?) != ?
        ORDER BY id LIMIT ?
    `);
    const write = db.prepare('UPDATE comments SET content = ?, render_key = ? WHERE id = ? AND updated_at = ?');
    const markLegacy = db.prepare('UPDATE comments SET render_key = ? WHERE id = ? AND updated_at = ?');

    let lastId = 0;
    let count = 0;
    for (;;) {
        const rows = select.all(site.id, lastId, BASE_RENDER_KEY, target, BATCH);
        if (!rows.length) break;
        for (const row of rows) {
            lastId = row.id;
            if (!row.content_raw || row.content_raw === row.content) {
                markLegacy.run(target, row.id, row.updated_at);
                continue;
            }
            const { content, renderKey } = await renderForSite(site, row.content_raw, plugins);
            if (write.run(content, renderKey, row.id, row.updated_at).changes) count++;
        }
        await new Promise(resolve => setTimeout(resolve, pauseMs));
    }
    return count;
}

// At startup, finishes any re-render a restart interrupted.
export function resumeRerenders(db) {
    const sites = db.prepare('SELECT DISTINCT d.* FROM domains d JOIN site_plugins p ON p.domain_id = d.id').all();
    for (const site of sites) {
        rerenderSite(db, site).catch(err => console.error(`[plugins] re-render for ${site.domain} failed:`, err));
    }
}
