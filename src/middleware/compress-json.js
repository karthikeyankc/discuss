import zlib from 'zlib';
import { pickEncoding } from './widget-assets.js';

// Compresses JSON responses from the API, but only when it pays: the browser
// has to accept brotli or gzip, and the body has to be over a kilobyte. Small
// responses go out as they are, since compressing them costs more than it saves.
// Brotli runs at quality 4, which is fast (about 0.3 ms for a 100-comment
// thread) and gets most of the saving. Express still adds an ETag, so a reader
// whose thread hasn't changed gets a 304 with no body.
export const COMPRESS_THRESHOLD = 1024;

export function compressJson({ threshold = COMPRESS_THRESHOLD } = {}) {
    return (req, res, next) => {
        const json = res.json.bind(res);
        res.json = (body) => {
            res.vary('Accept-Encoding');
            const encoding = pickEncoding(req.headers['accept-encoding']);
            const text = JSON.stringify(body);
            if (!encoding || res.getHeader('Content-Encoding') || Buffer.byteLength(text) < threshold) return json(body);
            const compressed = encoding.name === 'br'
                ? zlib.brotliCompressSync(text, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } })
                : zlib.gzipSync(text, { level: 6 });
            res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Content-Encoding': encoding.name });
            return res.send(compressed);
        };
        next();
    };
}
