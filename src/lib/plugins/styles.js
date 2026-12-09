// Checks a plugin's stylesheet and prepares it to be served. A plugin's CSS
// reaches every page that shows its output, so it may only style its own
// classes, and it can't load anything from outside its own folder.
//
// The rules, from docs/design/plugins.md:
// - Every selector starts with a class of the plugin's own, `.discuss-<plugin>-`,
//   and uses only those classes, element names, combinators, and a short list of
//   pseudo-classes. No ids, attribute selectors, `*`, or escapes.
// - The only at-rules are `@media` and `@font-face`. A font's family name starts
//   with `discuss-<plugin>-`.
// - `url()` points only at a font file in the plugin's own folder.
// - No `!important`, and no `position: fixed` or `sticky`.

import fs from 'fs';
import path from 'path';

export const MAX_STYLE_BYTES = 32 * 1024;
export const MAX_FONT_BYTES = 256 * 1024;
export const FONT_TYPES = { woff2: 'font/woff2', woff: 'font/woff' };

const PSEUDO = new Set([':hover', ':focus', ':focus-visible', ':active', ':first-child', ':last-child', '::before', '::after', '::selection']);

// Checks one selector, such as `.discuss-code-line > span::before`.
function selectorProblem(selector, prefix) {
    if (!selector.startsWith(prefix)) return `selector "${selector}" must start with ${prefix}`;
    const token = /\s*([>+~])\s*|\s+|\.([a-z0-9_-]+)|([a-z][a-z0-9]*)|(::?[a-z-]+)/giy;
    let pos = 0;
    while (pos < selector.length) {
        token.lastIndex = pos;
        const m = token.exec(selector);
        if (!m || m[0] === '') return `selector "${selector}" uses something plugins can't, at "${selector.slice(pos, pos + 12)}"`;
        if (m[2] !== undefined && !`.${m[2]}`.startsWith(prefix)) return `selector "${selector}" uses a class that isn't the plugin's own, .${m[2]}`;
        if (m[4] !== undefined && !PSEUDO.has(m[4].toLowerCase())) return `selector "${selector}" uses ${m[4]}, which plugins can't`;
        pos = token.lastIndex;
    }
    return null;
}

// Checks the declarations inside one block, and rewrites url()s to the plugin's
// own font files.
function declarationsProblem(block, ctx) {
    if (/!\s*important/i.test(block)) return '!important isn\'t allowed';
    if (/position\s*:\s*(fixed|sticky)/i.test(block)) return 'position: fixed and sticky aren\'t allowed';
    if (/expression\s*\(|javascript:|-moz-binding|behavior\s*:/i.test(block)) return 'that declaration isn\'t allowed';
    let problem = null;
    const rewritten = block.replace(/url\(\s*(['"]?)([^'")\s]+)\1\s*\)/gi, (whole, quote, file) => {
        const ext = path.extname(file).slice(1).toLowerCase();
        if (!FONT_TYPES[ext] || !/^[a-z0-9][a-z0-9._-]*$/i.test(file)) {
            problem = `url(${file}) must be a .woff2 or .woff file in the plugin's folder`;
            return whole;
        }
        const full = path.join(ctx.folder, file);
        if (!fs.existsSync(full)) {
            problem = `font file "${file}" is missing`;
            return whole;
        }
        if (fs.statSync(full).size > MAX_FONT_BYTES) {
            problem = `font file "${file}" is larger than ${MAX_FONT_BYTES / 1024} KB`;
            return whole;
        }
        ctx.fonts.set(file, { path: full, type: FONT_TYPES[ext] });
        return `url("/api/plugin-assets/${ctx.name}/${file}?v=${encodeURIComponent(ctx.version)}")`;
    });
    if (problem) return problem;
    if (/url\s*\(/i.test(rewritten.replace(/url\("\/api\/plugin-assets\/[^"]+"\)/g, ''))) return 'url() must point at a font file in the plugin\'s folder';
    ctx.block = rewritten;
    return null;
}

const minifyBlock = block => block.trim().replace(/\s+/g, ' ').replace(/\s*([:;,])\s*/g, '$1').replace(/;$/, '');

// Parses a list of rules, at the top level or inside @media. Returns the
// minified CSS, or throws with the first problem.
function parseRules(css, ctx, nested) {
    let out = '';
    let pos = 0;
    while (pos < css.length) {
        const open = css.indexOf('{', pos);
        if (open === -1) {
            if (css.slice(pos).trim()) throw new Error(`unexpected "${css.slice(pos).trim().slice(0, 20)}"`);
            break;
        }
        const prelude = css.slice(pos, open).trim();
        if (/^@media\b/i.test(prelude)) {
            if (nested) throw new Error('@media can\'t be nested');
            let depth = 1;
            let i = open + 1;
            for (; i < css.length && depth; i++) {
                if (css[i] === '{') depth++;
                else if (css[i] === '}') depth--;
            }
            if (depth) throw new Error('a { is never closed');
            const condition = prelude.replace(/\s+/g, ' ');
            if (/url|[;{}\\]/i.test(condition)) throw new Error(`"${condition}" isn't an allowed media query`);
            out += `${condition}{${parseRules(css.slice(open + 1, i - 1), ctx, true)}}`;
            pos = i;
            continue;
        }
        const close = css.indexOf('}', open);
        if (close === -1) throw new Error('a { is never closed');
        const block = css.slice(open + 1, close);
        if (block.includes('{')) throw new Error(`"${prelude}" has a nested block`);
        if (/^@font-face$/i.test(prelude)) {
            if (nested) throw new Error('@font-face belongs at the top level');
            const family = block.match(/font-family\s*:\s*(['"])([^'"]+)\1/i)?.[2];
            if (!family || !family.startsWith(ctx.prefix.slice(1))) throw new Error(`a @font-face's font-family must be quoted and start with ${ctx.prefix.slice(1)}`);
            const problem = declarationsProblem(block, ctx);
            if (problem) throw new Error(problem);
            out += `@font-face{${minifyBlock(ctx.block)}}`;
        } else if (prelude.startsWith('@')) {
            throw new Error(`${prelude.split(/\s/)[0]} isn't allowed, only @media and @font-face`);
        } else {
            if (!prelude) throw new Error('a rule has no selector');
            const selectors = prelude.split(',').map(s => s.trim().replace(/\s+/g, ' '));
            for (const selector of selectors) {
                const problem = selectorProblem(selector, ctx.prefix);
                if (problem) throw new Error(problem);
            }
            const problem = declarationsProblem(block, ctx);
            if (problem) throw new Error(problem);
            out += `${selectors.join(',')}{${minifyBlock(ctx.block)}}`;
        }
        pos = close + 1;
    }
    return out;
}

// Reads and checks a plugin's stylesheet. Returns { css, fonts } with the
// stylesheet minified and its font URLs pointing at Discuss, or throws with
// the first problem found.
export function loadPluginStyle({ folder, file, name, version }) {
    const full = path.join(folder, file);
    if (path.dirname(full) !== folder) throw new Error('style must be in the plugin\'s own folder');
    const raw = fs.readFileSync(full, 'utf8');
    if (Buffer.byteLength(raw) > MAX_STYLE_BYTES) throw new Error(`style is larger than ${MAX_STYLE_BYTES / 1024} KB`);
    if (raw.includes('\\')) throw new Error('style can\'t use backslash escapes');
    const ctx = { folder, name, version, prefix: `.discuss-${name}-`, fonts: new Map(), block: '' };
    const css = parseRules(raw.replace(/\/\*[\s\S]*?\*\//g, ''), ctx, false);
    return { css, fonts: ctx.fonts };
}
