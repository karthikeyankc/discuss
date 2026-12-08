import { test, expect } from '@playwright/test';
import { mockApi, initWidget, sampleComment } from './helpers.js';

// DDS draws squircles, never pills or circles (see Shape in src/design-system/dds.md).
// With round corners, a radius of half the element's height or more makes a pill
// or a circle. Where the browser draws squircles, half the height is a full squircle.
test('badges and avatars are rounded squares, not pills or circles', async ({ page }) => {
    await mockApi(page, { comments: [sampleComment({ is_pinned: 1, is_author: 1 })] });
    await page.goto('/test/fixtures/base.html');
    await initWidget(page);
    await page.waitForSelector('#discuss-comments .discuss-badge-info');

    for (const selector of ['.discuss-badge-info', '.discuss-badge-success', '.discuss-avatar']) {
        const { radius, height, shape } = await page.locator(`#discuss-comments ${selector}`).first().evaluate(el => {
            const style = getComputedStyle(el);
            const r = style.borderTopLeftRadius;
            const h = el.getBoundingClientRect().height;
            const shape = style.getPropertyValue('corner-shape') || 'round';
            return { radius: r.endsWith('%') ? (parseFloat(r) / 100) * h : parseFloat(r), height: h, shape };
        });
        const what = `${selector} has a ${radius}px ${shape} radius at ${height}px tall`;
        expect(radius, what).toBeGreaterThan(0);
        if (shape === 'squircle') expect(radius, what).toBeLessThanOrEqual(height / 2);
        else expect(radius, what).toBeLessThan(height / 2);
    }
});
