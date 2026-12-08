import { test, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import cookieParser from 'cookie-parser';
import { fileURLToPath } from 'url';
import { createTestDb, seedTestDb } from './helpers/db.js';

process.env.JWT_SECRET = 'test-secret-for-moderation-tests';
process.env.NODE_ENV = 'test';

const { loadPlugins } = await import('../src/lib/plugins/registry.js');
const { createPluginHost, setPluginHost } = await import('../src/lib/plugins/host.js');
const { prepareComment } = await import('../src/lib/comment-pipeline.js');
const { sweepRequestData, REQUEST_DATA_DAYS } = await import('../src/lib/moderation.js');
const { buildCommentsRouter } = await import('../src/routes/api/comments.js');
const { buildAdminRouter } = await import('../src/routes/api/admin.js');
const { generateToken } = await import('../src/middleware/auth.js');
const { _setTransportForTest } = await import('../src/lib/mailer.js');

const sent = [];
_setTransportForTest(() => ({ sendMail: async opts => { sent.push(opts); return { messageId: 'test' }; } }));

const FIXTURES = fileURLToPath(new URL('./fixtures/plugins', import.meta.url));
const plugins = await loadPlugins([{ dir: FIXTURES, official: true }]);
const record = () => globalThis.__verdictTest;
const quiet = { log() {}, warn() {}, error() {} };

beforeEach(() => {
    if (globalThis.__verdictTest) {
        globalThis.__verdictTest.seen.length = 0;
        globalThis.__verdictTest.decisions.length = 0;
    }
});
after(() => setPluginHost(null));

async function setup({ enable = ['verdict-test'], pauseMs, timeoutMs = 10_000 } = {}) {
    const db = createTestDb();
    const { adminId, domainId } = await seedTestDb(db);
    const host = createPluginHost(db, plugins, { log: quiet, pauseMs, timeoutMs });
    setPluginHost(host);
    for (const name of enable) host.configure(domainId, name, { enabled: true });
    const site = () => db.prepare('SELECT * FROM domains WHERE id = ?').get(domainId);
    return { db, adminId, domainId, host, site };
}

const visitor = { name: 'Ann', email: 'ann@example.org', postUrl: '/p', permalink: 'https://example.com/p', parentId: 0 };

function silenced(fn) {
    return async () => {
        const error = console.error;
        console.error = () => {};
        try { await fn(); } finally { console.error = error; }
    };
}

// --- The verdict ---

test('a beforeSave plugin sees the comment, the request, and whether it is an edit', async () => {
    const { site } = await setup();
    const out = await prepareComment({ site: site(), raw: 'Hello **there**', by: 'visitor', comment: visitor, request: { ip: '203.0.113.9' }, isEdit: true });
    assert.equal(out.verdict, 'allow');
    const input = record().seen[0];
    assert.equal(input.comment.content, 'Hello **there**');
    assert.match(input.comment.html, /<strong>there<\/strong>/);
    assert.equal(input.comment.email, 'ann@example.org');
    assert.equal(input.request.ip, '203.0.113.9');
    assert.equal(input.isEdit, true);
});

test('each verdict comes through with its reason, and a reject carries its message', async () => {
    const { site } = await setup();
    const check = raw => prepareComment({ site: site(), raw, by: 'visitor', comment: visitor, request: {} });
    const spam = await check('SPAM');
    assert.equal(spam.verdict, 'spam');
    assert.equal(spam.reason, 'Looks like spam');
    assert.equal((await check('HOLD')).reason, 'Wants a look');
    const rejected = await check('REJECT');
    assert.equal(rejected.verdict, 'reject');
    assert.equal(rejected.message, 'No links to that site, please.');
});

test('the strictest verdict wins over a blocked word', async () => {
    const { db, site, domainId } = await setup();
    db.prepare('UPDATE domains SET blocked_words = ? WHERE id = ?').run(JSON.stringify(['casino']), domainId);
    const out = await prepareComment({ site: site(), raw: 'casino SPAM', by: 'visitor', comment: visitor, request: {} });
    assert.equal(out.verdict, 'spam');
    const held = await prepareComment({ site: site(), raw: 'casino', by: 'visitor', comment: visitor, request: {} });
    assert.equal(held.verdict, 'pending');
    assert.equal(held.reason, 'Contains a blocked word');
});

test('a check that throws or returns something other than a verdict holds the comment instead of publishing it', silenced(async () => {
    const { site } = await setup();
    for (const raw of ['THROW', 'BAD']) {
        const out = await prepareComment({ site: site(), raw, by: 'visitor', comment: visitor, request: {} });
        assert.equal(out.verdict, 'pending', raw);
        assert.equal(out.reason, "verdict-test couldn't check this comment");
    }
}));

test("a site that holds every comment holds a visitor's, but never the site owner's", async () => {
    const { db, site, domainId } = await setup({ enable: [] });
    db.prepare('UPDATE domains SET hold_for_review = 1 WHERE id = ?').run(domainId);
    assert.equal((await prepareComment({ site: site(), raw: 'hi', by: 'visitor' })).verdict, 'pending');
    assert.equal((await prepareComment({ site: site(), raw: 'hi', by: 'admin' })).verdict, 'allow');
});

test('the site owner is never checked by a spam plugin', async () => {
    const { site } = await setup();
    const out = await prepareComment({ site: site(), raw: 'SPAM', by: 'admin', comment: visitor, request: {} });
    assert.equal(out.verdict, 'allow');
    assert.equal(record().seen.length, 0);
});

test('after three failures in a row a plugin is skipped for a while, then tried again', silenced(async () => {
    const { site } = await setup({ pauseMs: 60 });
    const check = raw => prepareComment({ site: site(), raw, by: 'visitor', comment: visitor, request: {} });
    for (let i = 0; i < 3; i++) await check('THROW');
    record().seen.length = 0;
    assert.equal((await check('fine')).verdict, 'pending', 'paused, so held without asking the plugin');
    assert.equal(record().seen.length, 0);
    await new Promise(resolve => setTimeout(resolve, 80));
    assert.equal((await check('fine')).verdict, 'allow');
}));

// --- Routes ---

async function serve(ctx) {
    const app = express();
    app.set('trust proxy', false);
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api/comments', buildCommentsRouter(ctx.db));
    app.use('/api/admin', buildAdminRouter(ctx.db));
    const server = app.listen(0);
    const base = `http://127.0.0.1:${server.address().port}/api`;
    const admin = { 'Content-Type': 'application/json', Cookie: `admin_token=${generateToken(ctx.adminId)}`, 'Sec-Fetch-Site': 'same-origin' };
    const visitorHeaders = { 'Content-Type': 'application/json', Origin: 'https://example.com', 'User-Agent': 'TestBrowser/1.0', Referer: 'https://example.com/p' };
    const post = async (content, extra = {}) => {
        const res = await fetch(`${base}/comments`, { method: 'POST', headers: visitorHeaders, body: JSON.stringify({ name: 'Ann', email: 'ann@example.org', content, post_url: '/p', ...extra }) });
        return { status: res.status, body: await res.json() };
    };
    const adminCall = async (method, path, body) => {
        const res = await fetch(`${base}/admin${path}`, { method, headers: admin, body: body && JSON.stringify(body) });
        return { status: res.status, body: await res.json() };
    };
    return { server, base, post, adminCall, visitorHeaders };
}

const row = (db, id) => db.prepare('SELECT * FROM comments WHERE id = ?').get(id);
const settle = () => new Promise(resolve => setTimeout(resolve, 20));

test('spam is stored out of sight with its reason and request details, and the widget is told it is pending', async () => {
    const ctx = await setup();
    const { server, base, post, visitorHeaders } = await serve(ctx);
    try {
        const { status, body } = await post('Buy SPAM now');
        assert.equal(status, 201);
        assert.equal(body.status, 'pending');
        const stored = row(ctx.db, body.id);
        assert.equal(stored.is_spam, 1);
        assert.equal(stored.is_approved, 0);
        assert.equal(stored.moderation_reason, 'Looks like spam');
        assert.ok(stored.request_ip);
        assert.equal(stored.request_ua, 'TestBrowser/1.0');
        assert.equal(stored.request_referrer, 'https://example.com/p');

        const thread = await (await fetch(`${base}/comments?post_url=/p`, { headers: visitorHeaders })).json();
        assert.equal(thread.length, 0);

        const clean = await post('A real comment');
        assert.equal(clean.body.status, 'published');
    } finally {
        server.close();
    }
});

test('a site without a moderation plugin keeps no request details', async () => {
    const ctx = await setup({ enable: [] });
    const { server, post } = await serve(ctx);
    try {
        const { body } = await post('Hello');
        assert.equal(row(ctx.db, body.id).request_ip, null);
        assert.equal(row(ctx.db, body.id).request_ua, null);
    } finally {
        server.close();
    }
});

test('a rejected comment is refused with the plugin\'s message', async () => {
    const ctx = await setup();
    const { server, post } = await serve(ctx);
    try {
        const { status, body } = await post('REJECT this');
        assert.equal(status, 400);
        assert.equal(body.error, 'No links to that site, please.');
    } finally {
        server.close();
    }
});

test('the dashboard lists spam on its own, and never sends request details', async () => {
    const ctx = await setup();
    const { server, post, adminCall } = await serve(ctx);
    try {
        const spam = (await post('SPAM')).body.id;
        const held = (await post('HOLD')).body.id;
        const ids = list => list.map(c => c.id);

        const spamList = (await adminCall('GET', '/comments?status=spam')).body;
        assert.deepEqual(ids(spamList), [spam]);
        assert.ok(!('request_ip' in spamList[0]));
        assert.deepEqual(ids((await adminCall('GET', '/comments?status=pending')).body), [held]);
        assert.ok(!ids((await adminCall('GET', '/comments')).body).includes(spam));

        const domains = (await adminCall('GET', '/domains')).body;
        assert.equal(domains[0].spam_count, 1);
        assert.equal(domains[0].pending_count, 1);
    } finally {
        server.close();
    }
});

test('approving spam publishes it, tells the plugin it was not spam, and deletes the request details', async () => {
    const ctx = await setup();
    const { server, post, adminCall } = await serve(ctx);
    try {
        const id = (await post('SPAM')).body.id;
        assert.equal((await adminCall('PATCH', `/comments/${id}/approve`, { is_approved: 1 })).status, 200);
        await settle();
        const stored = row(ctx.db, id);
        assert.equal(stored.is_approved, 1);
        assert.equal(stored.is_spam, 0);
        assert.equal(stored.request_ip, null);
        const [decision] = record().decisions;
        assert.equal(decision.action, 'not-spam');
        assert.equal(decision.comment.content, 'SPAM');
        assert.ok(decision.request.ip, 'the plugin gets the request details before they are deleted');
    } finally {
        server.close();
    }
});

test('marking a comment as spam unpublishes it, tells the plugin, and keeps the details in case it is reversed', async () => {
    const ctx = await setup();
    const { server, post, adminCall } = await serve(ctx);
    try {
        const id = (await post('Looks fine')).body.id;
        assert.equal((await adminCall('PATCH', `/comments/${id}/spam`, { is_spam: 1 })).status, 200);
        await settle();
        const stored = row(ctx.db, id);
        assert.equal(stored.is_spam, 1);
        assert.equal(stored.is_approved, 0);
        assert.ok(stored.request_ip);
        assert.deepEqual(record().decisions.map(d => d.action), ['spam']);

        await adminCall('PATCH', `/comments/${id}/spam`, { is_spam: 1 });
        await settle();
        assert.equal(record().decisions.length, 1, 'no second report for the same decision');

        await adminCall('DELETE', `/comments/${id}`);
        assert.equal(row(ctx.db, id).request_ip, null);
    } finally {
        server.close();
    }
});

test('unapproving holds a comment and tells the plugin', async () => {
    const ctx = await setup();
    const { server, post, adminCall } = await serve(ctx);
    try {
        const id = (await post('Fine')).body.id;
        await adminCall('PATCH', `/comments/${id}/approve`, { is_approved: 0 });
        await settle();
        assert.deepEqual(record().decisions.map(d => d.action), ['hold']);
        assert.equal(row(ctx.db, id).is_approved, 0);
    } finally {
        server.close();
    }
});

test('an edit is checked again and can be sent to spam', async () => {
    const ctx = await setup();
    const { server, base, post, visitorHeaders } = await serve(ctx);
    try {
        const { body } = await post('Fine at first');
        const res = await fetch(`${base}/comments/${body.id}`, {
            method: 'PATCH',
            headers: { ...visitorHeaders, 'X-Edit-Token': body.editToken },
            body: JSON.stringify({ content: 'Now SPAM' }),
        });
        assert.equal((await res.json()).status, 'pending');
        assert.equal(record().seen.at(-1).isEdit, true);
        const stored = row(ctx.db, body.id);
        assert.equal(stored.is_spam, 1);
        assert.equal(stored.is_approved, 0);
    } finally {
        server.close();
    }
});

test('the site owner can turn on holding every comment', async () => {
    const ctx = await setup({ enable: [] });
    const { server, post, adminCall } = await serve(ctx);
    try {
        const res = await adminCall('PATCH', `/domains/${ctx.domainId}`, { domain: 'example.com', site_name: 'Test Site', hold_for_review: true });
        assert.equal(res.status, 200);
        assert.equal((await post('hello')).body.status, 'pending');
    } finally {
        server.close();
    }
});

test('a held reply emails the person it answers only once it is approved', async () => {
    const ctx = await setup();
    ctx.db.prepare("UPDATE domains SET smtp_host = 'smtp.test', smtp_user = 'site@example.com' WHERE id = ?").run(ctx.domainId);
    const { server, post, adminCall } = await serve(ctx);
    try {
        const parent = (await post('First')).body.id;
        sent.length = 0;
        const reply = (await post('HOLD this reply', { parent_id: parent, email: 'bob@example.org', name: 'Bob' })).body.id;
        await settle();
        assert.equal(sent.length, 0);
        await adminCall('PATCH', `/comments/${reply}/approve`, { is_approved: 1 });
        await settle();
        assert.equal(sent.length, 1);
        assert.deepEqual(sent[0].to, { address: 'ann@example.org' });
    } finally {
        server.close();
    }
});

// --- Request details ---

test(`request details older than ${REQUEST_DATA_DAYS} days are deleted`, async () => {
    const { db, domainId } = await setup({ enable: [] });
    const now = Date.now();
    const add = db.prepare("INSERT INTO comments (name, email, content, created_at, updated_at, post_url, domain_id, request_ip) VALUES (?, '', ?, ?, ?, ?, ?, ?)");
    const old = add.run('A', 'x', now - (REQUEST_DATA_DAYS + 1) * 86_400_000, now, '/p', domainId, '198.51.100.1').lastInsertRowid;
    const recent = add.run('B', 'y', now - 86_400_000, now, '/p', domainId, '198.51.100.2').lastInsertRowid;
    assert.equal(sweepRequestData(db, now), 1);
    assert.equal(row(db, old).request_ip, null);
    assert.equal(row(db, recent).request_ip, '198.51.100.2');
});
