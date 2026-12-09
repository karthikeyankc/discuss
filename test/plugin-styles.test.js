import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { fileURLToPath } from 'url';
import { createTestDb, seedTestDb } from './helpers/db.js';

process.env.JWT_SECRET = 'test-secret-for-plugin-style-tests';
process.env.NODE_ENV = 'test';

const { loadPluginStyle } = await import('../src/lib/plugins/styles.js');
const { loadPlugins } = await import('../src/lib/plugins/registry.js');
const { createPluginHost, setPluginHost } = await import('../src/lib/plugins/host.js');
const { renderForSite, MAX_PIECES } = await import('../src/lib/comment-pipeline.js');
const { renderWithSlots } = await import('../src/lib/render.js');
const { buildCommentsRouter } = await import('../src/routes/api/comments.js');
const { buildPluginAssetsRouter } = await import('../src/routes/api/plugin-assets.js');

const FIXTURES = fileURLToPath(new URL('./fixtures/plugins', import.meta.url));
const plugins = await loadPlugins([{ dir: FIXTURES, official: true }]);
after(() => setPluginHost(null));

// Writes a stylesheet into a throwaway plugin folder and checks it.
function check(css, files = {}) {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'discuss-style-'));
    fs.writeFileSync(path.join(folder, 'style.css'), css);
    for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(folder, name), body);
    try {
        return loadPluginStyle({ folder, file: 'style.css', name: 'hl', version: '2.0.0' });
    } finally {
        fs.rmSync(folder, { recursive: true, force: true });
    }
}

test('a stylesheet that keeps to its own classes is minified, and its font URL points at Discuss', () => {
    const { css, fonts } = check(`
        /* comment */
        @font-face { font-family: "discuss-hl-mono"; src: url(mono.woff2) format("woff2"); }
        .discuss-hl-kw, .discuss-hl-line > span::before { color : light-dark(#d73a49, #ff7b72) ; }
        @media (prefers-reduced-motion: reduce) { .discuss-hl-kw:hover { transition: none; } }
    `, { 'mono.woff2': 'font' });
    assert.equal(css, '@font-face{font-family:"discuss-hl-mono";src:url("/api/plugin-assets/hl/mono.woff2?v=2.0.0") format("woff2")}'
        + '.discuss-hl-kw,.discuss-hl-line > span::before{color:light-dark(#d73a49,#ff7b72)}'
        + '@media (prefers-reduced-motion: reduce){.discuss-hl-kw:hover{transition:none}}');
    assert.deepEqual([...fonts.keys()], ['mono.woff2']);
});

test('a stylesheet that reaches outside its own classes or folder is refused', () => {
    const refused = {
        'another class': '.discuss-hl-kw .discuss-btn { color: red }',
        'not starting with its class': 'span .discuss-hl-kw { color: red }',
        'an id': '.discuss-hl-kw #discuss-comments { color: red }',
        'an attribute selector': '.discuss-hl-kw[data-x] { color: red }',
        'the universal selector': '.discuss-hl-kw * { color: red }',
        'a pseudo-class like :has': '.discuss-hl-kw:has(span) { color: red }',
        '@import': '@import "x.css"; .discuss-hl-kw { color: red }',
        '@keyframes': '@keyframes spin { from { opacity: 0 } }',
        'a remote url': '.discuss-hl-kw { background: url(https://evil.example/x.png) }',
        'a data url': '.discuss-hl-kw { background: url(data:image/png;base64,AAAA) }',
        'a missing font': '@font-face { font-family: "discuss-hl-x"; src: url(nope.woff2) }',
        'a font family of another name': '@font-face { font-family: "Inter"; src: url(mono.woff2) }',
        '!important': '.discuss-hl-kw { color: red !important }',
        'position: fixed': '.discuss-hl-kw { position: fixed; inset: 0 }',
        'escapes': '.discuss-hl-kw { content: "\\41" }',
        'nested @media': '@media (min-width: 1px) { @media (min-width: 2px) { .discuss-hl-kw { color: red } } }',
        'an unclosed block': '.discuss-hl-kw { color: red',
    };
    for (const [why, css] of Object.entries(refused)) {
        assert.throws(() => check(css, { 'mono.woff2': 'font' }), Error, why);
    }
    assert.throws(() => check('.discuss-hl-kw{}' + ' '.repeat(33 * 1024)), /larger than/);
});

test("a site's plugin stylesheet is listed in its config, served compressed and cached for good, with its font", async () => {
    const db = createTestDb();
    const { domainId } = await seedTestDb(db);
    const host = createPluginHost(db, plugins, { log: { log() {}, warn() {}, error() {} } });
    setPluginHost(host);
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api/comments', buildCommentsRouter(db, { limits: false }));
    app.use('/api', buildPluginAssetsRouter());
    const server = await new Promise(resolve => { const s = app.listen(0, () => resolve(s)); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const origin = { Origin: 'https://example.com' };
    try {
        let config = await (await fetch(`${base}/api/comments/config`, { headers: origin })).json();
        assert.equal(config.plugin_css, null, 'no stylesheet before a styled plugin is on');

        host.install(domainId, 'styled-code');
        config = await (await fetch(`${base}/api/comments/config`, { headers: origin })).json();
        assert.match(config.plugin_css.href, /^\/api\/plugin-styles\/[0-9a-f]{16}\.css$/);
        assert.deepEqual(config.plugin_css.prefixes, ['discuss-styled-code-']);

        const res = await fetch(base + config.plugin_css.href, { headers: { 'Accept-Encoding': 'br' } });
        assert.equal(res.status, 200);
        assert.equal(res.headers.get('content-type'), 'text/css; charset=utf-8');
        assert.match(res.headers.get('cache-control'), /immutable/);
        assert.match(await res.text(), /\.discuss-styled-code-kw/);

        const font = await fetch(`${base}/api/plugin-assets/styled-code/mono.woff2?v=1.0.0`);
        assert.equal(font.status, 200);
        assert.equal(font.headers.get('access-control-allow-origin'), '*');
        assert.equal(font.headers.get('content-type'), 'font/woff2');
        assert.equal((await fetch(`${base}/api/plugin-assets/styled-code/index.js`)).status, 404, 'only the fonts its stylesheet names');
        assert.equal((await fetch(`${base}/api/plugin-styles/0123456789abcdef.css`)).status, 404);
    } finally {
        server.close();
    }
});

test('one comment can only send so many pieces to render plugins, and the rest stay as written', async () => {
    const db = createTestDb();
    const { domainId } = await seedTestDb(db);
    const host = createPluginHost(db, plugins, { log: { log() {}, warn() {}, error() {} } });
    setPluginHost(host);
    host.install(domainId, 'math-test');
    const site = db.prepare('SELECT * FROM domains WHERE id = ?').get(domainId);
    const { content, renderKey } = await renderForSite(site, Array.from({ length: 80 }, (_, i) => `$x_${i}$`).join(' '));
    assert.equal((content.match(/<math>/g) || []).length, MAX_PIECES.math);
    assert.match(content, /\$x_79\$/);
    assert.doesNotMatch(renderKey, /!$/, 'a capped comment is final, not a failure to retry');

    const long = await renderForSite(site, `$${'a'.repeat(2500)}$`);
    assert.doesNotMatch(long.content, /<math>/);
});

test('a comment full of lone dollar signs parses quickly', () => {
    const start = performance.now();
    const { pieces } = renderWithSlots('$a '.repeat(6600), { math: true, code: false });
    assert.equal(pieces.length, 0);
    assert.ok(performance.now() - start < 250, `took ${performance.now() - start} ms`);
});
