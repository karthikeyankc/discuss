import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { dynamicCors } from './middleware/cors.js';
import { PORT, HOST, TRUST_PROXY } from './config.js';
import db from './db/index.js';

const require = createRequire(import.meta.url);
const { version: APP_VERSION } = require('../package.json');

// Route imports
import commentsRoutes from './routes/api/comments.js';
import adminRoutes from './routes/api/admin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Which proxies may set X-Forwarded-For. The default trusts only a proxy on
// this machine, such as Nginx, so a visitor can't pick their own IP by sending
// the header straight to Node.
app.set('trust proxy', TRUST_PROXY);

// Security headers middleware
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

// Parsers
app.use(express.json());
app.use(cookieParser());

// Registered sites may call the public comments API from their own pages. The
// dashboard API gets no CORS headers, so only the dashboard can use it.
app.use('/api/comments', dynamicCors);

// Cache control for GET requests (can be refined per route if needed)
app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api/')) {
        // Apply cache control mostly for public reads and static files
        res.setHeader('Cache-Control', 'public, max-age=60');
    } else if (req.method === 'GET' && req.path.startsWith('/api/')) {
        // Prevent caching for API routes to ensure fresh comments
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
    }
    next();
});

// API Routes
app.get('/api/version', (req, res) => res.json({ version: APP_VERSION }));
app.use('/api/comments', commentsRoutes);
app.use('/api/admin', adminRoutes);

// SPA entry-point: intercept admin routes before static files to handle SPA paths
app.use('/admin', (req, res, next) => {
    // If request is for a static asset, skip to static middleware
    const isAsset = /\.(js|css|png|jpg|jpeg|gif|svg|ico)$/i.test(req.path);
    if (isAsset) return next();
    
    const adminIndex = path.join(__dirname, '../public/admin/index.html');
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(adminIndex, (err) => {
        if (err) {
            console.error('Error sending admin index:', err);
            next();
        }
    });
});

// Static files — client.js and client.css are public embeddable assets, must be loadable from any origin
app.use(express.static(path.join(__dirname, '../public'), {
    setHeaders(res, filePath) {
        if (filePath.endsWith('client.js') || filePath.endsWith('client.css')) {
            res.setHeader('Access-Control-Allow-Origin', '*');
        }
    },
}));

app.listen(PORT, HOST, () => {
    console.log(`Discuss server running on http://${HOST}:${PORT}`);
});

// Close the database on shutdown, so SQLite folds the -wal file into the
// database file and a copy of that file alone is complete.
for (const signal of ['SIGTERM', 'SIGINT']) {
    process.once(signal, () => {
        db.close();
        process.exit(0);
    });
}
