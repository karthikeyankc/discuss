import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import zlib from 'zlib';

// The widget's stylesheet is the design system, tree-shaken to the classes the
// widget uses and renamed to start with discuss-, followed by the widget's own
// CSS. Both parts are minified.
const built = fs.readFileSync(new URL('../public/client.css', import.meta.url), 'utf8');
const sentinel = built.indexOf('/* ── Widget component styles');
const dds = built.slice(0, sentinel);
const selectors = dds.match(/#discuss-comments[^{}@;]*(?=\{)/g) || [];

test('the stylesheet keeps the design system and the widget CSS apart', () => {
    assert.ok(sentinel > 0);
    assert.ok(selectors.length > 20);
});

test('every class in a design-system selector carries the discuss- prefix', () => {
    const unprefixed = selectors.filter(s => /\.(?!discuss-)-?[_a-zA-Z]/.test(s.replace(/\[[^\]]*\]/g, '')));
    assert.deepEqual(unprefixed, []);
});

test('design-system components the widget never uses are left out', () => {
    for (const unused of ['.discuss-modal', '.discuss-dropdown', '.discuss-toast', '.discuss-table', '.discuss-sidebar']) {
        assert.ok(!dds.includes(unused), `${unused} should be tree-shaken`);
    }
    for (const used of ['.discuss-btn-primary', '.discuss-badge-info', '.discuss-badge-warning', '.discuss-avatar']) {
        assert.ok(dds.includes(used), `${used} is used by the widget`);
    }
});

test('the compressed copies match the files they were made from', () => {
    for (const file of ['client.js', 'client.css', 'client-admin.js']) {
        const original = fs.readFileSync(new URL(`../public/${file}`, import.meta.url));
        const br = fs.readFileSync(new URL(`../public/${file}.br`, import.meta.url));
        const gz = fs.readFileSync(new URL(`../public/${file}.gz`, import.meta.url));
        assert.ok(zlib.brotliDecompressSync(br).equals(original), `${file}.br is stale, run npm run build`);
        assert.ok(zlib.gunzipSync(gz).equals(original), `${file}.gz is stale, run npm run build`);
    }
});

// The landing page and the README call the core widget 10 KB, gzipped at level 9
// as `npm run bundle-size` measures it. Past 10.75 KiB that stops being a fair
// rounding, so growing the widget further means trimming it or changing that copy,
// and then this budget. Plugin stylesheets load separately and don't count.
const WIDGET_BUDGET = 11_008;

test('the widget stays within its size budget', () => {
    const sizes = ['client.js', 'client.css'].map(f =>
        zlib.gzipSync(fs.readFileSync(new URL(`../public/${f}`, import.meta.url)), { level: 9 }).length);
    const total = sizes[0] + sizes[1];
    assert.ok(total <= WIDGET_BUDGET,
        `The widget is ${total} bytes gzipped (client.js ${sizes[0]}, client.css ${sizes[1]}), over its budget of ${WIDGET_BUDGET}.`);
});
