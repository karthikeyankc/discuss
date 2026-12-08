import { createServer } from 'http';
import { readFileSync, existsSync, statSync } from 'fs';
import { resolve, extname, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js':   'application/javascript; charset=utf-8',
    '.css':  'text/css; charset=utf-8',
};

const server = createServer((req, res) => {
    const url = req.url.split('?')[0];

    if (url === '/health') {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('ok');
        return;
    }

    if (url === '/api/comments/config') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ primary_color: null, honeypot_question: null }));
        return;
    }

    if (url === '/api/comments' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify([]));
        return;
    }

    // Serve the admin SPA for every dashboard path, like the real server does.
    // Assets resolve via the /public fallback below.
    if (url === '/admin' || (url.startsWith('/admin/') && !/\.(js|css|png|jpg|jpeg|gif|svg|ico)$/i.test(url.split('?')[0]))) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(readFileSync(resolve(root, 'public/admin/index.html')));
        return;
    }

    // Try the path directly, then with a /public prefix (covers /client.css, /admin/app.js, etc.)
    const candidates = [resolve(root, '.' + url), resolve(root, './public' + url)];
    const filePath = candidates.find(p => !p.includes('..') && existsSync(p) && statSync(p).isFile());
    if (filePath) {
        const mime = MIME[extname(filePath)] ?? 'text/plain';
        res.writeHead(200, { 'Content-Type': mime });
        res.end(readFileSync(filePath));
        return;
    }

    res.writeHead(404);
    res.end('Not found');
});

server.listen(9876, '127.0.0.1', () => process.stdout.write('Browser test server ready on 9876\n'));
