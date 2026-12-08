/**
 * build-client-css.cjs
 * Builds public/client.css for the embeddable widget. It compiles
 * src/design-system/client.css (which imports DDS) through Tailwind, scopes
 * every selector under #discuss-comments with a discuss- class prefix, drops
 * the dashboard-only components, and appends src/client/widget.css.
 */

const fs = require('fs');
const path = require('path');
const postcss        = require('postcss');
const tailwindcss    = require('@tailwindcss/postcss');
const autoprefixer   = require('autoprefixer');
const prefixSelector = require('postcss-prefix-selector');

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

const input = fs.readFileSync(designSystemPath, 'utf8');

postcss([
    tailwindcss(),
    autoprefixer(),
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
])
    .process(input, { from: designSystemPath, to: outputPath })
    .then(result => {
        const widget   = fs.readFileSync(widgetPath, 'utf8');
        const combined = result.css + '\n\n' + WIDGET_SENTINEL + '\n' + widget;
        fs.writeFileSync(outputPath, combined);
        const kb = (combined.length / 1024).toFixed(1);
        console.log(`✓ client.css built — ${kb} KB`);
    })
    .catch(err => {
        console.error('✗ CSS build failed:', err.message || err);
        process.exit(1);
    });
