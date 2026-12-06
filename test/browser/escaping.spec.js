import { test, expect } from '@playwright/test';
import { mockApi, initWidget, sampleComment as widgetComment } from './helpers.js';
import { gotoAdmin, gotoInbox, sampleComment } from './adminHelpers.js';

// Each payload sets a window flag if the browser ever runs it as markup.
const payload = flag => `<img src=x onerror="window.${flag}=1">`;
const ranFlags = page => page.evaluate(() =>
    Object.keys(window).filter(k => k.startsWith('__xss_')));

test.describe('escaping in the dashboard', () => {
    test('inbox shows commenter name, email, and post URL as text', async ({ page }) => {
        const comment = sampleComment({
            name: payload('__xss_name'),
            email: payload('__xss_email'),
            post_url: `/x">${payload('__xss_url')}`,
        });
        await gotoInbox(page, { comments: [comment] });
        await expect(page.locator('.inbox-item')).toHaveCount(1);
        await expect(page.locator('.inbox-item')).toContainText(payload('__xss_name'));
        expect(await ranFlags(page)).toEqual([]);
    });

    test('View thread passes the post URL through unchanged', async ({ page }) => {
        const postUrl = `/it's "quoted"\\path`;
        await gotoInbox(page, { comments: [sampleComment({ post_url: postUrl })] });
        await page.getByText('View thread →').click();
        await expect.poll(() => page.evaluate(() => app.currentPostUrl)).toBe(postUrl);
    });

    test('posts list shows the post URL as text', async ({ page }) => {
        await gotoAdmin(page);
        await page.route(/\/api\/admin\/domains\/\d+\/posts$/, route => route.fulfill({
            json: { posts: [{ post_url: `/x">${payload('__xss_post')}`, comment_count: 1, last_comment_at: Date.now() }] },
        }));
        await page.evaluate(() => {
            app.currentDomainId = 1;
            app.showSection('posts');
        });
        await expect(page.locator('#posts-section')).toContainText('__xss_post');
        expect(await ranFlags(page)).toEqual([]);
    });

    test('thread view shows commenter name and email as text', async ({ page }) => {
        const comment = sampleComment({
            name: payload('__xss_thread_name'),
            email: payload('__xss_thread_email'),
        });
        await gotoAdmin(page, { comments: [comment] });
        await page.evaluate(() => {
            app.currentDomainId = 1;
            app.selectPost('/blog/post');
        });
        await expect(page.locator('#comments-list')).toContainText(payload('__xss_thread_name'));
        expect(await ranFlags(page)).toEqual([]);
    });
});

test.describe('escaping in the widget', () => {
    test('title, placeholder, and honeypot question are shown as text', async ({ page }) => {
        await mockApi(page, {
            config: { honeypot_question: `"><img src=x onerror="window.__xss_honeypot=1">` },
            comments: [widgetComment({ name: payload('__xss_widget_name') })],
        });
        await page.goto('/test/fixtures/base.html');
        await initWidget(page, {
            title: payload('__xss_title'),
            placeholder: `"><img src=x onerror="window.__xss_placeholder=1">`,
        });
        await expect(page.locator('#discuss-comments h3')).toHaveText(payload('__xss_title'));
        await expect(page.locator('#discuss-comments')).toContainText(payload('__xss_widget_name'));
        expect(await ranFlags(page)).toEqual([]);
    });
});
