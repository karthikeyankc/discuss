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

    // The colour the Post button ends up with: the 600 shade of the brand palette.
    const button = page => page.locator('#discuss-comments form[data-parent="0"] .discuss-btn-primary')
        .evaluate(b => getComputedStyle(b).backgroundColor);
    async function colourFor(page, options, css) {
        await page.goto(BASE);
        if (css) await page.addStyleTag({ content: css });
        await initWidget(page, options);
        await page.waitForSelector('#discuss-comments form');
        return button(page);
    }

    test('a brand colour reaches CSS as --discuss-brand and changes the palette', async ({ page }) => {
        const standard = await colourFor(page, {});
        const pink = await colourFor(page, { primaryColor: '#d5848e' });
        expect(await getInlineVar(page, '--discuss-brand')).toBe('#d5848e');
        expect(pink).not.toBe(standard);
        expect(await getInlineVar(page, '--brand-600'), 'the shades come from CSS, not the inline style').toBe('');
    });

    test('per-widget color takes priority over server config', async ({ page }) => {
        await page.route('**/api/comments/config*', route =>
            route.fulfill({ json: { primary_color: '#1d4ed8', honeypot_question: null } }));
        const both = await colourFor(page, { primaryColor: '#ec4899' });
        const serverOnly = await colourFor(page, {});
        await page.unroute('**/api/comments/config*');
        await mockApi(page);
        const widgetOnly = await colourFor(page, { primaryColor: '#ec4899' });
        expect(both).toBe(widgetOnly);
        expect(serverOnly).not.toBe(widgetOnly);
    });

    test('server config color applies when no per-widget override', async ({ page }) => {
        const standard = await colourFor(page, {});
        await page.route('**/api/comments/config*', route =>
            route.fulfill({ json: { primary_color: '#16a34a', honeypot_question: null } }));
        const green = await colourFor(page, {});
        expect(green).not.toBe(standard);
    });

    test('the same colour in any CSS form gives the same palette', async ({ page }) => {
        const hex = await colourFor(page, { primaryColor: '#d5848e' });
        expect(await colourFor(page, { primaryColor: 'rgb(213, 132, 142)' })).toBe(hex);
        expect(await colourFor(page, { primaryColor: 'var(--brand)' }, ':root { --brand: #d5848e; }')).toBe(hex);
        expect(await colourFor(page, { primaryColor: '--brand' }, ':root { --brand: #d5848e; }')).toBe(hex);
        expect(await colourFor(page, { primaryColor: '#dd5588' })).toBe(await colourFor(page, { primaryColor: '#d58' }));
    });

    test('a page that sets --discuss-brand itself needs no option', async ({ page }) => {
        const option = await colourFor(page, { primaryColor: '#16a34a' });
        expect(await colourFor(page, {}, ':root { --discuss-brand: #16a34a; }')).toBe(option);
        expect(await colourFor(page, { primaryColor: 'var(--discuss-brand)' }, ':root { --discuss-brand: #16a34a; }')).toBe(option);
        expect(await getInlineVar(page, '--discuss-brand'), "the widget doesn't point the variable at itself").toBe('');
    });

    test('CSS variable with light-dark() resolves to the active mode colour', async ({ page }) => {
        const light = await colourFor(page, { primaryColor: '#d5848e' });
        expect(await colourFor(page, { primaryColor: 'var(--brand)' }, ':root { color-scheme: light dark; --brand: light-dark(#d5848e, #2563eb); }')).toBe(light);
    });

    test('a colour CSS cannot read leaves the default palette', async ({ page }) => {
        const standard = await colourFor(page, {});
        expect(await colourFor(page, { primaryColor: 'not-a-color' })).toBe(standard);
        expect(await getInlineVar(page, '--discuss-brand')).toBe('');
    });

    test('whatever the hue, the button keeps the same lightness, so white text stays readable', async ({ page }) => {
        const lightness = [];
        for (const colour of ['#2563eb', '#16a34a', '#0d9488', '#d97706', '#eab308', '#ec4899']) {
            await colourFor(page, { primaryColor: colour });
            lightness.push(await page.locator('#discuss-comments form[data-parent="0"] .discuss-btn-primary').evaluate(b => {
                const probe = document.createElement('div');
                probe.style.color = `oklch(from ${getComputedStyle(b).backgroundColor} l 0 0)`;
                document.body.append(probe);
                const value = getComputedStyle(probe).color;
                probe.remove();
                return value;
            }));
        }
        expect(new Set(lightness).size, lightness.join(' | ')).toBe(1);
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

    test('a CSS variable brand colour follows the dark toggle with no script', async ({ page }) => {
        await page.addStyleTag({ content: ':root { --brand: #d5848e; } html.dark { --brand: #93c5fd; }' });
        await initWidget(page, { primaryColor: 'var(--brand)', darkSelector: 'html.dark' });
        await page.waitForSelector('#discuss-comments form');
        const button = () => page.locator('#discuss-comments form[data-parent="0"] .discuss-btn-primary').evaluate(b => getComputedStyle(b).backgroundColor);
        const light = await button();
        await page.evaluate(() => document.documentElement.classList.add('dark'));
        await expect.poll(button).not.toBe(light);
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

    test('dark colours work on a page that never loads client.css', async ({ page }) => {
        await page.evaluate(() => {
            document.querySelector('link[href$="client.css"]').remove();
            document.documentElement.classList.add('dark');
        });
        await initWidget(page, { darkSelector: 'html.dark' });
        await page.waitForSelector('#discuss-comments form');
        const text = await page.evaluate(() => {
            const el = document.getElementById('discuss-comments');
            el.style.color = 'var(--text-primary)';
            el.style.backgroundColor = 'var(--surface-base)';
            const { color, backgroundColor, colorScheme } = getComputedStyle(el);
            return { color, backgroundColor, colorScheme };
        });
        expect(text).toEqual({ color: 'oklch(0.982 0.004 250)', backgroundColor: 'rgb(17, 24, 39)', colorScheme: 'dark' });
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
        expect(await computed(page, '--accent-fg')).toBe(await computed(page, '--brand-800'));
        expect(await computed(page, '--focus-ring')).toBe(await computed(page, '--brand-700'));
    });

    test('in dark mode the accent switches to the light end of the brand scale', async ({ page }) => {
        await initWidget(page, { primaryColor: '#7c3aed', darkSelector: 'html.dark' });
        await page.waitForSelector('#discuss-comments .discuss-comment-body a');
        const lightLink = await page.locator('#discuss-comments .discuss-comment-body a')
            .evaluate(a => getComputedStyle(a).color);

        await page.evaluate(() => document.documentElement.classList.add('dark'));
        await expect.poll(() => computed(page, '--accent-fg')).toBe(await computed(page, '--brand-300'));
        expect(await computed(page, '--focus-ring')).toBe(await computed(page, '--brand-300'));

        const darkLink = await page.locator('#discuss-comments .discuss-comment-body a')
            .evaluate(a => getComputedStyle(a).color);
        expect(darkLink).not.toBe(lightLink);
    });
});
