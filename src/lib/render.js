import crypto from 'crypto';
import MarkdownIt from 'markdown-it';
import sanitizeHtml from 'sanitize-html';
import { escapeHtml } from './escape-html.js';

// html: true lets commenters use <abbr>, <kbd> etc. directly.
// sanitize-html is the strict XSS gate — only the allowlist below passes through.
const OPTIONS = { html: true, linkify: true, typographer: true };

const ALLOWED_TAGS = [
    'p', 'br',
    'strong', 'em', 's', 'del', 'ins', 'mark', 'kbd', 'abbr', 'cite', 'sup', 'sub',
    'a',
    'ul', 'ol', 'li',
    'code', 'pre',
    'blockquote',
    'img',
];

const ALLOWED_ATTRIBUTES = {
    'a':    ['href', 'title', 'rel', 'target'],
    'abbr': ['title'],
    'img':  ['src', 'alt', 'title', 'loading', 'decoding', 'referrerpolicy'],
    'code': ['class'],
    '*':    ['lang'],
};

const SANITIZE = {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: ALLOWED_ATTRIBUTES,
    // A fenced block's language, so a site's CSS or a code plugin can use it.
    allowedClasses: { code: ['language-*'] },
    // Images are links to other sites, over HTTPS only, so a page served over
    // HTTPS never mixes in insecure content. Discuss doesn't host them. A relative
    // address would point at the page's own site, so it must be a full https://
    // URL.
    allowedSchemesByTag: { img: ['https'] },
    allowProtocolRelative: false,
    transformTags: {
        img(tagName, { src, ...attribs }) {
            // An image that can't be shown keeps its alt text.
            if (!isHttpsUrl(src)) return { tagName: 'span', attribs: {}, text: attribs.alt || '' };
            return {
                tagName: 'img',
                attribs: {
                    ...attribs,
                    src,
                    loading: 'lazy',
                    decoding: 'async',
                    referrerpolicy: 'no-referrer',
                },
            };
        },
        a(tagName, attribs) {
            return {
                tagName: 'a',
                attribs: {
                    ...attribs,
                    rel: 'nofollow noopener',
                    target: '_blank',
                },
            };
        },
    },
};

function isHttpsUrl(value) {
    try {
        return new URL(value).protocol === 'https:';
    } catch {
        return false;
    }
}

const plain = new MarkdownIt(OPTIONS);

export function renderMarkdown(raw) {
    return sanitizeHtml(plain.render(raw), SANITIZE);
}

// ── Rendering with plugins ──────────────────────────────────────────────────
//
// When a site has a math or code plugin, core still parses the Markdown. Each
// piece of math and each fenced code block becomes a placeholder holding a
// random value made for this render, so a commenter can't type one. The HTML is
// sanitised with core's list as usual, and the caller then swaps each
// placeholder for the plugin's own sanitised output.

const parsers = new Map();

function parser({ math, code }) {
    const key = `${math ? 'm' : ''}${code ? 'c' : ''}`;
    if (!parsers.has(key)) {
        const md = new MarkdownIt(OPTIONS);
        if (math) addMath(md);
        if (code) {
            md.renderer.rules.fence = (tokens, idx, _options, env) => {
                const token = tokens[idx];
                const info = token.info.trim();
                const lang = info.split(/\s+/)[0] || '';
                const slot = env.slot({ kind: 'code', code: token.content, lang, info });
                const cls = /^[\w+#.-]+$/.test(lang) ? ` class="language-${lang}"` : '';
                return `<pre><code${cls}>${slot}</code></pre>\n`;
            };
        }
        parsers.set(key, md);
    }
    return parsers.get(key);
}

// Returns { html, pieces }. Each piece has its placeholder `slot`, its `kind`
// ('math' or 'code'), and the input for the plugin.
export function renderWithSlots(raw, { math = false, code = false } = {}) {
    const nonce = crypto.randomBytes(12).toString('hex');
    const pieces = [];
    const env = {
        slot(piece) {
            const slot = `dslot${nonce}n${pieces.length}x`;
            pieces.push({ ...piece, slot });
            return slot;
        },
    };
    const html = sanitizeHtml(parser({ math, code }).render(raw, env), SANITIZE);
    return { html, pieces };
}

// What a piece shows when its plugin fails or isn't there: the commenter's own text.
export function plainPiece(piece) {
    if (piece.kind === 'code') return escapeHtml(piece.code);
    const delimiter = piece.display ? '$$' : '$';
    return escapeHtml(`${delimiter}${piece.tex}${delimiter}`);
}

// TeX math: $…$ inline and $$…$$ for display. An opening $ can't be followed by a
// space, a closing $ can't come after a space or before a digit, and \$ is a
// plain dollar sign, so "it costs $5 and $10" stays text. Those rules are for
// prices, so $$ may have spaces inside, and a $$ line ends a paragraph the way a
// code fence does. The rule runs before
// Markdown's escapes and emphasis, so \{ and a_1 * b_2 reach the plugin intact.
function addMath(md) {
    md.inline.ruler.before('escape', 'math_inline', (state, silent) => {
        const src = state.src;
        const start = state.pos;
        if (src[start] !== '$') return false;
        const display = src[start + 1] === '$';
        const open = display ? 2 : 1;
        const first = src[start + open];
        if (first === undefined || (!display && /\s/.test(first))) return false;

        // Once a search finds no closer from some point on, no later $ can have
        // one either, so a comment full of lone $ signs stays a single pass.
        const noCloser = (state.__mathNoCloser ??= { inline: Infinity, display: Infinity });
        const kind = display ? 'display' : 'inline';
        if (start + open >= noCloser[kind]) return false;

        let end = start + open;
        for (;;) {
            end = src.indexOf(display ? '$$' : '$', end);
            if (end === -1) {
                noCloser[kind] = Math.min(noCloser[kind], start + open);
                return false;
            }
            if (src[end - 1] === '\\') { end += 1; continue; }
            if (!display && (/\s/.test(src[end - 1]) || /\d/.test(src[end + 1] || ''))) { end += 1; continue; }
            break;
        }
        if (!silent) {
            const token = state.push('math_inline', '', 0);
            token.content = display ? src.slice(start + open, end).trim() : src.slice(start + open, end);
            token.meta = { display };
        }
        state.pos = end + open;
        return true;
    });

    md.block.ruler.before('fence', 'math_block', (state, startLine, endLine, silent) => {
        const startPos = state.bMarks[startLine] + state.tShift[startLine];
        if (state.src.slice(startPos, startPos + 2) !== '$$') return false;
        const firstLine = state.src.slice(startPos + 2, state.eMarks[startLine]);
        // $$ x $$ on one line is handled as inline display math.
        if (firstLine.trim().endsWith('$$') && firstLine.trim().length > 2) return false;
        let line = startLine + 1;
        const body = [firstLine];
        for (; line < endLine; line++) {
            const text = state.src.slice(state.bMarks[line] + state.tShift[line], state.eMarks[line]);
            if (text.trim().endsWith('$$')) {
                body.push(text.trim().slice(0, -2));
                break;
            }
            body.push(text);
        }
        if (line >= endLine) return false;
        if (silent) return true;
        const token = state.push('math_block', '', 0);
        token.content = body.join('\n').trim();
        token.map = [startLine, line + 1];
        state.line = line + 1;
        return true;
    }, { alt: ['paragraph', 'reference', 'blockquote', 'list'] });

    md.renderer.rules.math_inline = (tokens, idx, _options, env) =>
        env.slot({ kind: 'math', tex: tokens[idx].content, display: tokens[idx].meta.display });
    md.renderer.rules.math_block = (tokens, idx, _options, env) =>
        `<p>${env.slot({ kind: 'math', tex: tokens[idx].content, display: true })}</p>\n`;
}
