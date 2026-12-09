import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { buildCorsMiddleware } from './middleware/cors.js';
import { TRUST_PROXY } from './config.js';
import { buildCommentsRouter } from './routes/api/comments.js';
import { buildAdminRouter } from './routes/api/admin.js';
import { buildPluginAssetsRouter } from './routes/api/plugin-assets.js';
import { serveWidgetAssets } from './middleware/widget-assets.js';
import { compressJson } from './middleware/compress-json.js';
import { jsonErrors, apiNotFound } from './middleware/errors.js';

const require = createRequire(import.meta.url);
const { version: APP_VERSION } = require('../package.json');
const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public');

// The whole HTTP app for one database. server.js listens with it, and tests
// start it on a free port. `limits: false` turns off the public rate limits.
export function createApp(db, { limits } = {}) {
    const app = express();

    // Which proxies may set X-Forwarded-For. The default trusts only a proxy on
    // this machine, such as Nginx, so a visitor can't pick their own IP by sending
    // the header straight to Node.
    app.set('trust proxy', TRUST_PROXY);

    app.use((req, res, next) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Frame-Options', 'DENY');
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        res.setHeader('Referrer-Policy', 'no-referrer');
        res.setHeader('Content-Security-Policy',
            "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' https://www.gravatar.com data:; font-src 'self'; connect-src 'self' https://api.github.com; frame-ancestors 'none'"
        );
        res.setHeader('X-App-Version', APP_VERSION);
        res.removeHeader('X-Powered-By');
        next();
    });

    app.use(express.json());
    app.use(cookieParser());
    // Express 5 leaves the body undefined when no parser matched, such as a text/plain post.
    app.use((req, res, next) => { req.body ??= {}; next(); });
    app.use('/api', compressJson());

    // Registered sites may call the public comments API from their own pages. The
    // dashboard API gets no CORS headers, so only the dashboard can use it.
    app.use('/api/comments', buildCorsMiddleware(db));

    app.use((req, res, next) => {
        if (req.method === 'GET' && !req.path.startsWith('/api/')) {
            res.setHeader('Cache-Control', 'public, max-age=60');
        } else if (req.method === 'GET' && req.path.startsWith('/api/comments')) {
            // A reader's browser checks for new comments on every load, and gets a
            // 304 with no body when nothing changed. Nothing shared caches it.
            res.setHeader('Cache-Control', 'private, no-cache');
        } else if (req.method === 'GET' && req.path.startsWith('/api/') && !req.path.startsWith('/api/plugin-')) {
            // The dashboard's data is never cached. Plugin files set their own long cache.
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
        }
        next();
    });

    app.get('/api/version', (req, res) => res.json({ version: APP_VERSION }));
    app.use('/api/comments', buildCommentsRouter(db, { limits }));
    app.use('/api/admin', buildAdminRouter(db));
    app.use('/api', buildPluginAssetsRouter());
    app.use('/api', apiNotFound);
    app.use('/api', jsonErrors);

    // The dashboard is a single page, so every /admin path that isn't a file gets its index.
    app.use('/admin', (req, res, next) => {
        if (/\.(js|css|png|jpg|jpeg|gif|svg|ico)$/i.test(req.path)) return next();
        res.setHeader('Cache-Control', 'no-store');
        res.sendFile(path.join(publicDir, 'admin/index.html'), (err) => {
            if (err) {
                console.error('Error sending admin index:', err);
                next();
            }
        });
    });

    // The widget files, compressed and cached, then everything else in public/.
    app.use(serveWidgetAssets(publicDir));
    app.use(express.static(publicDir));

    return app;
}
