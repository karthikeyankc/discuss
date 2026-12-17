import esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { darkStyles } from './dark-styles.cjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function build() {
    try {
        // Only the tokens client.css has, so it's built first.
        const clientCss = fs.readFileSync(path.join(__dirname, '../public/client.css'), 'utf8');
        const dark = darkStyles(token => clientCss.includes(`${token}:`));

        await esbuild.build({
            entryPoints: {
                'client':       path.join(__dirname, '../src/client/core.js'),
                'client-admin': path.join(__dirname, '../src/client/admin.js'),
            },
            outdir: path.join(__dirname, '../public'),
            bundle: true,
            minify: true,
            format: 'iife',
            define: { DARK_STYLES: JSON.stringify(dark) },
        });

        console.log('Successfully bundled and minified client scripts with esbuild.');
    } catch (err) {
        console.error('Build failed:', err);
        process.exit(1);
    }
}

build();
