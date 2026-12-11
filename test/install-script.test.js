import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

// scripts/install.sh installs whatever the latest release holds, so it only has to
// change when what it relies on changes. These catch that drift.
const script = readFileSync(new URL('../scripts/install.sh', import.meta.url), 'utf8');
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const example = readFileSync(new URL('../.env.example', import.meta.url), 'utf8');

test('the install script asks for the Node.js version package.json needs', () => {
    const needed = Number(pkg.engines.node.match(/>=\s*(\d+)/)[1]);
    const checked = Number(script.match(/"\$\(node_major\)" -lt (\d+)/)[1]);
    const installed = Number(script.match(/^NODE_MAJOR=(\d+)$/m)[1]);
    assert.equal(checked, needed);
    assert.ok(installed >= needed);
});

test('every setting the install script writes is one Discuss reads', () => {
    const documented = new Set([...example.matchAll(/^#?\s*([A-Z_]+)=/gm)].map(m => m[1]));
    const written = [...script.matchAll(/echo "([A-Z_]+)=/g)].map(m => m[1]);
    written.push(...script.match(/printf '([A-Z_=%s\\n]+)'/)[1].split('\\n').filter(Boolean).map(line => line.split('=')[0]));
    assert.ok(written.length >= 8);
    for (const name of written) assert.ok(documented.has(name), `${name} is in .env.example`);
});

test('the files the install script runs exist', () => {
    for (const file of ['src/server.js', 'src/setup.js']) {
        assert.ok(script.includes(file));
        assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), file);
    }
});
