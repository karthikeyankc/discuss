import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';

const { startApp } = await import('./helpers/http.js');
const { createRequire } = await import('module');
const { version } = createRequire(import.meta.url)('../package.json');

// Every answer from /api is JSON, so the widget and the dashboard can read it.
function assertJsonError(res, status, label) {
    assert.equal(res.status, status, `${label}: got ${res.status} ${res.text.slice(0, 200)}`);
    assert.match(res.headers.get('content-type') || '', /application\/json/, `${label}: ${res.text.slice(0, 200)}`);
    assert.equal(typeof res.body?.error, 'string', label);
}

test('the app serves its security headers and its version', async () => {
    const app = await startApp();
    try {
        const home = await app.call('GET', '/');
        assert.equal(home.status, 200);
        assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
        assert.equal(home.headers.get('x-frame-options'), 'DENY');
        assert.match(home.headers.get('content-security-policy'), /frame-ancestors 'none'/);
        // Comments can show images from other sites, so moderators see what readers see.
        assert.match(home.headers.get('content-security-policy'), /img-src 'self' https: data:;/);
        assert.equal(home.headers.get('x-powered-by'), null);

        const res = await app.call('GET', '/api/version');
        assert.deepEqual(res.body, { version });
        assert.equal(res.headers.get('x-app-version'), version);
    } finally { await app.close(); }
});

test('bad requests to the public API get a JSON 4xx, not an HTML 500', async () => {
    const app = await startApp();
    const post = { name: 'Ann', content: 'Hello', post_url: '/p' };
    try {
        assertJsonError(await app.call('POST', '/api/comments', 'name=Ann', { ...app.visitor, 'Content-Type': 'text/plain' }), 400, 'text/plain body');
        assertJsonError(await app.call('POST', '/api/comments', { ...post, name: 42 }), 400, 'numeric name');
        assertJsonError(await app.call('POST', '/api/comments', { ...post, post_url: { $gt: '' } }), 400, 'object post_url');
        assertJsonError(await app.call('GET', '/api/comments?post_url=/a&post_url=/b'), 400, 'repeated post_url');
        assertJsonError(await app.call('POST', '/api/comments', '{"name":'), 400, 'malformed JSON');
        assertJsonError(await app.call('POST', '/api/comments', JSON.stringify({ ...post, content: 'x'.repeat(200_000) })), 413, 'oversized body');
        assertJsonError(await app.call('GET', '/api/nothing-here'), 404, 'unknown path');
    } finally { await app.close(); }
});

test('bad requests to the dashboard API get a JSON 4xx, and odd input is ignored safely', async () => {
    const app = await startApp();
    try {
        assertJsonError(await app.call('POST', '/api/admin/login', undefined, { 'Sec-Fetch-Site': 'same-origin' }), 400, 'body-less login');
        assertJsonError(await app.call('GET', '/api/admin/search?q=a&q=b', undefined, app.admin), 400, 'repeated q');

        const res = await app.call('PATCH', `/api/admin/domains/${app.domainId}`,
            { domain: 'example.com', site_name: 'Test Site', blocked_words: [1, 'Spam ', null] }, app.admin);
        assert.equal(res.status, 200, res.text);
        const { blocked_words } = app.db.prepare('SELECT blocked_words FROM domains WHERE id = ?').get(app.domainId);
        assert.deepEqual(JSON.parse(blocked_words), ['spam']);

        // The email preview is the one route that answers HTML on purpose.
        const preview = await app.call('GET', `/api/admin/domains/${app.domainId}/email-preview`, undefined, app.admin);
        assert.equal(preview.status, 200);
        assert.match(preview.headers.get('content-type'), /text\/html/);
    } finally { await app.close(); }
});

test('an import still reads its XML body after the JSON parser', async () => {
    const app = await startApp();
    try {
        const res = await app.call('POST', `/api/admin/domains/${app.domainId}/import`, '<notes><note/></notes>',
            { ...app.admin, 'Content-Type': 'application/xml' });
        assertJsonError(res, 400, 'unknown export');
        assert.match(res.body.error, /doesn't look like a Disqus or WordPress export/);
    } finally { await app.close(); }
});

test('an unexpected error is logged and answered with a generic JSON 500', async (t) => {
    const app = await startApp();
    const logged = t.mock.method(console, 'error', () => {});
    try {
        app.db.exec('DROP TABLE comments');
        const res = await app.call('GET', '/api/comments?post_url=/p');
        assertJsonError(res, 500, 'missing table');
        assert.equal(res.body.error, 'Something went wrong on the server');
        assert.ok(!res.text.includes('comments'), 'the error names no internals');
        assert.ok(logged.mock.calls.some(c => String(c.arguments[0]).includes('GET /api/comments')), 'the error is logged');
    } finally { await app.close(); }
});
