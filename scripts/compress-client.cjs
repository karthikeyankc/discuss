/**
 * compress-client.cjs
 * Writes brotli (.br) and gzip (.gz) copies of the widget files at the highest
 * compression level. Discuss serves them to browsers that accept them, so the
 * widget arrives compressed even when nothing in front of Discuss compresses.
 * The copies are committed with the files they come from.
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const publicDir = path.join(__dirname, '../public');
const FILES = ['client.js', 'client.css', 'client-admin.js'];

for (const file of FILES) {
    const source = fs.readFileSync(path.join(publicDir, file));
    const br = zlib.brotliCompressSync(source, {
        params: {
            [zlib.constants.BROTLI_PARAM_QUALITY]: zlib.constants.BROTLI_MAX_QUALITY,
            [zlib.constants.BROTLI_PARAM_SIZE_HINT]: source.length,
        },
    });
    const gz = zlib.gzipSync(source, { level: 9 });
    fs.writeFileSync(path.join(publicDir, `${file}.br`), br);
    fs.writeFileSync(path.join(publicDir, `${file}.gz`), gz);
    console.log(`✓ ${file}: ${(br.length / 1024).toFixed(2)} KB brotli, ${(gz.length / 1024).toFixed(2)} KB gzip`);
}
