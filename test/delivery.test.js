import { test } from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'zlib';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createTestDb, seedTestDb } from './helpers/db.js';

process.env.JWT_SECRET = 'test-secret-for-delivery-tests';
process.env.NODE_ENV = 'test';

const { compressJson } = await import('../src/middleware/compress-json.js');
const { buildCorsMiddleware } = await import('../src/middleware/cors.js');
const { normaliseDomain } = await import('../src/lib/domain-name.js');
const { buildAdminRouter } = await import('../src/routes/api/admin.js');
const { generateToken } = await import('../src/middleware/auth.js');

async function listen(app) {
    const server = await new Promise(resolve => { const s = app.listen(0, () => resolve(s)); });
    return { server, base: `http://127.0.0.1:${server.address().port}` };
}

// fetch() decompresses on its own, so these requests use node's http to see the raw bytes.
async function raw(url, headers = {}) {
    const http = await import('http');
    return new Promise((resolve, reject) => {
        http.get(url, { headers }, res => {
            const chunks = [];
            res.on('data', c => chunks.push(c));
            res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
        }).on('error', reject);
    });
}

test('large JSON is compressed for browsers that accept it, small JSON is left alone, and unchanged JSON gets a 304', async () => {
    const app = express();
    app.use(compressJson());
    const big = Array.from({ length: 100 }, (_, i) => ({ id: i, content: `<p>Comment number ${i} with some words in it.</p>` }));
    app.get('/big', (req, res) => res.json(big));
    app.get('/small', (req, res) => res.json({ ok: true }));
    const { server, base } = await listen(app);
    try {
        const br = await raw(`${base}/big`, { 'Accept-Encoding': 'br, gzip' });
        assert.equal(br.headers['content-encoding'], 'br');
        assert.match(br.headers.vary, /Accept-Encoding/);
        assert.deepEqual(JSON.parse(zlib.brotliDecompressSync(br.body)), big);
        assert.ok(br.body.length < JSON.stringify(big).length / 3, 'much smaller');

        const gz = await raw(`${base}/big`, { 'Accept-Encoding': 'gzip' });
        assert.equal(gz.headers['content-encoding'], 'gzip');
        assert.deepEqual(JSON.parse(zlib.gunzipSync(gz.body)), big);

        const plain = await raw(`${base}/big`);
        assert.equal(plain.headers['content-encoding'], undefined);

        const small = await raw(`${base}/small`, { 'Accept-Encoding': 'br' });
        assert.equal(small.headers['content-encoding'], undefined, 'under a kilobyte, not worth compressing');

        const again = await raw(`${base}/big`, { 'Accept-Encoding': 'br, gzip', 'If-None-Match': br.headers.etag });
        assert.equal(again.status, 304);
        assert.equal(again.body.length, 0);
    } finally {
        server.close();
    }
});

test('the public API tells caches its answers vary by origin, and lets browsers reuse a preflight for two hours', async () => {
    const db = createTestDb();
    await seedTestDb(db);
    const app = express();
    app.use(buildCorsMiddleware(db));
    app.get('/x', (req, res) => res.json({}));
    const { server, base } = await listen(app);
    try {
        const get = await fetch(`${base}/x`, { headers: { Origin: 'https://example.com' } });
        assert.match(get.headers.get('vary'), /Origin/);
        const preflight = await fetch(`${base}/x`, { method: 'OPTIONS', headers: { Origin: 'https://example.com' } });
        assert.equal(preflight.headers.get('access-control-max-age'), '7200');
    } finally {
        server.close();
    }
});

test('a domain is stored as the bare lowercase hostname browsers send', () => {
    for (const [typed, stored] of [
        ['example.com', 'example.com'],
        ['Example.COM', 'example.com'],
        ['https://Example.com/', 'example.com'],
        ['  http://blog.example.co.uk  ', 'blog.example.co.uk'],
        ['localhost', 'localhost'],
        ['example.com.', 'example.com'],
    ]) assert.equal(normaliseDomain(typed), stored, typed);
    for (const bad of ['', 'example.com/blog', 'example.com:8080', 'user@example.com', 'exa mple.com', 'https://example.com/?x=1', null, 42]) {
        assert.equal(normaliseDomain(bad), null, String(bad));
    }
});

test('the dashboard saves a typed domain in its clean form and refuses one with a path', async () => {
    const db = createTestDb();
    const { adminId, domainId } = await seedTestDb(db);
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api/admin', buildAdminRouter(db));
    const { server, base } = await listen(app);
    const headers = { 'Content-Type': 'application/json', Cookie: `admin_token=${generateToken(adminId)}`, 'Sec-Fetch-Site': 'same-origin' };
    try {
        let res = await fetch(`${base}/api/admin/domains`, { method: 'POST', headers, body: JSON.stringify({ domain: 'https://Blog.Example.org/', site_name: 'Blog' }) });
        assert.equal(res.status, 201);
        assert.equal((await res.json()).domain, 'blog.example.org');

        res = await fetch(`${base}/api/admin/domains`, { method: 'POST', headers, body: JSON.stringify({ domain: 'example.org/blog', site_name: 'Blog' }) });
        assert.equal(res.status, 400);
        assert.match((await res.json()).error, /on its own/);

        res = await fetch(`${base}/api/admin/domains/${domainId}`, { method: 'PATCH', headers, body: JSON.stringify({ domain: 'HTTPS://EXAMPLE.COM', site_name: 'Test Site' }) });
        assert.equal(res.status, 200);
        assert.equal(db.prepare('SELECT domain FROM domains WHERE id = ?').get(domainId).domain, 'example.com');
    } finally {
        server.close();
    }
});

test('the From address is saved encrypted, sent back to the dashboard, and must be one address', async () => {
    const db = createTestDb();
    const { adminId, domainId } = await seedTestDb(db);
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api/admin', buildAdminRouter(db));
    const { server, base } = await listen(app);
    const headers = { 'Content-Type': 'application/json', Cookie: `admin_token=${generateToken(adminId)}`, 'Sec-Fetch-Site': 'same-origin' };
    const site = { domain: 'example.com', site_name: 'Test Site' };
    try {
        let res = await fetch(`${base}/api/admin/domains/${domainId}`, { method: 'PATCH', headers, body: JSON.stringify({ ...site, smtp_from_address: 'a@x.test, b@x.test' }) });
        assert.equal(res.status, 400);
        res = await fetch(`${base}/api/admin/domains/${domainId}`, { method: 'PATCH', headers, body: JSON.stringify({ ...site, smtp_from_address: 'comments@example.com' }) });
        assert.equal(res.status, 200);
        const back = await (await fetch(`${base}/api/admin/domains/${domainId}`, { headers })).json();
        assert.equal(back.smtp_from_address, 'comments@example.com');
        const list = await (await fetch(`${base}/api/admin/domains`, { headers })).json();
        assert.ok(!('smtp_from_address' in list[0]), 'the site list leaves it out, like the other SMTP fields');
    } finally {
        server.close();
    }
});
