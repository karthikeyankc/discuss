import express from 'express';
import fs from 'fs';
import { getPluginHost } from '../../lib/plugins/host.js';
import { pickEncoding } from '../../middleware/widget-assets.js';

// The public files plugins bring to a page: each site's joined plugin
// stylesheet, and the font files those stylesheets name. Any site may load
// them, and their addresses change whenever their content does.
export function buildPluginAssetsRouter() {
    const router = express.Router();
    const forever = 'public, max-age=31536000, immutable';

    router.get('/plugin-styles/:file', (req, res) => {
        const hash = req.params.file.match(/^([0-9a-f]{16})\.css$/)?.[1];
        const file = hash && getPluginHost()?.styleFile(hash);
        if (!file) return res.status(404).json({ error: 'No such stylesheet' });
        const encoding = pickEncoding(req.headers['accept-encoding']);
        res.set({
            'Content-Type': 'text/css; charset=utf-8',
            'Cache-Control': forever,
            'Access-Control-Allow-Origin': '*',
            'Vary': 'Accept-Encoding',
        });
        if (encoding) res.set('Content-Encoding', encoding.name);
        res.send(encoding ? file[encoding.ext] : file.body);
    });

    router.get('/plugin-assets/:name/:file', (req, res) => {
        const font = getPluginHost()?.fontFile(req.params.name, req.params.file);
        if (!font) return res.status(404).json({ error: 'No such file' });
        res.set({
            'Content-Type': font.type,
            'Cache-Control': forever,
            // Fonts are fetched with CORS, so the page's site needs this to use them.
            'Access-Control-Allow-Origin': '*',
            'Cross-Origin-Resource-Policy': 'cross-origin',
        });
        fs.createReadStream(font.path).pipe(res);
    });

    return router;
}

export default buildPluginAssetsRouter();
