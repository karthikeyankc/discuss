import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import fs from 'fs';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { serveWidgetAssets, pickEncoding } from '../src/middleware/widget-assets.js';

const publicDir = fileURLToPath(new URL('../public', import.meta.url));
const app = express();
app.use(serveWidgetAssets(publicDir));
app.use((req, res) => res.status(404).send('not here'));
const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());

// fetch() decompresses on its own, so read the raw bytes with Accept-Encoding set by hand.
async function get(path, acceptEncoding, method = 'GET') {
    const res = await fetch(base + path, { method, headers: { 'Accept-Encoding': acceptEncoding }, decompress: false });
    return { res, body: Buffer.from(await res.arrayBuffer()) };
}

test('pickEncoding prefers brotli, falls back to gzip, and respects q=0', () => {
    assert.equal(pickEncoding('gzip, deflate, br').name, 'br');
    assert.equal(pickEncoding('gzip').name, 'gzip');
    assert.equal(pickEncoding('br;q=0, gzip').name, 'gzip');
    assert.equal(pickEncoding('identity'), null);
    assert.equal(pickEncoding(undefined), null);
});

test('client.js is served brotli-compressed to a browser that accepts it', async () => {
    const { res } = await get('/client.js', 'gzip, br');
    assert.equal(res.headers.get('content-encoding'), 'br');
    assert.match(res.headers.get('content-type'), /^text\/javascript/);
    const original = fs.readFileSync(`${publicDir}/client.js`);
    const raw = await fetch(base + '/client.js', { headers: { 'Accept-Encoding': 'br' } });
    assert.ok(Buffer.from(await raw.arrayBuffer()).equals(original), 'decompresses to the built file');
});

test('client.css is served gzip-compressed when brotli is not accepted', async () => {
    const { res } = await get('/client.css', 'gzip');
    assert.equal(res.headers.get('content-encoding'), 'gzip');
    assert.match(res.headers.get('content-type'), /^text\/css/);
});

test('a browser that accepts no compression gets the plain file', async () => {
    const res = await fetch(base + '/client.css', { headers: { 'Accept-Encoding': 'identity' } });
    assert.equal(res.headers.get('content-encoding'), null);
    assert.equal(Number(res.headers.get('content-length')), fs.statSync(`${publicDir}/client.css`).size);
});

test('widget files can be loaded from any site, vary by encoding, and are cached', async () => {
    const res = await fetch(base + '/client.js');
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
    assert.equal(res.headers.get('vary'), 'Accept-Encoding');
    assert.equal(res.headers.get('cache-control'), 'public, max-age=3600, stale-while-revalidate=604800');
    assert.ok(res.headers.get('etag'));
});

test('other paths, and writes, pass through', async () => {
    assert.equal((await fetch(base + '/admin/app.js')).status, 404);
    assert.equal((await fetch(base + '/client.js', { method: 'POST' })).status, 404);
});
