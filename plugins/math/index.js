// Temml's limits. Discuss already caps each piece at 2,000 characters, but a
// short macro can still expand without end, so cap the expansion too.
const OPTIONS = {
    trust: false,
    throwOnError: true,
    annotate: true,
    maxExpand: 1000,
    maxSize: [-100, 100],
};

// Temml styles its output with classes and inline styles. Discuss keeps neither:
// a plugin's classes must start with discuss-math-, and no output may carry a
// style attribute. So every class gets the prefix, and the few inline styles
// that carry meaning become classes that style.css draws.
const STYLE_CLASSES = [
    [/border\s*:\s*1px solid/, 'fbox'],
];

// Classes that only repeat what Discuss's own markup or a MathML attribute says.
const DROP_CLASSES = new Set(['tml-display']);

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escape = s => String(s).replace(/[&<>"]/g, c => ESCAPES[c]);

function restyle(html) {
    return html.replace(/<([a-z]+)((?:\s+[a-z-]+="[^"]*")*)(\s*\/?)>/gi, (tag, name, attrs, close) => {
        const classes = [];
        let rest = '';
        for (const [, key, value] of attrs.matchAll(/\s+([a-z-]+)="([^"]*)"/gi)) {
            if (key === 'class') {
                classes.push(...value.split(/\s+/).filter(c => c && !DROP_CLASSES.has(c)));
            } else if (key === 'style') {
                for (const [pattern, cls] of STYLE_CLASSES) if (pattern.test(value)) classes.push(cls);
            } else {
                rest += ` ${key}="${value}"`;
            }
        }
        if (name === 'math') classes.unshift(/\sdisplay="block"/.test(attrs) ? 'block' : 'inline');
        const cls = [...new Set(classes)].map(c => `discuss-math-${c.replace(/[^a-zA-Z0-9_-]/g, '')}`).join(' ');
        return `<${name}${cls ? ` class="${cls}"` : ''}${rest}${close}>`;
    });
}

// Temml is bundled in vendor/ rather than installed with Discuss, and loaded the
// first time a site renders math, so servers that never do don't carry it.
let temml;

export async function renderMath({ tex, display }) {
    temml ??= (await import('./vendor/temml.mjs')).default;
    try {
        return restyle(temml.renderToString(tex, { ...OPTIONS, displayMode: display }));
    } catch (err) {
        // TeX that doesn't parse is shown as the commenter wrote it, marked, with
        // the reason on hover. Returning it, rather than throwing, means Discuss
        // doesn't retry it on every re-render.
        if (err?.name !== 'ParseError') throw err;
        const source = display ? `$$${tex}$$` : `$${tex}$`;
        const reason = err.message.replace(/^ParseError:\s*/, '').split('\n')[0].replace(/\s*at position \d+:?\s*$/, '').trim();
        return `<span class="discuss-math-error" title="${escape(reason)}">${escape(source)}</span>`;
    }
}
