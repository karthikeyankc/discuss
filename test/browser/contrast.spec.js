import { test, expect } from '@playwright/test';
import { mockApi, initWidget, sampleComment } from './helpers.js';

// Checks what a reader actually sees: the contrast between text and the
// surface behind it, for the default theme and a few brand colours, in light
// and dark mode. WCAG 2.2 AA asks for 4.5:1 for normal text.
const AA = 4.5;

const BRANDS = [
    { name: 'default', primaryColor: undefined },
    { name: 'violet', primaryColor: '#7c3aed' },
    { name: 'indigo', primaryColor: '#2234bf' },
    { name: 'pink', primaryColor: '#ec4899' },
    // These four failed WCAG AA on the button before the palette moved to OKLCH.
    { name: 'green', primaryColor: '#16a34a' },
    { name: 'teal', primaryColor: '#0d9488' },
    { name: 'amber', primaryColor: '#d97706' },
    { name: 'yellow', primaryColor: '#eab308' },
];

// Contrast ratio between two CSS colours, after the browser converts each one
// to sRGB through a canvas, so oklch(), color-mix(), and named colours all work.
async function contrast(page, fg, bg) {
    return page.evaluate(([fg, bg]) => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const toRgb = (colour) => {
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = '#fff';
            ctx.fillRect(0, 0, 1, 1);
            ctx.fillStyle = colour;
            ctx.fillRect(0, 0, 1, 1);
            return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3));
        };
        const luminance = ([r, g, b]) => {
            const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
            return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
        };
        const [l1, l2] = [luminance(toRgb(fg)), luminance(toRgb(bg))].sort((a, b) => b - a);
        return (l1 + 0.05) / (l2 + 0.05);
    }, [fg, bg]);
}

const surface = page => page.evaluate(() =>
    getComputedStyle(document.getElementById('discuss-comments')).getPropertyValue('--surface-base').trim());
const colourOf = (page, selector, prop = 'color') =>
    page.locator(selector).first().evaluate((el, p) => getComputedStyle(el)[p], prop);

for (const brand of BRANDS) {
    for (const mode of ['light', 'dark']) {
        test(`text is readable with the ${brand.name} brand in ${mode} mode`, async ({ page }) => {
            await mockApi(page, {
                comments: [sampleComment({ content: '<p>Some text with <a href="https://example.com">a link</a>.</p>' })],
            });
            await page.goto('/test/fixtures/base.html');
            await initWidget(page, {
                ...(brand.primaryColor ? { primaryColor: brand.primaryColor } : {}),
                darkSelector: 'html.dark',
            });
            await page.waitForSelector('#discuss-comments .discuss-comment-body a');
            if (mode === 'dark') {
                const before = await surface(page);
                await page.evaluate(() => document.documentElement.classList.add('dark'));
                await expect.poll(() => surface(page)).not.toBe(before);
            }

            const bg = await surface(page);
            const checks = {
                'comment text': await contrast(page, await colourOf(page, '#discuss-comments .discuss-comment-body p'), bg),
                'link in a comment': await contrast(page, await colourOf(page, '#discuss-comments .discuss-comment-body a'), bg),
                'post button label': await contrast(
                    page,
                    await colourOf(page, '#discuss-comments .discuss-btn-primary'),
                    await colourOf(page, '#discuss-comments .discuss-btn-primary', 'backgroundColor'),
                ),
            };
            for (const [what, ratio] of Object.entries(checks)) {
                expect(ratio, `${what}: ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(AA);
            }
        });
    }
}

test('the Pinned and Author badges are readable in dark mode', async ({ page }) => {
    await mockApi(page, { comments: [sampleComment({ is_pinned: 1, is_author: 1 })] });
    await page.goto('/test/fixtures/base.html');
    await initWidget(page, { darkSelector: 'html.dark' });
    await page.waitForSelector('#discuss-comments .discuss-badge-success');
    const before = await surface(page);
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await expect.poll(() => surface(page)).not.toBe(before);

    for (const badge of ['.discuss-badge-info', '.discuss-badge-success']) {
        const selector = `#discuss-comments ${badge}`;
        const ratio = await contrast(page, await colourOf(page, selector), await colourOf(page, selector, 'backgroundColor'));
        expect(ratio, `${badge}: ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(AA);
        // The badge sits on the dark surface, so a light fill would stand out as a bright block.
        const fill = await contrast(page, await colourOf(page, selector, 'backgroundColor'), '#ffffff');
        expect(fill, `${badge} fill against white: ${fill.toFixed(2)}:1`).toBeGreaterThanOrEqual(AA);
    }
});
