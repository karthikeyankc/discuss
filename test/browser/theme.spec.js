import { test, expect } from '@playwright/test';
import {
    mockApi, initWidget, sampleComment,
    getInlineVar, toggleDarkClassAndWaitForComputedVar,
} from './helpers.js';

const BASE = '/test/fixtures/base.html';
const AUTO = '/test/fixtures/auto.html';

// ------------------------------------------------------------------
// primaryColor option
// ------------------------------------------------------------------

test.describe('primaryColor option', () => {
    test.beforeEach(async ({ page }) => {
        await mockApi(page);
        await page.goto(BASE);
    });

    test('hex value sets all ten palette variables on the container', async ({ page }) => {
        await initWidget(page, { primaryColor: '#d5848e' });

        for (const stop of ['--brand-50','--brand-100','--brand-200','--brand-300','--brand-400',
                            '--brand-500','--brand-600','--brand-700','--brand-800','--brand-900']) {
            const val = await getInlineVar(page, stop);
            expect(val, `${stop} should be a hex colour`).toMatch(/^#[0-9a-fA-F]{6}$/);
        }
    });

    test('per-widget color takes priority over server config', async ({ page }) => {
        // Widget: vivid pink. Server: blue. Screenshot makes any regression obvious.
        const WIDGET_COLOR = '#ec4899';
        const SERVER_COLOR = '#1d4ed8';

        await page.route('**/api/comments/config*', route =>
            route.fulfill({ json: { primary_color: SERVER_COLOR, honeypot_question: null } })
        );

        await initWidget(page, { primaryColor: WIDGET_COLOR });

        // applyTheme is synchronous in the constructor — scale is set before
        // init()'s fetch resolves. Guard that a real hex was written (not empty).
        const widgetB600 = await getInlineVar(page, '--brand-600');
        expect(widgetB600).toMatch(/^#[0-9a-fA-F]{6}$/);

        // After the server response is processed the value must be unchanged.
        await page.waitForSelector('#discuss-comments form');
        expect(await getInlineVar(page, '--brand-600')).toBe(widgetB600);

        // Sanity: server-only path produces a different brand-600.
        await page.goto(BASE);
        await page.route('**/api/comments/config*', route =>
            route.fulfill({ json: { primary_color: SERVER_COLOR, honeypot_question: null } })
        );
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');
        const serverB600 = await getInlineVar(page, '--brand-600');
        expect(serverB600).toMatch(/^#[0-9a-fA-F]{6}$/);
        expect(serverB600).not.toBe(widgetB600);
    });

    test('server config color applies when no per-widget override', async ({ page }) => {
        await page.route('**/api/comments/config*', route =>
            route.fulfill({ json: { primary_color: '#16a34a', honeypot_question: null } })
        );
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');

        const b600Green = await getInlineVar(page, '--brand-600');
        expect(b600Green).toMatch(/^#[0-9a-fA-F]{6}$/);

        // Confirm a different colour produces a different palette
        await page.goto(BASE);
        await page.route('**/api/comments/config*', route =>
            route.fulfill({ json: { primary_color: '#dc2626', honeypot_question: null } })
        );
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');

        expect(await getInlineVar(page, '--brand-600')).not.toBe(b600Green);
    });

    test('CSS variable resolves to the same palette as the equivalent hex', async ({ page }) => {
        await page.addStyleTag({ content: ':root { --brand: #d5848e; }' });

        // Baseline: direct hex
        await initWidget(page, { primaryColor: '#d5848e' });
        const directB600 = await getInlineVar(page, '--brand-600');

        // Reload and resolve via CSS variable
        await page.goto(BASE);
        await mockApi(page);
        await page.addStyleTag({ content: ':root { --brand: #d5848e; }' });
        await initWidget(page, { primaryColor: 'var(--brand)' });

        expect(await getInlineVar(page, '--brand-600')).toBe(directB600);
    });

    test('hsl() color resolves to the same palette as the browser-computed equivalent', async ({ page }) => {
        const color = 'hsl(350, 50%, 68%)';
        await page.addStyleTag({ content: `:root { --test-color: ${color}; }` });
        await initWidget(page, { primaryColor: 'var(--test-color)' });
        const browserB600 = await getInlineVar(page, '--brand-600');
        expect(browserB600).toMatch(/^#[0-9a-fA-F]{6}$/);

        await page.goto(BASE);
        await mockApi(page);
        await initWidget(page, { primaryColor: color });
        expect(await getInlineVar(page, '--brand-600')).toBe(browserB600);
    });

    test('oklch() color resolves to the same palette as the browser-computed equivalent', async ({ page }) => {
        const color = 'oklch(0.65 0.1 355)';
        await page.addStyleTag({ content: `:root { --test-color: ${color}; }` });
        await initWidget(page, { primaryColor: 'var(--test-color)' });
        const browserB600 = await getInlineVar(page, '--brand-600');
        expect(browserB600).toMatch(/^#[0-9a-fA-F]{6}$/);

        await page.goto(BASE);
        await mockApi(page);
        await initWidget(page, { primaryColor: color });
        expect(await getInlineVar(page, '--brand-600')).toBe(browserB600);
    });

    test('rgb() resolves to the same palette as its hex equivalent', async ({ page }) => {
        // rgb(213, 132, 142) is exactly #d5848e
        await initWidget(page, { primaryColor: '#d5848e' });
        const hexB600 = await getInlineVar(page, '--brand-600');

        await page.goto(BASE);
        await mockApi(page);
        await initWidget(page, { primaryColor: 'rgb(213, 132, 142)' });
        expect(await getInlineVar(page, '--brand-600')).toBe(hexB600);
    });

    test('CSS variable with light-dark() resolves to the active mode colour', async ({ page }) => {
        await page.addStyleTag({ content: ':root { color-scheme: light dark; --brand: light-dark(#d5848e, #2563eb); }' });

        // Baseline: direct hex for the light-mode colour
        await initWidget(page, { primaryColor: '#d5848e' });
        const lightB600 = await getInlineVar(page, '--brand-600');
        expect(lightB600).toMatch(/^#[0-9a-fA-F]{6}$/);

        await page.goto(BASE);
        await mockApi(page);
        await page.addStyleTag({ content: ':root { color-scheme: light dark; --brand: light-dark(#d5848e, #2563eb); }' });
        await initWidget(page, { primaryColor: 'var(--brand)' });
        // Browser is in light mode by default — should resolve to #d5848e
        expect(await getInlineVar(page, '--brand-600')).toBe(lightB600);
    });

    test('unknown color format sets no palette variables', async ({ page }) => {
        await initWidget(page, { primaryColor: 'not-a-color' });
        expect(await getInlineVar(page, '--brand-600')).toBe('');
    });

    test('#rgb 3-char shorthand expands to the same palette as its #rrggbb form', async ({ page }) => {
        // #d58 expands to #dd5588
        await initWidget(page, { primaryColor: '#dd5588' });
        const b600Full = await getInlineVar(page, '--brand-600');
        expect(b600Full).toMatch(/^#[0-9a-fA-F]{6}$/);

        await page.goto(BASE);
        await mockApi(page);
        await initWidget(page, { primaryColor: '#d58' });
        expect(await getInlineVar(page, '--brand-600')).toBe(b600Full);
    });
});

// ------------------------------------------------------------------
// Dark mode — darkSelector option
// ------------------------------------------------------------------

test.describe('darkSelector option', () => {
    test.beforeEach(async ({ page }) => {
        await mockApi(page);
        await page.goto(BASE);
    });

    test('injected dark tokens change when the selector matches', async ({ page }) => {
        await initWidget(page, { darkSelector: 'html.dark' });
        await page.waitForSelector('#discuss-comments form');

        const t1Light = await page.evaluate(() =>
            getComputedStyle(document.getElementById('discuss-comments'))
                .getPropertyValue('--text-primary').trim()
        );
        expect(t1Light).not.toBe('');

        const t1Dark = await toggleDarkClassAndWaitForComputedVar(page, {
            className: 'dark',
            varName: '--text-primary',
            previousValue: t1Light,
        });

        expect(t1Dark).not.toBe(t1Light);
    });

    test('CSS variable primaryColor re-derives palette on dark toggle', async ({ page }) => {
        await page.addStyleTag({ content: ':root { --brand: #d5848e; } html.dark { --brand: #93c5fd; }' });
        await initWidget(page, { primaryColor: 'var(--brand)', darkSelector: 'html.dark' });

        const b600Light = await getInlineVar(page, '--brand-600');

        // Wait for the MutationObserver re-derivation, not a fixed timeout
        await page.evaluate(() => document.documentElement.classList.add('dark'));
        await page.waitForFunction(
            (prev) => document.getElementById('discuss-comments').style.getPropertyValue('--brand-600') !== prev,
            b600Light
        );

        const b600Dark = await getInlineVar(page, '--brand-600');
        expect(b600Dark).not.toBe(b600Light);
        expect(b600Dark).toMatch(/^#[0-9a-fA-F]{6}$/);
    });

    test('data-dark-selector attribute activates dark tokens on auto-init', async ({ page }) => {
        await page.route('**/test/fixtures/auto.html', route =>
            route.fulfill({
                contentType: 'text/html',
                body: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <link rel="stylesheet" href="/public/client.css">
</head>
<body>
  <div id="discuss-comments" data-dark-selector="html.dark"></div>
  <script src="/public/client.js"></script>
</body>
</html>`,
            })
        );

        await page.goto(AUTO);
        await page.waitForSelector('#discuss-comments form');

        const t1Light = await page.evaluate(() =>
            getComputedStyle(document.getElementById('discuss-comments'))
                .getPropertyValue('--text-primary').trim()
        );

        const t1Dark = await toggleDarkClassAndWaitForComputedVar(page, {
            className: 'dark',
            varName: '--text-primary',
            previousValue: t1Light,
        });

        expect(t1Dark).not.toBe(t1Light);
    });

    test('darkSelector using attribute instead of class', async ({ page }) => {
        await initWidget(page, { darkSelector: 'html[data-theme="dark"]' });
        await page.waitForSelector('#discuss-comments form');

        const t1Light = await page.evaluate(() =>
            getComputedStyle(document.getElementById('discuss-comments'))
                .getPropertyValue('--text-primary').trim()
        );

        // Toggle via attribute — NOT a class — verifying generic selector support
        await page.evaluate(() =>
            document.documentElement.setAttribute('data-theme', 'dark')
        );

        await page.waitForFunction(
            (prev) =>
                getComputedStyle(document.getElementById('discuss-comments'))
                    .getPropertyValue('--text-primary').trim() !== prev,
            t1Light
        );

        const t1Dark = await page.evaluate(() =>
            getComputedStyle(document.getElementById('discuss-comments'))
                .getPropertyValue('--text-primary').trim()
        );

        expect(t1Dark).not.toBe(t1Light);
    });
});

// ------------------------------------------------------------------
// Semantic token hierarchy
// ------------------------------------------------------------------

test.describe('semantic token hierarchy', () => {
    const COMMENT = sampleComment();

    test.beforeEach(async ({ page }) => {
        await mockApi(page, { comments: [COMMENT] });
        await page.goto(BASE);
        await initWidget(page);
        await page.waitForSelector('.discuss-comment-body');
    });

    test('commenter name has full primary contrast (--text-primary)', async ({ page }) => {
        const [nameColor, titleColor] = await page.evaluate(() => {
            const name = document.querySelector('.discuss-comment-content .discuss-comment-name');
            const title = document.querySelector('#discuss-comments h3');
            return [getComputedStyle(name).color, getComputedStyle(title).color];
        });
        expect(nameColor).toBe(titleColor);
    });

    test('comment body is stepped back from name (--text-secondary vs --text-primary)', async ({ page }) => {
        const [nameColor, bodyColor] = await page.evaluate(() => {
            const name = document.querySelector('.discuss-comment-content .discuss-comment-name');
            const body = document.querySelector('.discuss-comment-body');
            return [getComputedStyle(name).color, getComputedStyle(body).color];
        });
        expect(nameColor).not.toBe(bodyColor);
    });

    test('code block keeps dark background in dark mode', async ({ page }) => {
        // Re-init with code block content and darkSelector
        await mockApi(page, {
            comments: [sampleComment({ content: '<pre><code>const x = 1;</code></pre>' })],
        });
        await page.goto(BASE);
        await initWidget(page, { darkSelector: 'html.dark' });
        await page.waitForSelector('.discuss-comment-body pre');

        const t1Light = await page.evaluate(() =>
            getComputedStyle(document.getElementById('discuss-comments'))
                .getPropertyValue('--text-primary').trim()
        );
        await toggleDarkClassAndWaitForComputedVar(page, {
            className: 'dark', varName: '--text-primary', previousValue: t1Light,
        });

        const bgColor = await page.evaluate(() =>
            getComputedStyle(document.querySelector('.discuss-comment-body pre')).backgroundColor
        );
        // The pre-fix bug produced near-white (~rgb(248,250,252)); must now be dark.
        // Use perceived-luminance formula so any dark surface token passes (not just
        // one tuned to a specific theme colour).
        const [r, g, b] = bgColor.match(/[\d.]+/g).map(Number);
        const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        expect(luminance).toBeLessThan(0.3);
    });
});

// ------------------------------------------------------------------
// Accent colours with a brand colour and dark mode (issue #34)
// ------------------------------------------------------------------

test.describe('accent colours follow the brand and dark mode', () => {
    test.beforeEach(async ({ page }) => {
        await mockApi(page, { comments: [sampleComment({ content: '<p><a href="https://example.com">a link</a></p>' })] });
        await page.goto(BASE);
    });

    const computed = (page, name) => page.evaluate((n) =>
        getComputedStyle(document.getElementById('discuss-comments')).getPropertyValue(n).trim(), name);

    test('primaryColor leaves the accent tokens out of the inline style', async ({ page }) => {
        await initWidget(page, { primaryColor: '#7c3aed', darkSelector: 'html.dark' });
        await page.waitForSelector('#discuss-comments form');
        for (const name of ['--accent-fg', '--accent-surface', '--focus-ring']) {
            expect(await getInlineVar(page, name), name).toBe('');
        }
    });

    test('in light mode the accent comes from the brand scale', async ({ page }) => {
        await initWidget(page, { primaryColor: '#7c3aed', darkSelector: 'html.dark' });
        await page.waitForSelector('#discuss-comments form');
        expect(await computed(page, '--accent-fg')).toBe(await getInlineVar(page, '--brand-800'));
        expect(await computed(page, '--focus-ring')).toBe(await getInlineVar(page, '--brand-700'));
    });

    test('in dark mode the accent switches to the light end of the brand scale', async ({ page }) => {
        await initWidget(page, { primaryColor: '#7c3aed', darkSelector: 'html.dark' });
        await page.waitForSelector('#discuss-comments .discuss-comment-body a');
        const lightLink = await page.locator('#discuss-comments .discuss-comment-body a')
            .evaluate(a => getComputedStyle(a).color);

        await page.evaluate(() => document.documentElement.classList.add('dark'));
        await expect.poll(() => computed(page, '--accent-fg')).toBe(await getInlineVar(page, '--brand-300'));
        expect(await computed(page, '--focus-ring')).toBe(await getInlineVar(page, '--brand-300'));

        const darkLink = await page.locator('#discuss-comments .discuss-comment-body a')
            .evaluate(a => getComputedStyle(a).color);
        expect(darkLink).not.toBe(lightLink);
    });
});
