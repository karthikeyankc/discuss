import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import express from 'express';
import cookieParser from 'cookie-parser';
import { fileURLToPath } from 'url';
import { createTestDb, seedTestDb } from './helpers/db.js';

process.env.JWT_SECRET = 'test-secret-for-plugin-tests';
process.env.NODE_ENV = 'test';

const { loadPlugins, checkManifest, pluginDirs, OFFICIAL_DIR } = await import('../src/lib/plugins/registry.js');
const { createPluginHost, setPluginHost, PluginError } = await import('../src/lib/plugins/host.js');
const { prepareComment, renderForSite, MAX_COMMENT_LENGTH } = await import('../src/lib/comment-pipeline.js');
const { rerenderOnce } = await import('../src/lib/plugins/rerender.js');
const { buildAdminRouter } = await import('../src/routes/api/admin.js');
const { generateToken } = await import('../src/middleware/auth.js');

const FIXTURES = fileURLToPath(new URL('./fixtures/plugins', import.meta.url));
const plugins = await loadPlugins([{ dir: FIXTURES, official: true }]);

async function setup({ timeoutMs = 2000 } = {}) {
    const db = createTestDb();
    const { adminId, domainId } = await seedTestDb(db);
    const site = db.prepare('SELECT * FROM domains WHERE id = ?').get(domainId);
    const quiet = { log() {}, warn() {}, error() {} };
    const host = createPluginHost(db, plugins, { timeoutMs, log: quiet });
    setPluginHost(host);
    return { db, site, host, adminId };
}
after(() => setPluginHost(null));

// --- Loading ---

test('valid plugins load, and a plugin whose code and manifest disagree is kept with its error', () => {
    assert.ok(plugins.get('math-test').module);
    assert.equal(plugins.get('math-test').error, null);
    const broken = plugins.get('broken');
    assert.equal(broken.module, null);
    assert.match(broken.error, /exports "renderCode" without declaring it/);
    assert.match(broken.error, /declares "renderMath" but doesn't export it/);
});

test('checkManifest catches a bad name, the wrong API version, and unknown hooks', () => {
    const problems = checkManifest({ name: 'Bad Name', version: '1', api: 3, description: 'x', declares: { hooks: ['renderEverything'] } }, 'bad');
    assert.ok(problems.some(p => p.includes('lowercase')));
    assert.ok(problems.some(p => p.includes('api must be 0')));
    assert.ok(problems.some(p => p.includes('unknown hook "renderEverything"')));
});

test('DISCUSS_PLUGIN_DEV is used in development and ignored in production', () => {
    const warn = console.warn;
    console.warn = () => {};
    try {
        assert.equal(pluginDirs({ DISCUSS_PLUGIN_DEV: '/tmp/mine', NODE_ENV: 'development' }).length, 2);
        assert.deepEqual(pluginDirs({ DISCUSS_PLUGIN_DEV: '/tmp/mine', NODE_ENV: 'production' }), [{ dir: OFFICIAL_DIR, official: true }]);
    } finally {
        console.warn = warn;
    }
});

// --- Turning plugins on ---

test('a site uses a render plugin only after turning it on, and its key records it', async () => {
    const { site, host } = await setup();
    assert.equal(host.forSite(site).renderMath, null);
    host.configure(site.id, 'math-test', { enabled: true });
    const active = host.forSite(site);
    assert.equal(active.renderMath.plugin.name, 'math-test');
    assert.match(active.renderKey, /^c2\|math-test@1\.0\.0:[0-9a-f]{8}$/);
});

test('only one plugin per site can render math', async () => {
    const { site, host } = await setup();
    host.configure(site.id, 'math-test', { enabled: true });
    assert.throws(() => host.configure(site.id, 'thrower', { enabled: true }), err => err instanceof PluginError && /Turn off math-test first/.test(err.message));
});

test('a plugin that failed to load cannot be turned on', async () => {
    const { site, host } = await setup();
    assert.throws(() => host.configure(site.id, 'broken', { enabled: true }), /can't be turned on/);
});

test('changing a render setting changes the render key', async () => {
    const { site, host } = await setup();
    host.configure(site.id, 'math-test', { enabled: true });
    const before = host.forSite(site).renderKey;
    host.configure(site.id, 'math-test', { enabled: true, settings: { variant: 'bold' } });
    assert.notEqual(host.forSite(site).renderKey, before);
    assert.throws(() => host.configure(site.id, 'math-test', { enabled: true, settings: { variant: 'purple' } }), /must be one of/);
});

// --- Rendering ---

test('math goes to the plugin and comes back as sanitised MathML', async () => {
    const { site, host } = await setup();
    host.configure(site.id, 'math-test', { enabled: true });
    const { content } = await renderForSite(site, 'Inline $a_1 * b_2$ and display:\n\n$$\n\\frac{1}{2}\n$$');
    assert.match(content, /<math><mi>a_1 \* b_2<\/mi><\/math>/);
    assert.match(content, /<math display="block"><mi>\\frac\{1\}\{2\}<\/mi><\/math>/);
});

test('display math right after a line of text, or with spaces inside, still renders', async () => {
    const { site, host } = await setup();
    host.configure(site.id, 'math-test', { enabled: true });
    const { content } = await renderForSite(site, 'The quadratic formula:\n$$\nx = \\frac{-b}{2a}\n$$\nAnd inline $$ y $$ too.');
    assert.match(content, /<p>The quadratic formula:<\/p>\n<p><math display="block"><mi>x = \\frac\{-b\}\{2a\}<\/mi><\/math><\/p>/);
    assert.match(content, /And inline <math display="block"><mi>y<\/mi><\/math> too\./);
});

test('comments saved before display math could follow a line of text render again after an upgrade', async () => {
    const { db, site, host } = await setup();
    host.configure(site.id, 'math-test', { enabled: true });
    const raw = 'The quadratic formula:\n$$\nx = 1\n$$';
    const oldKey = host.forSite(site).renderKey.replace(/^c\d+/, 'c1');
    const now = Date.now();
    const id = db.prepare('INSERT INTO comments (name, email, content, content_raw, render_key, created_at, updated_at, post_url, domain_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run('A', '', '<p>The quadratic formula:\n$$\nx = 1\n$$</p>\n', raw, oldKey, now, now, '/p', site.id).lastInsertRowid;

    assert.equal(await rerenderOnce(db, site, { pauseMs: 0 }), 1);
    assert.match(db.prepare('SELECT content FROM comments WHERE id = ?').get(id).content, /<math display="block">/);
});

test('dollar signs that are prices stay text', async () => {
    const { site, host } = await setup();
    host.configure(site.id, 'math-test', { enabled: true });
    const { content } = await renderForSite(site, 'It costs $5 and $10, or \\$20.');
    assert.equal(content, '<p>It costs $5 and $10, or $20.</p>\n');
});

test("a code plugin's output keeps only what core ever allows, with its own class prefix", async () => {
    const { site, host } = await setup();
    host.configure(site.id, 'code-test', { enabled: true });
    const { content } = await renderForSite(site, '```js\nlet x = 1\n```');
    assert.match(content, /<pre><code class="language-js"><span class="discuss-code-test-kw">js:LET X = 1\n<\/span><\/code><\/pre>/);
    for (const bad of ['<script', 'alert', '<iframe', '<img', 'style=', 'onclick', 'data-x', 'discuss-other-kw', 'discuss-btn']) {
        assert.ok(!content.includes(bad), `${bad} should be stripped`);
    }
});

test("a commenter can't type a placeholder or reach the plugin with raw HTML", async () => {
    const { site, host } = await setup();
    host.configure(site.id, 'code-test', { enabled: true });
    const { content } = await renderForSite(site, 'dslot000000000000000000000000n0x <script>alert(1)</script>');
    assert.match(content, /dslot000000000000000000000000n0x/);
    assert.doesNotMatch(content, /<script/);
});

test('a plugin that times out leaves the code as plain text, and the key asks for another try', async () => {
    const { site, host } = await setup({ timeoutMs: 50 });
    host.configure(site.id, 'slow-code', { enabled: true });
    const error = console.error;
    console.error = () => {};
    try {
        const { content, renderKey } = await renderForSite(site, '```\n<b>x</b>\n```');
        assert.equal(content, '<pre><code>&lt;b&gt;x&lt;/b&gt;\n</code></pre>\n');
        assert.match(renderKey, /!$/);
    } finally {
        console.error = error;
    }
});

test('a plugin that throws leaves the math as the commenter wrote it', async () => {
    const { site, host } = await setup();
    host.configure(site.id, 'thrower', { enabled: true });
    const error = console.error;
    console.error = () => {};
    try {
        const { content } = await renderForSite(site, 'Here $x<y$ there');
        assert.equal(content, '<p>Here $x&lt;y$ there</p>\n');
    } finally {
        console.error = error;
    }
});

test('a visitor comment over the length limit is refused', async () => {
    const { site } = await setup();
    const out = await prepareComment({ site, raw: 'a'.repeat(MAX_COMMENT_LENGTH + 1), by: 'visitor' });
    assert.equal(out.verdict, 'reject');
    assert.match(out.message, /20,000 characters/);
});

// --- Secret settings ---

test('a secret setting needs ENCRYPTION_KEY, is stored encrypted, and is never sent back', async () => {
    const { db, site, host } = await setup();
    const saved = process.env.ENCRYPTION_KEY;
    delete process.env.ENCRYPTION_KEY;
    try {
        assert.throws(() => host.configure(site.id, 'secretive', { enabled: true, settings: { apiKey: 'sk-1' } }), /ENCRYPTION_KEY/);
        process.env.ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
        host.configure(site.id, 'secretive', { enabled: true, settings: { apiKey: 'sk-1', strict: true } });
        const stored = db.prepare("SELECT settings FROM site_plugins WHERE name = 'secretive'").get().settings;
        assert.ok(!stored.includes('sk-1'), 'stored encrypted');

        host.configure(site.id, 'secretive', { enabled: true, settings: { apiKey: '' } });
        assert.equal(host.forSite(site).afterModerate[0].settings.apiKey, 'sk-1', 'a blank secret keeps the stored one');

        const listed = host.listForSite(site.id).find(p => p.name === 'secretive');
        const apiKey = listed.settings.find(s => s.key === 'apiKey');
        assert.equal(apiKey.value, undefined);
        assert.equal(apiKey.isSet, true);
        assert.ok(!JSON.stringify(listed).includes('sk-1'));
    } finally {
        if (saved) process.env.ENCRYPTION_KEY = saved; else delete process.env.ENCRYPTION_KEY;
    }
});

// --- Re-rendering ---

test('turning on a render plugin re-renders the comments that need it, and leaves old HTML-only comments alone', async () => {
    const { db, site, host } = await setup();
    const now = Date.now();
    const add = db.prepare('INSERT INTO comments (name, email, content, content_raw, render_key, created_at, updated_at, post_url, domain_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    const plain = await renderForSite(site, '```\nx\n```');
    const fresh = add.run('A', '', plain.content, '```\nx\n```', plain.renderKey, now, now, '/p', site.id).lastInsertRowid;
    const legacy = add.run('B', '', '<p>old</p>', '<p>old</p>', null, now, now, '/p', site.id).lastInsertRowid;

    host.configure(site.id, 'code-test', { enabled: true });
    const count = await rerenderOnce(db, site, { pauseMs: 0 });
    assert.equal(count, 1);
    const row = db.prepare('SELECT content, render_key FROM comments WHERE id = ?').get(fresh);
    assert.match(row.content, /discuss-code-test-kw/);
    assert.equal(row.render_key, host.forSite(site).renderKey);
    assert.equal(db.prepare('SELECT content FROM comments WHERE id = ?').get(legacy).content, '<p>old</p>');
    assert.equal(await rerenderOnce(db, site, { pauseMs: 0 }), 0, 'a second pass finds nothing to do');
});

// --- Dashboard API ---

test('the dashboard lists a site\'s plugins and turns them on', async () => {
    const { db, site, adminId } = await setup();
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api/admin', buildAdminRouter(db));
    const server = app.listen(0);
    const base = `http://127.0.0.1:${server.address().port}/api/admin`;
    const headers = { 'Content-Type': 'application/json', Cookie: `admin_token=${generateToken(adminId)}`, 'Sec-Fetch-Site': 'same-origin' };
    try {
        const list = await (await fetch(`${base}/domains/${site.id}/plugins`, { headers })).json();
        assert.ok(list.plugins.some(p => p.name === 'math-test' && !p.enabled));
        assert.ok(list.plugins.some(p => p.name === 'broken' && p.error));

        const res = await fetch(`${base}/domains/${site.id}/plugins/math-test`, { method: 'PUT', headers, body: JSON.stringify({ enabled: true }) });
        const body = await res.json();
        assert.equal(res.status, 200);
        assert.equal(body.rerendering, true);
        assert.ok(body.plugins.find(p => p.name === 'math-test').enabled);

        const refused = await fetch(`${base}/domains/${site.id}/plugins/broken`, { method: 'PUT', headers, body: JSON.stringify({ enabled: true }) });
        assert.equal(refused.status, 400);
    } finally {
        server.close();
    }
});

// --- Installing ---

test('installing a plugin that needs nothing turns it on, and uninstalling removes it with its settings', async () => {
    const { db, site, host } = await setup();
    host.install(site.id, 'math-test');
    let listed = host.listForSite(site.id).find(p => p.name === 'math-test');
    assert.equal(listed.installed, true);
    assert.equal(listed.enabled, true);
    host.install(site.id, 'math-test');
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM site_plugins WHERE name = 'math-test'").get().n, 1, 'installing twice is harmless');

    assert.equal(host.uninstall(site.id, 'math-test'), true);
    listed = host.listForSite(site.id).find(p => p.name === 'math-test');
    assert.equal(listed.installed, false);
    assert.equal(host.forSite(site).renderMath, null);
    assert.equal(host.uninstall(site.id, 'math-test'), false);
});

test('a plugin with a required setting installs off and says it needs setup', async () => {
    const official = await loadPlugins([{ dir: OFFICIAL_DIR, official: true }]);
    const db = createTestDb();
    const { domainId } = await seedTestDb(db);
    const host = createPluginHost(db, official, { log: { log() {}, warn() {}, error() {} } });
    host.install(domainId, 'akismet');
    const listed = host.listForSite(domainId).find(p => p.name === 'akismet');
    assert.equal(listed.installed, true);
    assert.equal(listed.enabled, false);
    assert.equal(listed.needsSetup, true);
    assert.equal(listed.title, 'Akismet');
    assert.equal(listed.icon, '/api/admin/plugins/akismet/icon?v=1.0.0');
    assert.match(listed.homepage, /^https:\/\/github\.com\/.+\/plugins\/akismet$/);
    assert.equal(listed.author.name, 'Karthikeyan KC');
    assert.equal(listed.settings.find(s => s.key === 'apiKey').section, 'Connection');
    assert.throws(() => host.configure(domainId, 'akismet', { enabled: true }), /Fill in Akismet API key before turning Akismet on/);
});

test('a broken plugin cannot be installed', async () => {
    const { site, host } = await setup();
    assert.throws(() => host.install(site.id, 'broken'), /can't be installed/);
});

test('checkManifest checks the directory fields', () => {
    const base = { name: 'x', version: '1', api: 0, license: 'MIT', description: 'd', declares: { hooks: ['renderMath'] } };
    assert.deepEqual(checkManifest({ ...base, title: 'X', author: { name: 'A', url: 'https://a.example' }, homepage: 'https://x.example', icon: 'icon.svg', banner: 'banner.webp', stage: 'beta' }, 'x'), []);
    const problems = checkManifest({ ...base, title: '', author: { url: 'https://a.example' }, homepage: 'javascript:alert(1)', icon: 'shield-check', banner: '../../secret.png', stage: 'gold', settings: [{ key: 'k', type: 'text', section: '' }] }, 'x');
    for (const bit of ['title must', 'author must', 'homepage must be an https', 'icon must', 'banner must', 'stage must', 'section']) {
        assert.ok(problems.some(p => p.includes(bit)), bit);
    }
});

test('the dashboard installs and uninstalls a plugin, and uninstalling the last moderation plugin deletes request details', async () => {
    const { db, site, adminId } = await setup();
    const now = Date.now();
    const id = db.prepare("INSERT INTO comments (name, email, content, created_at, updated_at, post_url, domain_id, request_ip, request_ua) VALUES ('A', '', 'x', ?, ?, '/p', ?, '198.51.100.1', 'B/1')").run(now, now, site.id).lastInsertRowid;
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api/admin', buildAdminRouter(db));
    const server = app.listen(0);
    const base = `http://127.0.0.1:${server.address().port}/api/admin/domains/${site.id}/plugins`;
    const headers = { 'Content-Type': 'application/json', Cookie: `admin_token=${generateToken(adminId)}`, 'Sec-Fetch-Site': 'same-origin' };
    try {
        let res = await fetch(`${base}/secretive`, { method: 'POST', headers });
        assert.equal(res.status, 200);
        assert.ok((await res.json()).plugins.find(p => p.name === 'secretive').installed);
        assert.ok(db.prepare('SELECT request_ip FROM comments WHERE id = ?').get(id).request_ip, 'kept while the plugin is installed');

        res = await fetch(`${base}/secretive`, { method: 'DELETE', headers });
        assert.equal(res.status, 200);
        assert.ok(!(await res.json()).plugins.find(p => p.name === 'secretive').installed);
        const row = db.prepare('SELECT request_ip, request_ua FROM comments WHERE id = ?').get(id);
        assert.equal(row.request_ip, null);
        assert.equal(row.request_ua, null);

        res = await fetch(`${base}/secretive`, { method: 'DELETE', headers });
        assert.equal(res.status, 400, 'uninstalling twice says it is not installed');
        res = await fetch(`${base}/broken`, { method: 'POST', headers });
        assert.equal(res.status, 400);
    } finally {
        server.close();
    }
});

test("a plugin's icon is served as an image, with a policy that keeps an SVG from running script", async () => {
    const official = await loadPlugins([{ dir: OFFICIAL_DIR, official: true }]);
    const db = createTestDb();
    const { adminId } = await seedTestDb(db);
    setPluginHost(createPluginHost(db, official, { log: { log() {}, warn() {}, error() {} } }));
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api/admin', buildAdminRouter(db));
    const server = app.listen(0);
    const base = `http://127.0.0.1:${server.address().port}/api/admin/plugins`;
    const headers = { Cookie: `admin_token=${generateToken(adminId)}` };
    try {
        const res = await fetch(`${base}/akismet/icon`, { headers });
        assert.equal(res.status, 200);
        assert.equal(res.headers.get('content-type'), 'image/svg+xml');
        assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
        assert.match(res.headers.get('content-security-policy'), /sandbox/);
        assert.match(await res.text(), /^<svg/);
        assert.equal((await fetch(`${base}/akismet/banner`, { headers })).status, 404);
        assert.equal((await fetch(`${base}/akismet/index.js`, { headers })).status, 404, 'only the icon and banner are served');
        assert.equal((await fetch(`${base}/akismet/icon`)).status, 401, 'signed-in admins only');
    } finally {
        server.close();
    }
});

test('a plugin names its licence, AGPL or MIT, and an official MIT plugin carries a LICENSE file', async () => {
    const base = { name: 'x', version: '1', api: 0, description: 'd', declares: { hooks: ['renderMath'] } };
    assert.ok(checkManifest(base, 'x').some(p => p.includes('license must be AGPL-3.0-only or MIT')));
    assert.ok(checkManifest({ ...base, license: 'GPL-2.0-only' }, 'x').some(p => p.includes('license must')));
    assert.deepEqual(checkManifest({ ...base, license: 'AGPL-3.0-only' }, 'x'), []);

    const fs = await import('fs');
    const os = await import('os');
    const path = await import('path');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'discuss-licence-'));
    const folder = path.join(dir, 'mit-plugin');
    fs.mkdirSync(folder);
    fs.writeFileSync(path.join(folder, 'discuss-plugin.json'), JSON.stringify({ ...base, name: 'mit-plugin', license: 'MIT' }));
    fs.writeFileSync(path.join(folder, 'index.js'), 'export function renderMath() { return ""; }');
    try {
        let loaded = (await loadPlugins([{ dir, official: true }])).get('mit-plugin');
        assert.match(loaded.error, /needs a LICENSE file/);
        loaded = (await loadPlugins([{ dir, official: false }])).get('mit-plugin');
        assert.equal(loaded.error, null, 'a plugin in development needs no LICENSE file yet');
        fs.writeFileSync(path.join(folder, 'LICENSE'), 'MIT License\n\nCopyright (c) 2026 Someone');
        loaded = (await loadPlugins([{ dir, official: true }])).get('mit-plugin');
        assert.equal(loaded.error, null);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});
