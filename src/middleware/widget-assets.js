import fs from 'fs';
import path from 'path';

// Serves the files a site embeds: client.js, client.css, and client-admin.js.
//
// The build writes brotli and gzip copies of each, so a browser that accepts
// them gets the compressed file even when nothing in front of Discuss
// compresses. Any site may load them, so they carry an open CORS header.
//
// They're cached for an hour. For a week after that, the browser shows its
// cached copy at once and checks for a new one in the background, so a
// returning reader downloads nothing unless the file changed. The addresses
// carry no version, so after an upgrade a reader sees the old widget for at
// most an hour and one more page view.

export const WIDGET_FILES = ['/client.js', '/client.css', '/client-admin.js'];
const CACHE_CONTROL = 'public, max-age=3600, stale-while-revalidate=604800';
const TYPES = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

// The best encoding the browser accepts, ignoring any it refuses with q=0.
export function pickEncoding(header = '') {
    const accepted = new Set(String(header).split(',')
        .map(part => part.trim().split(';'))
        .filter(([, q]) => !q || !/^q=0(\.0+)?$/.test(q.trim()))
        .map(([name]) => name.trim().toLowerCase()));
    if (accepted.has('br')) return { name: 'br', ext: 'br' };
    if (accepted.has('gzip')) return { name: 'gzip', ext: 'gz' };
    return null;
}

export function serveWidgetAssets(publicDir) {
    return (req, res, next) => {
        if ((req.method !== 'GET' && req.method !== 'HEAD') || !WIDGET_FILES.includes(req.path)) return next();

        const original = path.join(publicDir, req.path);
        const encoding = pickEncoding(req.headers['accept-encoding']);
        const compressed = encoding && `${original}.${encoding.ext}`;
        const file = compressed && fs.existsSync(compressed) ? compressed : original;

        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Cache-Control', CACHE_CONTROL);
        res.setHeader('Content-Type', TYPES[path.extname(req.path)]);
        if (file !== original) res.setHeader('Content-Encoding', encoding.name);
        res.sendFile(file, err => { if (err) next(err); });
    };
}
