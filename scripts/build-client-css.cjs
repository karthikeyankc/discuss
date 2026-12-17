/**
 * build-client-css.cjs
 * Builds public/client.css for the embeddable widget. It compiles
 * src/design-system/client.css (which imports DDS) through Tailwind, scopes
 * every selector under #discuss-comments with a discuss- class prefix, drops
 * the dashboard-only components, appends src/client/widget.css, then
 * tree-shakes and minifies the result.
 *
 * Tree-shaking keeps a design-system rule only if every discuss- class in it
 * appears somewhere in the widget's source (src/client/), and drops base
 * styles for elements a comment can never contain. Custom properties and
 * animations that nothing references go too. A class the widget starts using
 * later comes back on its own at the next build.
 */

const fs = require('fs');
const path = require('path');
const postcss        = require('postcss');
const tailwindcss    = require('@tailwindcss/postcss');
const prefixSelector = require('postcss-prefix-selector');
const { transform } = require('lightningcss');
const { darkStyles } = require('./dark-styles.cjs');

const ROOT = path.join(__dirname, '..');
const designSystemPath = path.join(ROOT, 'src/design-system/client.css');
const widgetPath       = path.join(ROOT, 'src/client/widget.css');
const outputPath       = path.join(ROOT, 'public/client.css');

// Marks where the design-system CSS ends and widget.css begins in the output.
const WIDGET_SENTINEL = '/* ── Widget component styles (src/client/widget.css) ── */';

// Admin-shell class FAMILIES — any selector that contains one of these strings
// as a class name is admin-only and should be stripped from the widget bundle.
const ADMIN_FAMILIES = [
    'discuss-navbar',
    'discuss-stat-card',
    'discuss-breadcrumb',
    'discuss-app-sidebar',
    'discuss-page-container',
];

// Admin-shell classes that require an EXACT match (not a prefix),
// to avoid colliding with widget classes like .discuss-section-title.
const ADMIN_EXACT = ['.discuss-section', '.discuss-row'];

function isAdminSelector(selector) {
    const inner = selector.replace(/^#discuss-comments\s*/, '');
    // Remove any class that belongs to an admin-only family (covers -child variants too)
    if (ADMIN_FAMILIES.some(f => inner.includes('.' + f))) return true;
    // Remove exact admin-only classes (avoid false-positives like .discuss-section-title)
    return ADMIN_EXACT.some(cls => {
        const idx = inner.indexOf(cls);
        if (idx === -1) return false;
        const next = inner[idx + cls.length];
        return !next || /^[:, {]/.test(next);
    });
}

function stripAdminPlugin() {
    return {
        postcssPlugin: 'strip-admin-components',
        Rule(rule) {
            if (rule.selectors && rule.selectors.some(isAdminSelector)) rule.remove();
        },
    };
}
stripAdminPlugin.postcss = true;

// Every discuss- class the widget's markup can use, read from its JavaScript
// only. Reading widget.css too would keep alive every class it merely styles.
// admin.js counts, because the dashboard's thread view loads this stylesheet.
const clientDir = path.join(ROOT, 'src/client');
const clientSources = fs.readdirSync(clientDir)
    .filter(f => /\.js$/.test(f))
    .map(f => fs.readFileSync(path.join(clientDir, f), 'utf8'))
    .join('\n');
const USED_CLASSES = new Set(clientSources.match(/discuss-[a-z0-9-]+/g));
// Classes built from a prefix, such as `discuss-avatar-c${n}`, count as used.
const USED_PREFIXES = [...clientSources.matchAll(/(discuss-[a-z0-9-]*)\$\{/g)].map(m => m[1]);
const classIsUsed = name => USED_CLASSES.has(name) || USED_PREFIXES.some(p => name.startsWith(p));

// Elements the sanitiser never lets into a comment (src/lib/render.js), minus
// any the widget's own markup uses, such as the h3 title and h4 comment count.
const NEVER_IN_COMMENTS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'dl', 'dt', 'dd', 'figure', 'figcaption',
    'progress', 'summary', 'optgroup', 'video', 'canvas', 'audio', 'iframe', 'embed', 'object', 'menu', 'samp'];

// Preflight rules for native controls the widget never renders: file pickers,
// search fields, date pickers, and number spinners. The dashboard's date field
// sits inside a widget, but the dashboard's own stylesheet carries these rules.
const DEAD_PSEUDO = /::?(file-selector-button|-webkit-(search-decoration|date-and-time-value|datetime-edit[\w-]*|calendar-picker-indicator|inner-spin-button|outer-spin-button))/;
const absent = NEVER_IN_COMMENTS.filter(tag => !new RegExp(`<${tag}[\\s>]`).test(clientSources) && !new RegExp(`createElement\\(['"]${tag}['"]\\)`).test(clientSources));
const ABSENT_ELEMENTS = new RegExp(`(^|[\\s>+~(,])(${absent.join('|')})(?![\\w-])`);

function selectorIsLive(selector) {
    const classes = selector.match(/\.discuss-[a-z0-9-]+/g) || [];
    if (classes.some(c => !classIsUsed(c.slice(1)))) return false;
    if (DEAD_PSEUDO.test(selector)) return false;
    return !ABSENT_ELEMENTS.test(selector.replace(/(:where\()?#discuss-comments\)?/g, ''));
}

// Keeps only the live selectors of each rule, and drops a rule left with none.
function shake(root) {
    root.walkRules(rule => {
        if (rule.parent.type === 'atrule' && /keyframes/.test(rule.parent.name)) return;
        const live = rule.selectors.filter(selectorIsLive);
        if (!live.length) rule.remove();
        else if (live.length !== rule.selectors.length) rule.selectors = live;
    });
    removeEmptyAtRules(root);
}

function treeShakePlugin() {
    return {
        postcssPlugin: 'tree-shake-widget',
        OnceExit(root) {
            shake(root);
        },
    };
}
treeShakePlugin.postcss = true;

function removeEmptyAtRules(root) {
    let removed = true;
    while (removed) {
        removed = false;
        root.walkAtRules(a => {
            if (a.nodes && a.nodes.length === 0) { a.remove(); removed = true; }
        });
    }
}

// Drops custom properties and animations that nothing in the widget's CSS or
// JavaScript refers to. Only the design-system part is pruned.
function pruneUnreferenced(ddsCss, widgetCss) {
    const everything = ddsCss + widgetCss + clientSources;
    const usedVars = new Set(everything.match(/var\(\s*--[\w-]+/g)?.map(v => v.replace(/var\(\s*/, '')));
    for (const m of clientSources.matchAll(/['"`](--[\w-]+)['"`]/g)) usedVars.add(m[1]);
    const root = postcss.parse(ddsCss);
    // A variable used only by another variable that gets dropped is dropped too,
    // so this repeats until nothing changes.
    for (let changed = true; changed;) {
        changed = false;
        const css = root.toString() + widgetCss + clientSources;
        const used = new Set(css.match(/var\(\s*--[\w-]+/g)?.map(v => v.replace(/var\(\s*/, '')));
        for (const m of clientSources.matchAll(/['"`](--[\w-]+)['"`]/g)) used.add(m[1]);
        root.walkDecls(/^--/, d => {
            if (used.has(d.prop)) return;
            d.remove();
            changed = true;
        });
    }
    root.walkAtRules('property', a => { if (!usedVars.has(a.params.trim())) a.remove(); });
    root.walkAtRules(/keyframes$/, a => {
        const name = a.params.trim();
        if (!new RegExp(`animation(-name)?\\s*:[^;}]*\\b${name}\\b`).test(everything.replace(a.toString(), ''))) a.remove();
    });
    root.walkRules(r => { if (r.nodes.length === 0) r.remove(); });
    removeEmptyAtRules(root);
    return root.toString();
}

// The browsers the design system supports (dds.md): Safari 16.4, Chrome 111, Firefox 128.
const TARGETS = { safari: (16 << 16) | (4 << 8), chrome: 111 << 16, firefox: 128 << 16 };
const minify = (css, filename) => transform({ filename, code: Buffer.from(css), minify: true, targets: TARGETS }).code.toString();

const input = fs.readFileSync(designSystemPath, 'utf8');

postcss([
    tailwindcss(),
    prefixSelector({
        prefix: '#discuss-comments',
        transform(prefix, selector) {
            if (selector.includes('#discuss-comments')) return selector;
            if (['html', 'body', ':root'].includes(selector)) return '#discuss-comments';
            if (selector.startsWith('.')) {
                // Every class in the selector gets the prefix, so a rule such as
                // `.checkbox-input:checked + .checkbox-box` matches the widget's markup.
                // Attribute selectors, like [href$=".pdf"], are left as they are.
                const prefixed = selector.split(/(\[[^\]]*\])/)
                    .map((part, i) => (i % 2 ? part : part.replace(/\.(?!discuss-)(-?[_a-zA-Z])/g, '.discuss-$1')))
                    .join('');
                return `${prefix} ${prefixed}`;
            }
            return `${prefix} ${selector}`;
        },
    }),
    stripAdminPlugin(),
    treeShakePlugin(),
])
    .process(input, { from: designSystemPath, to: outputPath })
    .then(result => {
        // widget.css is trimmed by the same rules as the design system.
        const widgetRoot = postcss.parse(fs.readFileSync(widgetPath, 'utf8'));
        shake(widgetRoot);
        const widget   = widgetRoot.toString();
        // The dark styles live in the script, and the variables they use live here.
        const dds      = pruneUnreferenced(result.css, widget + darkStyles());
        const combined = minify(dds, 'dds.css') + '\n' + WIDGET_SENTINEL + '\n' + minify(widget, 'widget.css') + '\n';
        fs.writeFileSync(outputPath, combined);
        const kb = (combined.length / 1024).toFixed(1);
        console.log(`✓ client.css built — ${kb} KB`);
    })
    .catch(err => {
        console.error('✗ CSS build failed:', err.message || err);
        process.exit(1);
    });
