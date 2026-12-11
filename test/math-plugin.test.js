import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTestDb, seedTestDb } from './helpers/db.js';

process.env.NODE_ENV = 'test';

const { loadPlugins, OFFICIAL_DIR } = await import('../src/lib/plugins/registry.js');
const { createPluginHost, setPluginHost } = await import('../src/lib/plugins/host.js');
const { renderForSite } = await import('../src/lib/comment-pipeline.js');
const { renderMath } = await import('../plugins/math/index.js');

const plugins = await loadPlugins([{ dir: OFFICIAL_DIR, official: true }]);

// A site with the official math plugin turned on.
async function site() {
    const db = createTestDb();
    const { domainId } = await seedTestDb(db);
    const row = db.prepare('SELECT * FROM domains WHERE id = ?').get(domainId);
    const quiet = { log() {}, warn() {}, error() {} };
    const host = createPluginHost(db, plugins, { log: quiet });
    setPluginHost(host);
    host.configure(row.id, 'math', { enabled: true });
    return row;
}
after(() => setPluginHost(null));

const render = async raw => (await renderForSite(await site(), raw)).content;

// Every class in the output is the plugin's own, and nothing carries a style.
function assertOnlyOwnMarkup(html) {
    const tags = (html.match(/<[^>]*>/g) || []).join('');
    assert.doesNotMatch(tags, /\s(style|href|src|id|on[a-z]+)=/i);
    for (const [, value] of tags.matchAll(/\sclass="([^"]*)"/g)) {
        for (const cls of value.split(/\s+/)) {
            if (cls.startsWith('language-')) continue; // core's, on code blocks
            assert.match(cls, /^discuss-math-/, `class ${cls}`);
        }
    }
}

test('the official math plugin loads, and its stylesheet passes the checks', () => {
    const plugin = plugins.get('math');
    assert.ok(plugin, 'found in plugins/');
    assert.equal(plugin.error, null);
    assert.deepEqual(plugin.manifest.declares.hooks, ['renderMath']);
    assert.ok(plugin.style.css.includes('.discuss-math-block'));
});

test('inline and display math render to MathML, with the TeX kept as an annotation', async () => {
    const html = await render('Inline $a_1 * b_2$ and display:\n\n$$\n\\frac{1}{2}\n$$');
    assert.match(html, /<math class="discuss-math-inline"><semantics><mrow><msub><mi>a<\/mi><mn>1<\/mn><\/msub>/);
    assert.match(html, /<annotation encoding="application\/x-tex">a_1 \* b_2<\/annotation>/);
    assert.match(html, /<math class="discuss-math-block" display="block">.*<mfrac><mn>1<\/mn><mn>2<\/mn><\/mfrac>/);
    assert.doesNotMatch(html, /<em>/, 'Markdown never sees the TeX');
    assertOnlyOwnMarkup(html);
});

test('prices and escaped dollars stay text', async () => {
    const html = await render('It costs $5 and $10, or \\$20.');
    assert.doesNotMatch(html, /<math/);
    assert.match(html, /\$5 and \$10, or \$20/);
});

test('matrices, roots, sums, and fences render', async () => {
    const html = await render('$$\\sum_{i=0}^n \\sqrt[3]{x_i} = \\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}$$');
    for (const tag of ['munderover', 'mroot', 'mtable', 'mtr', 'mtd']) assert.match(html, new RegExp(`<${tag}[ >]`), tag);
    assertOnlyOwnMarkup(html);
});

test('inline styles become classes the stylesheet draws, or are dropped', async () => {
    const html = await render('$\\boxed{y} + \\color{red}{x} + \\mathcal{C}$');
    assert.match(html, /<mrow class="discuss-math-fbox"/);
    assert.match(html, /<mi class="discuss-math-mathcal">/);
    assert.match(html, /<mi>x<\/mi>/, 'the colour is dropped, the x stays');
    assertOnlyOwnMarkup(html);
});

test('TeX that does not parse is shown as written, marked, and not retried', async () => {
    const s = await site();
    const { content, renderKey } = await renderForSite(s, 'Broken $\\frac{1$ here');
    assert.match(content, /<span class="discuss-math-error" title="[^"]+">\$\\frac\{1\$<\/span>/);
    assert.doesNotMatch(renderKey, /!$/);
});

test('links, styles, and raw HTML in TeX never reach the page', async () => {
    const attempts = [
        '$\\href{javascript:alert(1)}{x}$',
        '$\\url{https://evil.example}$',
        '$\\htmlStyle{position:fixed}{x}$',
        '$\\htmlClass{discuss-math-block}{x}$',
        '$\\htmlId{x}{y}$',
        '$\\includegraphics{https://evil.example/x.png}$',
        '$x</mi><img src=x onerror=alert(1)>$',
        '$\\text{<script>alert(1)</script>}$',
    ];
    for (const raw of attempts) {
        const html = await render(raw);
        assert.doesNotMatch(html, /<(a|img|script|style)\b/i, raw);
        assertOnlyOwnMarkup(html);
    }
});

test('a commenter cannot write the MathML or classes the plugin may', async () => {
    const html = await render('<math class="discuss-math-block"><mi style="color:red">x</mi></math> <span class="discuss-math-error">y</span>');
    assert.doesNotMatch(html, /<math|<mi|<span|discuss-math-/);
});

test('a macro that expands without end stops quickly with an error', async () => {
    const start = Date.now();
    const html = await render('$\\def\\a{\\a\\a}\\a$ and $\\def\\b#1{#1#1#1#1}\\b{\\b{\\b{\\b{\\b{\\b{\\b{x}}}}}}}$');
    assert.ok(Date.now() - start < 1000, 'well inside the time limit');
    assert.match(html, /discuss-math-error/);
});

test('renderMath escapes the source and its reason when it reports an error', async () => {
    const out = await renderMath({ tex: '\\frac{"<b>', display: true });
    assert.equal(out.startsWith('<span class="discuss-math-error" title="'), true);
    assert.match(out, />\$\$\\frac\{&quot;&lt;b&gt;\$\$<\/span>$/);
    assert.doesNotMatch(out, /<b>/);
});

test('Temml is bundled with the plugin, not installed with Discuss', async () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    assert.equal(pkg.dependencies.temml, undefined);
    const { default: temml } = await import('../plugins/math/vendor/temml.mjs');
    const readme = readFileSync(new URL('../plugins/math/README.md', import.meta.url), 'utf8');
    assert.ok(readme.includes(`Temml ${temml.version}`), 'the README names the bundled version');
});
