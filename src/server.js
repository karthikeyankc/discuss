// Discuss, a self-hosted comment system.
// Copyright (C) 2026 Karthikeyan KC
//
// This program is free software: you can redistribute it and/or modify it under
// the terms of the GNU Affero General Public License as published by the Free
// Software Foundation, version 3 only. It is distributed WITHOUT ANY WARRANTY.
// See the LICENSE and NOTICE files at the root of this repository.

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
import pluginAssetsRoutes from './routes/api/plugin-assets.js';
import { serveWidgetAssets } from './middleware/widget-assets.js';
import { compressJson } from './middleware/compress-json.js';
import { loadPlugins } from './lib/plugins/registry.js';
import { createPluginHost, setPluginHost } from './lib/plugins/host.js';
import { resumeRerenders } from './lib/plugins/rerender.js';
import { sweepRequestData } from './lib/moderation.js';

// Plugins load before the server takes requests, so the first comment already uses them.
const pluginHost = createPluginHost(db, await loadPlugins());
setPluginHost(pluginHost);
resumeRerenders(db);
sweepRequestData(db);
setInterval(() => sweepRequestData(db), 24 * 60 * 60 * 1000).unref();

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
app.use('/api', compressJson());

// Registered sites may call the public comments API from their own pages. The
// dashboard API gets no CORS headers, so only the dashboard can use it.
app.use('/api/comments', dynamicCors);

// Cache control for GET requests (can be refined per route if needed)
app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api/')) {
        // Apply cache control mostly for public reads and static files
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

// API Routes
app.get('/api/version', (req, res) => res.json({ version: APP_VERSION }));
app.use('/api/comments', commentsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', pluginAssetsRoutes);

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

// The widget files, compressed and cached, then everything else in public/.
app.use(serveWidgetAssets(path.join(__dirname, '../public')));
app.use(express.static(path.join(__dirname, '../public')));

// Express 5 hands a failed listen, such as a port already in use, to this callback.
app.listen(PORT, HOST, (err) => {
    if (err) {
        console.error(`FATAL: Discuss couldn't listen on ${HOST}:${PORT}: ${err.message}`);
        process.exit(1);
    }
    console.log(`Discuss server running on http://${HOST}:${PORT}`);
});

// Close the database on shutdown, so SQLite folds the -wal file into the
// database file and a copy of that file alone is complete.
for (const signal of ['SIGTERM', 'SIGINT']) {
    process.once(signal, async () => {
        await pluginHost.dispose();
        db.close();
        process.exit(0);
    });
}
