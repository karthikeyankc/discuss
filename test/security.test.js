import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import express from 'express';
import cookieParser from 'cookie-parser';
import { fileURLToPath } from 'url';
import { createTestDb, seedTestDb } from './helpers/db.js';

process.env.JWT_SECRET = 'test-secret-for-security-tests';
process.env.NODE_ENV = 'test';

const { buildCommentsRouter } = await import('../src/routes/api/comments.js');
const { buildAdminRouter } = await import('../src/routes/api/admin.js');
const { generateToken } = await import('../src/middleware/auth.js');
const { _setTransportForTest, _resetMailLimitsForTest } = await import('../src/lib/mailer.js');
const { threadLink, normaliseThreadKey } = await import('../src/lib/thread-link.js');
const { isSingleEmail } = await import('../src/lib/email-address.js');
const { sweepRequestData } = await import('../src/lib/moderation.js');
const { loadPlugins } = await import('../src/lib/plugins/registry.js');
const { createPluginHost, setPluginHost } = await import('../src/lib/plugins/host.js');

const sent = [];
_setTransportForTest(() => ({ sendMail: async opts => { sent.push(opts); return { messageId: 'x' }; } }));
after(() => setPluginHost(null));

async function serve({ limits } = {}) {
    const db = createTestDb();
    const { adminId, domainId } = await seedTestDb(db);
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api/comments', buildCommentsRouter(db, { limits }));
    app.use('/api/admin', buildAdminRouter(db));
    const server = await new Promise(resolve => { const s = app.listen(0, () => resolve(s)); });
    const base = `http://127.0.0.1:${server.address().port}/api`;
    const cookie = `admin_token=${generateToken(adminId)}`;
    const json = { 'Content-Type': 'application/json' };
    const visitor = { ...json, Origin: 'https://example.com' };
    const admin = { ...json, Cookie: cookie, 'Sec-Fetch-Site': 'same-origin' };
    const call = async (method, path, body, headers = visitor) => {
        const res = await fetch(base + path, { method, headers, body: body && JSON.stringify(body) });
        return { status: res.status, body: await res.json().catch(() => null), headers: res.headers };
    };
    return { db, adminId, domainId, server, call, admin, visitor, cookie };
}

const post = (extra = {}) => ({ name: 'Ann', content: 'Hello', post_url: '/p', ...extra });

// --- Input ---

test('the email field takes one plain address, and anything shaped like a list is refused', async () => {
    for (const ok of ['', 'ann@example.org', 'a.b+c@sub.example.co']) assert.ok(isSingleEmail(ok), ok);
    for (const bad of ['a@x.test, b@x.test', 'a@x.test;b@x.test', 'Name <a@x.test>', 'G: a@x.test;', 'a b@x.test', 'nope', '@x.test', 'a@', `${'a'.repeat(250)}@x.test`]) {
        assert.ok(!isSingleEmail(bad), bad);
    }
    const s = await serve({ limits: false });
    try {
        const res = await s.call('POST', '/comments', post({ email: 'a@x.test, b@x.test' }));
        assert.equal(res.status, 400);
        assert.match(res.body.error, /one email address/);
    } finally { s.server.close(); }
});

test('names, thread keys, and parent ids are bounded', async () => {
    const s = await serve({ limits: false });
    try {
        assert.equal((await s.call('POST', '/comments', post({ name: 'x'.repeat(101) }))).status, 400);
        assert.equal((await s.call('POST', '/comments', post({ post_url: '/' + 'x'.repeat(600) }))).status, 400);
        assert.equal((await s.call('POST', '/comments', post({ post_url: '/a\u0000b' }))).status, 400);
        assert.equal((await s.call('POST', '/comments', post({ post_url: { $gt: '' } }))).status, 400);
        assert.equal((await s.call('POST', '/comments', post({ parent_id: '1 OR 1' }))).status, 400);
        assert.equal((await s.call('POST', '/comments', post({ name: 42 }))).status, 400);
    } finally { s.server.close(); }
});

test('a short comment that renders to a huge page is refused', async () => {
    const s = await serve({ limits: false });
    try {
        const res = await s.call('POST', '/comments', post({ content: 'https://a.co '.repeat(1500) }));
        assert.equal(res.status, 400);
        assert.match(res.body.error, /too long once formatted/);
    } finally { s.server.close(); }
});

test('comments on the home page can be posted and read back', async () => {
    assert.equal(normaliseThreadKey('/'), '/');
    assert.equal(normaliseThreadKey('///'), '/');
    assert.equal(normaliseThreadKey('/post/'), '/post');
    const s = await serve({ limits: false });
    try {
        const created = await s.call('POST', '/comments', post({ post_url: '/' }));
        assert.equal(created.status, 201);
        const thread = await fetch(`http://127.0.0.1:${s.server.address().port}/api/comments?post_url=/`, { headers: s.visitor });
        assert.equal(thread.status, 200);
        assert.deepEqual((await thread.json()).map(c => c.id), [created.body.id]);
    } finally { s.server.close(); }
});

test('a thread key that points at another host links to the site instead', () => {
    const site = { domain: 'example.com' };
    assert.equal(threadLink(site, '/posts/a?x=1#c'), 'https://example.com/posts/a?x=1#c');
    for (const key of ['@evil.example/login', '.evil.example/x', '//evil.example/x', 'https://evil.example/', '/\\evil.example', 42, null]) {
        assert.equal(threadLink(site, key), 'https://example.com/', String(key));
    }
});

// --- Rate limits ---

test('a visitor is limited to five posts a minute, edits have their own allowance, and the owner is not limited', async () => {
    const s = await serve();
    try {
        const first = await s.call('POST', '/comments', post());
        for (let i = 0; i < 4; i++) assert.equal((await s.call('POST', '/comments', post())).status, 201);
        const sixth = await s.call('POST', '/comments', post());
        assert.equal(sixth.status, 429);
        assert.match(sixth.body.error, /too quickly/);

        const edit = await s.call('PATCH', `/comments/${first.body.id}`, { content: 'Fixed a typo' }, { ...s.visitor, 'X-Edit-Token': first.body.editToken });
        assert.equal(edit.status, 200);

        const owner = await s.call('POST', '/comments', post(), { ...s.visitor, Cookie: s.cookie });
        assert.equal(owner.status, 201);
    } finally { s.server.close(); }
});

// --- Moderation gates mail ---

test('a visitor cannot reply to a held or spam comment, and approving a reply mails nobody about an unpublished parent', async () => {
    const s = await serve({ limits: false });
    s.db.prepare("UPDATE domains SET smtp_host = 'smtp.test', smtp_user = 'site@example.com' WHERE id = ?").run(s.domainId);
    try {
        const parent = await s.call('POST', '/comments', post({ email: 'victim@example.org' }));
        s.db.prepare('UPDATE comments SET is_approved = 0 WHERE id = ?').run(parent.body.id);
        const reply = await s.call('POST', '/comments', post({ parent_id: parent.body.id }));
        assert.equal(reply.status, 400, 'the same answer as a missing parent');
        s.db.prepare('UPDATE comments SET is_approved = 1, is_spam = 1 WHERE id = ?').run(parent.body.id);
        assert.equal((await s.call('POST', '/comments', post({ parent_id: parent.body.id }))).status, 400);

        // A reply posted while the parent was published, approved after the parent was held.
        s.db.prepare('UPDATE comments SET is_spam = 0 WHERE id = ?').run(parent.body.id);
        s.db.prepare('UPDATE domains SET hold_for_review = 1 WHERE id = ?').run(s.domainId);
        const held = await s.call('POST', '/comments', post({ parent_id: parent.body.id }));
        assert.equal(held.status, 201);
        s.db.prepare('UPDATE comments SET is_approved = 0 WHERE id = ?').run(parent.body.id);
        _resetMailLimitsForTest();
        sent.length = 0;
        await s.call('PATCH', `/admin/comments/${held.body.id}/approve`, { is_approved: 1 }, s.admin);
        await new Promise(resolve => setTimeout(resolve, 20));
        assert.equal(sent.length, 0);
    } finally { s.server.close(); }
});

// --- Dashboard API ---

test('the site list never carries SMTP credentials', async () => {
    const s = await serve({ limits: false });
    s.db.prepare("UPDATE domains SET smtp_host = 'h', smtp_user = 'u', smtp_pass = 'plain-password', smtp_from = 'f', notify_email = 'n@x.test' WHERE id = ?").run(s.domainId);
    try {
        const { status, body } = await s.call('GET', '/admin/domains', null, s.admin);
        assert.equal(status, 200);
        assert.equal(body.length, 1);
        for (const key of ['smtp_pass', 'smtp_user', 'smtp_host', 'notify_email']) assert.ok(!(key in body[0]), key);
        assert.ok(!JSON.stringify(body).includes('plain-password'));
    } finally { s.server.close(); }
});

test('a new SMTP password needs ENCRYPTION_KEY, and the brand colour must be a hex colour', async () => {
    const saved = process.env.ENCRYPTION_KEY;
    delete process.env.ENCRYPTION_KEY;
    const s = await serve({ limits: false });
    const base = { domain: 'example.com', site_name: 'Test Site' };
    try {
        let res = await s.call('PATCH', `/admin/domains/${s.domainId}`, { ...base, smtp_host: 'smtp.test', smtp_pass: 'secret' }, s.admin);
        assert.equal(res.status, 400);
        assert.match(res.body.error, /ENCRYPTION_KEY/);
        res = await s.call('PATCH', `/admin/domains/${s.domainId}`, { ...base, primary_color: 'red;}body{display:none' }, s.admin);
        assert.equal(res.status, 400);
        res = await s.call('PATCH', `/admin/domains/${s.domainId}`, { ...base, primary_color: '#d5848e' }, s.admin);
        assert.equal(res.status, 200, 'other saves work without a key');
        process.env.ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
        res = await s.call('PATCH', `/admin/domains/${s.domainId}`, { ...base, smtp_host: 'smtp.test', smtp_pass: 'secret' }, s.admin);
        assert.equal(res.status, 200);
    } finally {
        if (saved) process.env.ENCRYPTION_KEY = saved; else delete process.env.ENCRYPTION_KEY;
        s.server.close();
    }
});

test('signing out ends the session, so the same token is refused afterwards', async () => {
    const s = await serve({ limits: false });
    try {
        assert.equal((await s.call('GET', '/admin/domains', null, s.admin)).status, 200);
        assert.equal((await s.call('POST', '/admin/logout', {}, s.admin)).status, 200);
        assert.equal((await s.call('GET', '/admin/domains', null, s.admin)).status, 401);
    } finally { s.server.close(); }
});

// --- Clean-up ---

test('spam older than 30 days is wiped by the daily sweep', async () => {
    const db = createTestDb();
    const { domainId } = await seedTestDb(db);
    const now = Date.now();
    const add = db.prepare("INSERT INTO comments (name, email, content, content_raw, created_at, updated_at, post_url, domain_id, is_spam) VALUES ('S', 's@x.test', 'spam', 'spam', ?, ?, '/p', ?, ?)");
    const old = add.run(now - 31 * 86_400_000, now, domainId, 1).lastInsertRowid;
    const recent = add.run(now - 86_400_000, now, domainId, 1).lastInsertRowid;
    sweepRequestData(db, now);
    const row = db.prepare('SELECT * FROM comments WHERE id = ?').get(old);
    assert.equal(row.is_deleted, 1);
    assert.equal(row.content, '');
    assert.equal(row.email, '');
    assert.equal(db.prepare('SELECT content FROM comments WHERE id = ?').get(recent).content, 'spam');
});

// --- Plugin runner ---

const FIXTURES = fileURLToPath(new URL('./fixtures/plugins', import.meta.url));
const plugins = await loadPlugins([{ dir: FIXTURES, official: true }]);

async function runner(options = {}) {
    const db = createTestDb();
    const { domainId } = await seedTestDb(db);
    const other = db.prepare("INSERT INTO domains (domain, site_name, admin_id, created_at, updated_at) VALUES ('other.example', 'Other', 1, 0, 0)").run().lastInsertRowid;
    const host = createPluginHost(db, plugins, { log: { log() {}, warn() {}, error() {} }, ...options });
    setPluginHost(host);
    const sites = [domainId, other].map(id => db.prepare('SELECT * FROM domains WHERE id = ?').get(id));
    for (const site of sites) host.configure(site.id, 'verdict-test', { enabled: true });
    const entry = host.forSite(sites[0]).beforeSave[0];
    const input = text => ({ comment: { content: text, html: '' }, request: {}, isEdit: false });
    return { host, sites, entry, input };
}

test('twenty overlapping failures open the breaker, and only for that site', async () => {
    const { host, sites, entry, input } = await runner({ pauseMs: 60_000 });
    const results = await Promise.allSettled(Array.from({ length: 20 }, () => host.guardedCall(entry, 'beforeSave', input('THROW'), sites[0])));
    assert.ok(results.every(r => r.status === 'rejected'));
    await assert.rejects(host.guardedCall(entry, 'beforeSave', input('fine'), sites[0]), /paused/);
    const otherEntry = host.forSite(sites[1]).beforeSave[0];
    assert.deepEqual(await host.guardedCall(otherEntry, 'beforeSave', input('fine'), sites[1]), { verdict: 'allow' });
});

test('calls waiting for a plugin are capped, and the rest fail at once', async () => {
    const { host, sites, entry } = await runner({ timeoutMs: 200 });
    const slow = { ...entry, plugin: { ...entry.plugin, module: { beforeSave: () => new Promise(resolve => setTimeout(() => resolve({ verdict: 'allow' }), 50)) } } };
    const results = await Promise.allSettled(Array.from({ length: 30 }, () => host.guardedCall(slow, 'beforeSave', {}, sites[0])));
    const refused = results.filter(r => r.status === 'rejected' && /too many checks waiting/.test(r.reason.message));
    assert.equal(refused.length, 8, '2 running and 20 waiting are let through');
});

test("a plugin's setup that never finishes is stopped by the time limit, and a failed one is tried again", async () => {
    const { host, sites, entry } = await runner({ timeoutMs: 50 });
    let tries = 0;
    const hung = { ...entry, plugin: { ...entry.plugin, name: 'hung', module: { setup: () => new Promise(() => {}), beforeSave: () => ({ verdict: 'allow' }) } } };
    await assert.rejects(host.call(hung, 'beforeSave', {}, sites[0]), /took longer than 50 ms/);
    const flaky = { ...entry, plugin: { ...entry.plugin, name: 'flaky', module: { setup: () => { if (++tries === 1) throw new Error('first try fails'); }, beforeSave: () => ({ verdict: 'allow' }) } } };
    await assert.rejects(host.call(flaky, 'beforeSave', {}, sites[0]), /first try fails/);
    assert.deepEqual(await host.call(flaky, 'beforeSave', {}, sites[0]), { verdict: 'allow' });
});
