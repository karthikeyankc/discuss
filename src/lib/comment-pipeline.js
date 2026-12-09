import { renderMarkdown, renderWithSlots, plainPiece } from './render.js';
import { hasBlockedWord } from './blocked-words.js';
import { getPluginHost, BASE_RENDER_KEY } from './plugins/host.js';
import { sanitizePluginOutput } from './plugins/sanitize.js';

// Every way a comment's text is saved goes through this file: a new comment, a
// commenter's edit, an admin's edit, an import, and re-rendering. Plugin hooks
// attach to these steps, so all of them get the same rendering and the same checks.

// The longest comment a visitor can post. It also caps what reaches a plugin.
export const MAX_COMMENT_LENGTH = 20000;

// Only the first 10 KB of a code block goes to a code plugin. The rest stays plain.
const MAX_CODE_FOR_PLUGIN = 10 * 1024;

// The site's plugins, or none when the server runs without a plugin host.
export function pluginsFor(site) {
    return getPluginHost()?.forSite(site) ?? null;
}

// Renders a comment's Markdown for a site. Returns { content, renderKey }.
//
// renderKey records what the comment was rendered with, so turning a render
// plugin on or off can re-render exactly the comments that need it. It's null
// when a plugin the site turned on didn't load, and it ends in "!" when a
// plugin failed on this comment, so a later re-render tries again.
// Limits on what one comment can ask of render plugins.
export const MAX_PIECES = { math: 50, code: 20 };
export const MAX_MATH_LENGTH = 2000;
export const COMMENT_RENDER_BUDGET_MS = 3000;
const YIELD_EVERY = 5;

export async function renderForSite(site, raw, plugins = pluginsFor(site)) {
    const math = plugins?.renderMath;
    const code = plugins?.renderCode;
    const baseKey = plugins ? plugins.renderKey : BASE_RENDER_KEY;
    if (!math && !code) return { content: renderMarkdown(raw), renderKey: baseKey };

    const host = getPluginHost();
    const { html, pieces } = renderWithSlots(raw, { math: Boolean(math), code: Boolean(code) });
    let failed = false;

    // One comment can't turn into thousands of plugin calls or hold the server
    // up. Pieces past the caps, or past the comment's time budget, are shown as
    // the commenter wrote them. Pieces run one after another, with a pause every
    // few, so a slow renderer can't block other requests for long.
    const deadline = Date.now() + COMMENT_RENDER_BUDGET_MS;
    const used = { math: 0, code: 0 };
    const outputs = [];
    for (const [i, piece] of pieces.entries()) {
        if (i && i % YIELD_EVERY === 0) await new Promise(resolve => setImmediate(resolve));
        const entry = piece.kind === 'math' ? math : code;
        const overCap = ++used[piece.kind] > MAX_PIECES[piece.kind] || (piece.kind === 'math' && piece.tex.length > MAX_MATH_LENGTH);
        if (overCap) {
            outputs.push(plainPiece(piece));
            continue;
        }
        if (Date.now() > deadline) {
            // Out of time this once, so a later re-render tries again.
            failed = true;
            outputs.push(plainPiece(piece));
            continue;
        }
        try {
            if (piece.kind === 'math') {
                const out = await host.call(entry, 'renderMath', { tex: piece.tex, display: piece.display }, site);
                outputs.push(sanitize(host, entry, out));
            } else {
                const head = piece.code.slice(0, MAX_CODE_FOR_PLUGIN);
                const out = await host.call(entry, 'renderCode', { code: head, lang: piece.lang, info: piece.info }, site);
                outputs.push(sanitize(host, entry, out) + plainPiece({ kind: 'code', code: piece.code.slice(MAX_CODE_FOR_PLUGIN) }));
            }
        } catch (err) {
            failed = true;
            console.error(`[plugin ${entry.plugin.name}]`, err.message || err);
            outputs.push(plainPiece(piece));
        }
    }

    // Every placeholder is swapped in one pass. Each render's placeholders carry
    // a random nonce, so a commenter can't type one.
    const nonce = pieces[0]?.slot.match(/^dslot([0-9a-f]+)n/)?.[1];
    const content = nonce
        ? html.replace(new RegExp(`dslot${nonce}n(\\d+)x`, 'g'), (whole, i) => outputs[Number(i)] ?? whole)
        : html;
    return { content, renderKey: baseKey && failed ? `${baseKey}!` : baseKey };
}

// A plugin's output, sanitised with only what its manifest declares.
function sanitize(host, entry, out) {
    if (typeof out !== 'string') throw new Error(`${entry.plugin.name} returned ${out === null ? 'null' : typeof out} instead of HTML`);
    return sanitizePluginOutput(out, host.sanitizeOptionsFor(entry.plugin));
}

// The HTML stored in comments.content for a comment's Markdown on a site.
export async function renderComment(site, raw) {
    return (await renderForSite(site, raw)).content;
}

// How strict each verdict is. When several checks disagree, the strictest wins.
const STRICTNESS = { allow: 0, pending: 1, spam: 2, reject: 3 };

// Prepares a comment's text for saving.
//
// `by` is 'visitor' for a commenter posting or editing, 'admin' for the site
// owner (from the dashboard, or posting while signed in), or 'import' for a
// comment brought over from another system. Moderation checks only apply to
// visitors, since the admin is the moderator and imported comments were
// moderated where they came from.
//
// For a visitor, `comment` and `request` describe the comment for spam plugins:
// comment is { name, email, postUrl, permalink, parentId } and request is
// { ip, userAgent, referrer }. `isEdit` is true for a commenter's edit.
//
// Returns the trimmed Markdown, its HTML, the render key, and a verdict.
// 'allow' means the comment can be shown. 'pending' means it waits for a
// moderator. 'spam' means it goes to the spam view. 'reject' means it can't be
// saved, and `message` says why. `reason` tells the moderator why a comment was held.
// Short input can render to far more HTML, such as a comment of bare links.
export const MAX_RENDERED_LENGTH = 100_000;

export async function prepareComment({ site, raw, by, comment = null, request = null, isEdit = false, plugins: given }) {
    const contentRaw = String(raw ?? '').trim();
    if (by === 'visitor' && contentRaw.length > MAX_COMMENT_LENGTH) {
        return { contentRaw, content: '', renderKey: null, verdict: 'reject', reason: null, message: `Comments can be up to ${MAX_COMMENT_LENGTH.toLocaleString('en-GB')} characters.` };
    }
    const plugins = given === undefined ? pluginsFor(site) : given;
    const { content, renderKey } = await renderForSite(site, contentRaw, plugins);
    if (by === 'visitor' && content.length > MAX_RENDERED_LENGTH) {
        return { contentRaw, content: '', renderKey: null, verdict: 'reject', reason: null, message: 'This comment is too long once formatted. Please shorten it.' };
    }

    let verdict = 'allow';
    let reason = null;
    let message = null;
    const raise = (next, why, msg) => {
        if (STRICTNESS[next] > STRICTNESS[verdict]) {
            verdict = next;
            reason = why;
            message = msg ?? null;
        }
    };

    if (by === 'visitor') {
        if (site.hold_for_review) raise('pending', 'This site holds every comment for review');
        if (hasBlockedWord(site.blocked_words, contentRaw)) raise('pending', 'Contains a blocked word');

        const checks = plugins?.beforeSave ?? [];
        if (checks.length && comment) {
            const host = getPluginHost();
            const input = {
                comment: { ...comment, content: contentRaw, html: content },
                isEdit,
                request: request ?? {},
            };
            const results = await Promise.all(checks.map(async entry => {
                const name = entry.plugin.name;
                try {
                    const out = await host.guardedCall(entry, 'beforeSave', input, site);
                    if (!out || !STRICTNESS.hasOwnProperty(out.verdict)) throw new Error(`returned ${JSON.stringify(out)} instead of a verdict`);
                    return { name, ...out };
                } catch (err) {
                    console.error(`[plugin ${name}]`, err.message || err);
                    // A check that fails holds the comment. It's never published unchecked.
                    return { name, verdict: 'pending', reason: `${name} couldn't check this comment` };
                }
            }));
            for (const r of results) {
                raise(r.verdict, r.reason ? String(r.reason).slice(0, 200) : `Flagged by ${r.name}`, r.verdict === 'reject' ? String(r.message || 'This comment can\'t be posted.').slice(0, 300) : null);
            }
        }
    }

    return { contentRaw, content, renderKey, verdict, reason, message };
}
