import { test, expect } from '@playwright/test';
import {
    mockAdminApi,
    gotoAdmin,
    gotoAdminLogin,
    gotoSettings,
    gotoInbox,
    DOMAIN,
    STATS,
    sampleComment,
} from './adminHelpers.js';

// ------------------------------------------------------------------
// Auth
// ------------------------------------------------------------------

test.describe('auth', () => {
    test('shows login form when not authenticated', async ({ page }) => {
        await gotoAdminLogin(page);
        await expect(page.locator('#login-section')).toBeVisible();
        await expect(page.locator('#app-shell')).toHaveClass(/hidden/);
    });

    test('failed login shows error toast', async ({ page }) => {
        await gotoAdminLogin(page);
        await page.fill('#login-username', 'admin');
        await page.fill('#login-password', 'wrong');
        await page.click('#login-form [type="submit"]');
        await expect(page.locator('.toast-error')).toContainText('Invalid username or password.');
    });

    test('successful login transitions to overview', async ({ page }) => {
        // Start unauthenticated, then make /domains return ok after login
        await mockAdminApi(page, { authenticated: false });
        await page.route('**/api/admin/login', route =>
            route.fulfill({ json: { username: 'admin' } })
        );
        // After login, domains must return something for the redirect to work
        let loginDone = false;
        await page.route('**/api/admin/domains', async route => {
            if (route.request().method() !== 'GET') return route.continue();
            if (loginDone) return route.fulfill({ json: [DOMAIN] });
            return route.fulfill({ status: 401 });
        });

        await page.goto('/admin');
        await page.waitForSelector('#login-section:not(.hidden)');

        loginDone = true;
        await page.fill('#login-username', 'admin');
        await page.fill('#login-password', 'correct');
        await page.click('#login-form [type="submit"]');

        await expect(page.locator('#overview-section')).not.toHaveClass(/hidden/, { timeout: 5000 });
    });

    test('logout returns to login screen', async ({ page }) => {
        await gotoAdmin(page);
        await page.evaluate(() => app.logout());
        await expect(page.locator('#login-section')).not.toHaveClass(/hidden/, { timeout: 3000 });
    });
});

// ------------------------------------------------------------------
// Overview
// ------------------------------------------------------------------

test.describe('overview', () => {
    test('displays stats from the API', async ({ page }) => {
        await gotoAdmin(page, { stats: STATS });
        await expect(page.locator('#stat-total')).toHaveText(String(STATS.total_comments));
        await expect(page.locator('#stat-pending')).toHaveText(String(STATS.pending_comments));
        await expect(page.locator('#stat-approved')).toHaveText(String(STATS.approved_comments));
        await expect(page.locator('#stat-domains')).toHaveText(String(STATS.domain_count));
    });

    test('shows pending CTA when there are pending comments', async ({ page }) => {
        await gotoAdmin(page, { stats: { ...STATS, pending_comments: 5 } });
        await expect(page.locator('#overview-cta')).not.toHaveClass(/hidden/);
        await expect(page.locator('#overview-cta-text')).toContainText('5 comments pending');
    });

    test('hides pending CTA when no comments are pending', async ({ page }) => {
        await gotoAdmin(page, { stats: { ...STATS, pending_comments: 0 } });
        await expect(page.locator('#overview-cta')).toHaveClass(/hidden/);
    });
});

// ------------------------------------------------------------------
// Inbox
// ------------------------------------------------------------------

test.describe('inbox', () => {
    test('renders comment list', async ({ page }) => {
        const comment = sampleComment({ name: 'Bob', content: '<p>Hello world.</p>' });
        await gotoInbox(page, { comments: [comment] });
        await expect(page.locator('.inbox-item')).toHaveCount(1);
        await expect(page.locator('.inbox-item')).toContainText('Bob');
    });

    test('approve button sends PATCH and shows success toast', async ({ page }) => {
        let approveUrl = null;
        await gotoInbox(page, { comments: [sampleComment({ id: 7, is_approved: false })] });
        await page.route(/\/api\/admin\/comments\/7\/approve$/, route => {
            approveUrl = route.request().url();
            return route.fulfill({ status: 200 });
        });
        await page.waitForSelector('.inbox-item');

        await page.evaluate(() => app.inboxSetApproval(7, true));
        await expect.poll(() => approveUrl).toContain('/comments/7/approve');
        await expect(page.locator('.toast-success')).toContainText('Comment approved.');
    });

    test('delete shows confirm dialog and sends DELETE on confirm', async ({ page }) => {
        let deleted = false;
        await gotoInbox(page, { comments: [sampleComment({ id: 5 })] });

        // After delete, inboxDeleteOne calls loadInbox() — make that re-fetch return empty
        // so we can assert the item is removed from the UI.
        await page.route(/\/api\/admin\/comments(\?.*)?$/, route =>
            route.fulfill({ json: [] })
        );
        await page.route(/\/api\/admin\/comments\/5$/, route => {
            if (route.request().method() === 'DELETE') deleted = true;
            return route.fulfill({ status: 200 });
        });

        // Fire without awaiting — inboxDeleteOne waits for the modal click; awaiting
        // here would deadlock the test.
        page.evaluate(() => { void app.inboxDeleteOne(5); });
        await expect(page.locator('#confirm-modal')).toBeVisible({ timeout: 3000 });
        await page.click('#confirm-modal-ok');
        await expect.poll(() => deleted).toBe(true);
        await expect(page.locator('.toast-success')).toContainText('Comment deleted.');
        await expect(page.locator('.inbox-item')).toHaveCount(0);
    });

    test('cancel delete does not send DELETE', async ({ page }) => {
        let deleted = false;
        await gotoInbox(page, { comments: [sampleComment({ id: 5 })] });
        await page.route(/\/api\/admin\/comments\/5$/, route => {
            if (route.request().method() === 'DELETE') deleted = true;
            return route.fulfill({ status: 200 });
        });

        page.evaluate(() => { void app.inboxDeleteOne(5); });
        await expect(page.locator('#confirm-modal')).toBeVisible({ timeout: 3000 });
        await page.click('#confirm-modal-cancel');
        await expect(page.locator('#confirm-modal')).toBeHidden();
        expect(deleted).toBe(false);
    });

    test('pin button sends PATCH with is_pinned 1 for unpinned comment', async ({ page }) => {
        let pinBody = null;
        await gotoInbox(page, { comments: [sampleComment({ id: 3, is_pinned: false })] });
        await page.route(/\/api\/admin\/comments\/3\/pin$/, route => {
            pinBody = JSON.parse(route.request().postData() || '{}');
            return route.fulfill({ status: 200 });
        });

        await page.evaluate(() => app.inboxTogglePin(3, false));
        await expect.poll(() => pinBody?.is_pinned).toBe(1);
    });

    test('unpin sends PATCH with is_pinned 0 for pinned comment', async ({ page }) => {
        let pinBody = null;
        await gotoInbox(page, { comments: [sampleComment({ id: 3, is_pinned: true })] });
        await page.route(/\/api\/admin\/comments\/3\/pin$/, route => {
            pinBody = JSON.parse(route.request().postData() || '{}');
            return route.fulfill({ status: 200 });
        });

        await page.evaluate(() => app.inboxTogglePin(3, true));
        await expect.poll(() => pinBody?.is_pinned).toBe(0);
    });

    test('edit form toggle shows and hides the inline edit panel', async ({ page }) => {
        await gotoInbox(page, { comments: [sampleComment({ id: 1 })] });
        await page.waitForSelector('.inbox-item');

        await page.evaluate(() => app.inboxToggleEdit(1));
        await expect(page.locator('#inbox-edit-form-1')).toBeVisible();

        await page.evaluate(() => app.inboxToggleEdit(1));
        await expect(page.locator('#inbox-edit-form-1')).toBeHidden();
    });

    test('save edit sends PATCH with updated name, email, content', async ({ page }) => {
        let patchBody = null;
        await gotoInbox(page, {
            comments: [sampleComment({ id: 1 })],
            onCommentPatch: (_, body) => { patchBody = body; },
        });
        await page.waitForSelector('.inbox-item');

        await page.evaluate(() => app.inboxToggleEdit(1));
        await page.fill('#inbox-edit-name-1', 'Edited Name');
        await page.fill('#inbox-edit-email-1', 'edited@example.com');
        await page.fill('#inbox-edit-content-1', 'Edited content');
        await page.evaluate(() => app.inboxSaveEdit(1));

        await expect(page.locator('.toast')).toBeVisible();
        expect(patchBody?.name).toBe('Edited Name');
        expect(patchBody?.email).toBe('edited@example.com');
        expect(patchBody?.content).toBe('Edited content');
    });

    test('bulk approve sends approve PATCH for all selected comments', async ({ page }) => {
        const approved = [];
        await gotoInbox(page, {
            comments: [sampleComment({ id: 1 }), sampleComment({ id: 2, name: 'Bob' })],
        });
        await page.route(/\/api\/admin\/comments\/(\d+)\/approve$/, route => {
            const id = route.request().url().match(/\/comments\/(\d+)/)?.[1];
            approved.push(id);
            return route.fulfill({ status: 200 });
        });

        page.evaluate(() => {
            app.selectedComments = new Set([1, 2]);
            void app.handleBulkAction('approve');
        });
        await expect(page.locator('#confirm-modal')).toBeVisible({ timeout: 3000 });
        await page.click('#confirm-modal-ok');
        await expect.poll(() => approved.length).toBe(2);
        expect(approved.sort()).toEqual(['1', '2'].sort());
    });

    test('bulk delete sends DELETE for all selected comments', async ({ page }) => {
        const deleted = [];
        await gotoInbox(page, {
            comments: [sampleComment({ id: 1 }), sampleComment({ id: 2, name: 'Bob' })],
        });
        await page.route(/\/api\/admin\/comments\/(\d+)$/, route => {
            if (route.request().method() === 'DELETE') {
                const id = route.request().url().match(/\/comments\/(\d+)/)?.[1];
                deleted.push(id);
            }
            return route.fulfill({ status: 200 });
        });

        page.evaluate(() => {
            app.selectedComments = new Set([1, 2]);
            void app.handleBulkAction('delete');
        });
        await expect(page.locator('#confirm-modal')).toBeVisible({ timeout: 3000 });
        await page.click('#confirm-modal-ok');
        await expect.poll(() => deleted.length).toBe(2);
        expect(deleted.sort()).toEqual(['1', '2'].sort());
    });

    test('a spam comment shows why it was flagged, and Not spam approves it', async ({ page }) => {
        let approveBody = null;
        await gotoInbox(page, { comments: [sampleComment({ id: 8, is_approved: 0, is_spam: 1, moderation_reason: 'Akismet flagged this as spam' })] });
        await page.route(/\/api\/admin\/comments\/8\/approve$/, route => {
            approveBody = JSON.parse(route.request().postData());
            return route.fulfill({ status: 200 });
        });
        const item = page.locator('.inbox-item');
        await expect(item).toContainText('Spam');
        await expect(item).toContainText('Akismet flagged this as spam');
        await expect(item.getByRole('button', { name: 'Spam', exact: true })).toHaveCount(0);

        await item.getByRole('button', { name: 'Not spam' }).click();
        await expect.poll(() => approveBody).toEqual({ is_approved: 1 });
    });

    test('the Spam button marks a comment as spam', async ({ page }) => {
        let spamBody = null;
        await gotoInbox(page, { comments: [sampleComment({ id: 9, is_approved: 1 })] });
        await page.route(/\/api\/admin\/comments\/9\/spam$/, route => {
            spamBody = JSON.parse(route.request().postData());
            return route.fulfill({ json: { message: 'Marked as spam' } });
        });
        await page.locator('.inbox-item').getByRole('button', { name: 'Spam', exact: true }).click();
        await expect.poll(() => spamBody).toEqual({ is_spam: 1 });
        await expect(page.locator('.toast-success')).toContainText('Marked as spam.');
    });

    test('the Spam tab fetches comments with status=spam', async ({ page }) => {
        let lastStatus = null;
        await gotoInbox(page);
        await page.route(/\/api\/admin\/comments[?]/, route => {
            lastStatus = new URL(route.request().url()).searchParams.get('status');
            return route.fulfill({ json: [] });
        });
        await page.click('[data-status="spam"]');
        await expect.poll(() => lastStatus, { timeout: 3000 }).toBe('spam');
        await expect(page.getByText('No spam')).toBeVisible();
    });

    test('switching to Pending tab fetches comments with status=pending', async ({ page }) => {
        let lastStatus = null;
        await gotoInbox(page);
        await page.route(/\/api\/admin\/comments[?]/, route => {
            const url = new URL(route.request().url());
            lastStatus = url.searchParams.get('status');
            return route.fulfill({ json: [] });
        });

        await page.click('[data-status="pending"]');
        await expect.poll(() => lastStatus, { timeout: 3000 }).toBe('pending');
        await expect(page.locator('[data-status="pending"]')).toHaveClass(/active/);
    });
});

// ------------------------------------------------------------------
// Domain settings — color
// ------------------------------------------------------------------

test.describe('settings — color', () => {
    test('loads saved primary_color into both inputs', async ({ page }) => {
        await gotoSettings(page, { domain: { ...DOMAIN, primary_color: '#d5848e' } });
        await page.evaluate(() => app.switchSettingsTab('appearance'));
        await expect(page.locator('#settings-color-hex')).toHaveValue('#d5848e');
        await expect(page.locator('#settings-color-picker')).toHaveValue('#d5848e');
    });

    test('typing in color picker syncs the hex field', async ({ page }) => {
        await gotoSettings(page);
        await page.evaluate(() => {
            app.switchSettingsTab('appearance');
            app.onColorPickerInput('#ff0000');
        });
        await expect(page.locator('#settings-color-hex')).toHaveValue('#ff0000');
    });

    test('hex input without # normalises the field value', async ({ page }) => {
        await gotoSettings(page);
        await page.evaluate(() => app.switchSettingsTab('appearance'));
        await page.fill('#settings-color-hex', '2563eb');
        await page.dispatchEvent('#settings-color-hex', 'input');
        await expect(page.locator('#settings-color-hex')).toHaveValue('#2563eb');
    });

    test('hex input with # leaves the field value unchanged', async ({ page }) => {
        await gotoSettings(page);
        await page.evaluate(() => app.switchSettingsTab('appearance'));
        await page.fill('#settings-color-hex', '#2563eb');
        await page.dispatchEvent('#settings-color-hex', 'input');
        await expect(page.locator('#settings-color-hex')).toHaveValue('#2563eb');
    });

    test('hold every comment for review loads and saves', async ({ page }) => {
        let patchBody = null;
        await gotoSettings(page, { domain: { ...DOMAIN, hold_for_review: 1 }, onPatch: body => { patchBody = body; } });
        await page.evaluate(() => app.switchSettingsTab('spam'));
        const box = page.getByLabel('Hold every comment for review');
        await expect(box).toBeChecked();
        await box.uncheck();
        await page.click('#settings-form [type="submit"]');
        await expect(page.locator('.toast')).toBeVisible();
        expect(patchBody?.hold_for_review).toBe(false);
    });

    test('hex without # is saved with # prepended', async ({ page }) => {
        let patchBody = null;
        await gotoSettings(page, { onPatch: body => { patchBody = body; } });
        await page.evaluate(() => app.switchSettingsTab('appearance'));

        await page.fill('#settings-color-hex', 'd5848e');
        await page.dispatchEvent('#settings-color-hex', 'input');
        await page.click('#settings-form [type="submit"]');

        await expect(page.locator('.toast')).toBeVisible();
        expect(patchBody?.primary_color).toBe('#d5848e');
    });

    test('valid hex with # saves primary_color correctly', async ({ page }) => {
        let patchBody = null;
        await gotoSettings(page, { onPatch: body => { patchBody = body; } });
        await page.evaluate(() => app.switchSettingsTab('appearance'));

        await page.fill('#settings-color-hex', '#ff5733');
        await page.dispatchEvent('#settings-color-hex', 'input');
        await page.click('#settings-form [type="submit"]');

        await expect(page.locator('.toast')).toBeVisible();
        expect(patchBody?.primary_color).toBe('#ff5733');
    });

    test('invalid hex sends null as primary_color', async ({ page }) => {
        let patchBody = null;
        await gotoSettings(page, { onPatch: body => { patchBody = body; } });

        // Bypass the input handler to set an invalid raw value
        await page.evaluate(() => {
            document.getElementById('settings-color-hex').value = 'notacolor';
        });
        await page.click('#settings-form [type="submit"]');

        await expect(page.locator('.toast')).toBeVisible();
        expect(patchBody?.primary_color).toBeNull();
    });

    test('color preview updates when hex is typed', async ({ page }) => {
        await gotoSettings(page);
        await page.evaluate(() => app.switchSettingsTab('appearance'));
        await page.fill('#settings-color-hex', '#ff0000');
        await page.dispatchEvent('#settings-color-hex', 'input');
        const bg = await page.evaluate(() =>
            document.getElementById('settings-color-preview').style.background
        );
        expect(bg).toBe('rgb(255, 0, 0)');
    });

    test('a11y indicators appear after valid hex is entered', async ({ page }) => {
        await gotoSettings(page);
        await page.evaluate(() => app.switchSettingsTab('appearance'));
        await page.fill('#settings-color-hex', '#000000');
        await page.dispatchEvent('#settings-color-hex', 'input');
        await expect(page.locator('#settings-a11y')).not.toHaveCSS('display', 'none');
    });
});

// ------------------------------------------------------------------
// Domain settings — general fields
// ------------------------------------------------------------------

test.describe('settings — general', () => {
    test('loads domain name and site name into form', async ({ page }) => {
        await gotoSettings(page, {
            domain: { ...DOMAIN, domain: 'mysite.com', site_name: 'My Site' },
        });
        await expect(page.locator('#settings-domain')).toHaveValue('mysite.com');
        await expect(page.locator('#settings-site-name')).toHaveValue('My Site');
    });

    test('save sends updated site name in PATCH body', async ({ page }) => {
        let patchBody = null;
        await gotoSettings(page, { onPatch: body => { patchBody = body; } });

        await page.fill('#settings-site-name', 'Updated Name');
        await page.click('#settings-form [type="submit"]');

        await expect(page.locator('.toast')).toBeVisible();
        expect(patchBody?.site_name).toBe('Updated Name');
    });

    test('save sends honeypot_question in PATCH body', async ({ page }) => {
        let patchBody = null;
        await gotoSettings(page, { onPatch: body => { patchBody = body; } });
        await page.evaluate(() => app.switchSettingsTab('spam'));

        await page.fill('#settings-hq', 'What is 2 + 2?');
        await page.click('#settings-form [type="submit"]');

        await expect(page.locator('.toast')).toBeVisible();
        expect(patchBody?.honeypot_question).toBe('What is 2 + 2?');
    });

    test('save sends allowed_origins in PATCH body', async ({ page }) => {
        let patchBody = null;
        await gotoSettings(page, { onPatch: body => { patchBody = body; } });

        await page.fill('#settings-allowed-origins', 'http://localhost:3000');
        await page.click('#settings-form [type="submit"]');

        await expect(page.locator('.toast')).toBeVisible();
        expect(patchBody?.allowed_origins).toBe('http://localhost:3000');
    });

    test('shows success toast on save', async ({ page }) => {
        await gotoSettings(page);
        await page.click('#settings-form [type="submit"]');
        await expect(page.locator('.toast-success')).toBeVisible();
    });
});

// ------------------------------------------------------------------
// Domain list
// ------------------------------------------------------------------

test.describe('domains', () => {
    test('renders domain list', async ({ page }) => {
        await gotoAdmin(page, {
            domain: { ...DOMAIN, domain: 'myblog.com', site_name: 'My Blog' },
        });
        await page.evaluate(() => app.showSection('domains'));
        await page.waitForSelector('#domains-section:not(.hidden)');
        await expect(page.locator('#domains-tbody')).toContainText('myblog.com');
    });

    test('add domain form submits with domain and site_name', async ({ page }) => {
        let posted = null;
        await mockAdminApi(page);
        await page.route('**/api/admin/domains', async route => {
            if (route.request().method() === 'POST') {
                posted = JSON.parse(route.request().postData() || '{}');
                return route.fulfill({ status: 201, json: { id: 99, ...posted } });
            }
            return route.fulfill({ json: [DOMAIN] });
        });

        await page.goto('/admin');
        await page.waitForSelector('#overview-section:not(.hidden)');
        await page.evaluate(() => app.showSection('domains'));
        await page.waitForSelector('#domains-section:not(.hidden)');

        // Reveal the add-domain panel before filling the form
        await page.evaluate(() => app.showAddDomainForm());
        await page.fill('#domain-name', 'newsite.com');
        await page.fill('#domain-site-name', 'New Site');
        await page.click('#add-domain-form [type="submit"]');

        await expect(page.locator('.toast')).toBeVisible();
        expect(posted?.domain).toBe('newsite.com');
        expect(posted?.site_name).toBe('New Site');
    });

    test('settings button navigates to settings section for that domain', async ({ page }) => {
        await gotoAdmin(page);
        await page.evaluate(() => app.showSection('domains'));
        await page.waitForSelector('#domains-section:not(.hidden)');

        await page.evaluate(() => {
            app.currentDomainId = 1;
            app.showSection('settings');
        });
        await page.waitForSelector('#settings-section:not(.hidden)');
        await expect(page.locator('#settings-section')).not.toHaveClass(/hidden/);
    });
});

// ------------------------------------------------------------------
// Search
// ------------------------------------------------------------------

test.describe('search', () => {
    test('search returns and renders results', async ({ page }) => {
        const result = sampleComment({ id: 10, name: 'SearchResult', content: '<p>Found it.</p>' });
        await gotoInbox(page);
        await page.route(/\/api\/admin\/search[?]/, route =>
            route.fulfill({ json: [result] })
        );

        await page.fill('#inbox-search', 'SearchResult');
        await expect(page.locator('.inbox-item')).toContainText('SearchResult', { timeout: 2000 });
    });

    test('search with no results shows empty state', async ({ page }) => {
        await gotoInbox(page);
        await page.route(/\/api\/admin\/search[?]/, route =>
            route.fulfill({ json: [] })
        );

        await page.fill('#inbox-search', 'noresults');
        await expect(page.locator('#inbox-list')).toContainText('No results for', { timeout: 2000 });
    });

    test('short query (<2 chars) does not trigger a search request', async ({ page }) => {
        await gotoInbox(page);

        // Resolve true if a search request fires within 500 ms, false if it times out.
        const searchFired = page.waitForRequest(/\/api\/admin\/search[?]/, { timeout: 500 })
            .then(() => true)
            .catch(() => false);

        await page.fill('#inbox-search', 'a');
        expect(await searchFired).toBe(false);
    });

    test('search API failure shows error message', async ({ page }) => {
        await gotoInbox(page);
        await page.route(/\/api\/admin\/search[?]/, route =>
            route.fulfill({ status: 500 })
        );

        await page.fill('#inbox-search', 'brokenquery');
        await expect(page.locator('#inbox-list')).toContainText('Search failed', { timeout: 2000 });
    });
});

test.describe('import settings', () => {
    const SUMMARY = { format: 'disqus', found: 6, imported: 3, pending: 0, alreadyImported: 0, threads: 1, replies: 2, movedUp: 1, skipped: { deleted: 2, spam: 1 } };

    test('checks a file first, then imports it', async ({ page }) => {
        const requests = [];
        await gotoSettings(page);
        await page.route(/\/api\/admin\/domains\/\d+\/import/, route => {
            const url = new URL(route.request().url());
            requests.push({ write: url.searchParams.get('write'), author: url.searchParams.get('author_email'), type: route.request().headers()['content-type'] });
            route.fulfill({ json: SUMMARY });
        });
        await page.getByRole('tab', { name: 'Import' }).click();
        await expect(page.getByRole('button', { name: 'Save Changes' })).toBeHidden();

        await page.locator('#import-file').setInputFiles({ name: 'disqus.xml', mimeType: 'application/xml', buffer: Buffer.from('<disqus xmlns="http://disqus.com"/>') });
        await page.getByLabel(/Your email in the old system/).fill('me@example.com');
        await page.getByRole('button', { name: 'Check file' }).click();

        await expect(page.getByRole('status')).toContainText('Ready to import 3 comments on 1 page, 2 of them replies.');
        await expect(page.getByRole('status')).toContainText('Leaving out 1 spam comment.');
        expect(requests[0]).toEqual({ write: '0', author: 'me@example.com', type: 'application/xml' });

        await page.getByRole('button', { name: 'Import 3 comments' }).click();
        await expect(page.getByRole('status')).toContainText('Imported 3 comments');
        await expect(page.getByRole('status')).toContainText('Left out 2 deleted comments.');
        expect(requests[1].write).toBe('1');
        await expect(page.getByRole('button', { name: 'Import 3 comments' })).toBeHidden();
    });

    test('says plainly when the server refuses a file for its size', async ({ page }) => {
        await gotoSettings(page);
        await page.route(/\/api\/admin\/domains\/\d+\/import/, route => route.fulfill({ status: 413, body: 'Too large' }));
        await page.getByRole('tab', { name: 'Import' }).click();
        await page.locator('#import-file').setInputFiles({ name: 'big.xml', mimeType: 'application/xml', buffer: Buffer.from('<x/>') });
        await page.getByRole('button', { name: 'Check file' }).click();
        await expect(page.getByRole('status')).toContainText('too big for your server');
        await expect(page.getByRole('button', { name: /^Import \d/ })).toBeHidden();
    });
});

test.describe('plugin settings', () => {
    const PLUGINS = [
        { name: 'math', title: 'Math', version: '1.0.0', description: 'TeX math in comments.', author: { name: 'Libbum', url: 'https://example.com/libbum' },
          homepage: 'https://example.com/math', icon: null, stage: 'beta', official: true, hooks: ['renderMath'], installed: false, enabled: false, needsSetup: false, error: null,
          settings: [{ key: 'delimiters', label: 'Delimiters', type: 'select', section: 'Syntax', options: ['dollars', 'brackets'], value: 'dollars' }] },
        { name: 'broken', title: 'broken', version: '0.1.0', description: 'A plugin that failed to load.', author: null, homepage: null, icon: null,
          official: false, hooks: [], installed: false, enabled: false, needsSetup: false, error: 'declares "renderMath" but doesn\'t export it', settings: [] },
    ];
    const installed = PLUGINS.map(p => p.name === 'math' ? { ...p, installed: true, enabled: true } : p);

    test('lists plugins with their author, badges, and help link, and a broken one cannot be installed', async ({ page }) => {
        await gotoSettings(page);
        await page.route(/\/api\/admin\/domains\/\d+\/plugins$/, route => route.fulfill({ json: { plugins: PLUGINS } }));
        await page.getByRole('tab', { name: 'Plugins' }).click();
        await expect(page.getByRole('button', { name: 'Save Changes' })).toBeHidden();
        await expect(page).toHaveURL(/\/admin\/domains\/1\/settings\/plugins$/);

        const math = page.getByRole('article', { name: 'Math' });
        await expect(math.getByText('Official')).toBeVisible();
        await expect(math.getByRole('link', { name: 'Libbum' })).toHaveAttribute('href', 'https://example.com/libbum');
        await expect(math.getByRole('link', { name: 'Help ↗' })).toHaveAttribute('href', 'https://example.com/math');

        const broken = page.getByRole('article', { name: 'broken' });
        await expect(broken.getByText('Community')).toBeVisible();
        await expect(math.getByText('Beta')).toBeVisible();
        await expect(broken.getByText('declares "renderMath" but doesn\'t export it')).toBeVisible();
        await expect(broken.getByRole('button', { name: 'Install' })).toBeDisabled();
    });

    test('installing opens the plugin page, where settings are grouped by section and saved', async ({ page }) => {
        let put = null;
        let installedYet = false;
        await gotoSettings(page);
        await page.route(/\/api\/admin\/domains\/\d+\/plugins$/, route => route.fulfill({ json: { plugins: installedYet ? installed : PLUGINS } }));
        await page.route(/\/api\/admin\/domains\/\d+\/plugins\/math$/, route => {
            const method = route.request().method();
            if (method === 'POST') {
                installedYet = true;
                return route.fulfill({ json: { plugins: installed, rerendering: true } });
            }
            put = route.request().postDataJSON();
            route.fulfill({ json: { plugins: installed, rerendering: true } });
        });
        await page.getByRole('tab', { name: 'Plugins' }).click();
        await page.getByRole('article', { name: 'Math' }).getByRole('button', { name: 'Install' }).click();

        await expect(page).toHaveURL(/\/settings\/plugins\/math$/);
        await expect(page.getByRole('heading', { name: 'Math' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Syntax' })).toBeVisible();
        await page.getByLabel('Delimiters').selectOption('brackets');
        await page.getByRole('button', { name: 'Save', exact: true }).click();
        await expect(page.getByText(/being re-rendered with Math/).last()).toBeVisible();
        expect(put).toEqual({ enabled: true, settings: { delimiters: 'brackets' } });

        await page.getByText('On for this site').click();
        await expect(page.getByLabel('On for this site')).not.toBeChecked();
        await page.getByRole('button', { name: 'Save', exact: true }).click();
        await expect(page.getByText(/being re-rendered without Math/).last()).toBeVisible();
        expect(put.enabled).toBe(false);

        await page.reload();
        await expect(page.getByRole('heading', { name: 'Math' })).toBeVisible();
        await expect(page).toHaveURL(/\/settings\/plugins\/math$/);
    });

    test('a saved key shows as dots, is kept on save, and can be replaced', async ({ page }) => {
        const bodies = [];
        const spam = { name: 'spamcheck', title: 'Spam Check', version: '1.0.0', description: 'Checks comments.', author: null, homepage: null, icon: null, stage: null,
            official: true, hooks: ['beforeSave'], installed: true, enabled: true, needsSetup: false, error: null,
            settings: [{ key: 'apiKey', label: 'API key', type: 'secret', required: true, isSet: true }] };
        await gotoSettings(page);
        await page.route(/\/api\/admin\/domains\/\d+\/plugins$/, route => route.fulfill({ json: { plugins: [spam] } }));
        await page.route(/\/api\/admin\/domains\/\d+\/plugins\/spamcheck$/, route => {
            bodies.push(route.request().postDataJSON());
            route.fulfill({ json: { plugins: [spam], rerendering: false } });
        });
        await page.getByRole('tab', { name: 'Plugins' }).click();
        await page.getByRole('article', { name: 'Spam Check' }).getByRole('button', { name: 'Settings' }).click();

        const key = page.locator('#plugin-page').getByLabel(/^API key/);
        await expect(key).toBeDisabled();
        await expect(key).not.toHaveValue('');
        await page.getByRole('button', { name: 'Save', exact: true }).click();
        await expect.poll(() => bodies.length).toBe(1);
        expect(bodies[0].settings).toEqual({});

        await page.getByRole('button', { name: 'Replace' }).click();
        await expect(key).toBeEnabled();
        await expect(key).toHaveValue('');
        await key.fill('new-key');
        await page.getByRole('button', { name: 'Save', exact: true }).click();
        await expect.poll(() => bodies.length).toBe(2);
        expect(bodies[1].settings).toEqual({ apiKey: 'new-key' });
    });

    test('uninstalling asks first, then sends DELETE and returns to the list', async ({ page }) => {
        let deleted = false;
        await gotoSettings(page);
        await page.route(/\/api\/admin\/domains\/\d+\/plugins$/, route => route.fulfill({ json: { plugins: installed } }));
        await page.route(/\/api\/admin\/domains\/\d+\/plugins\/math$/, route => {
            deleted = route.request().method() === 'DELETE';
            route.fulfill({ json: { plugins: PLUGINS, rerendering: false } });
        });
        await page.getByRole('tab', { name: 'Plugins' }).click();
        await page.getByRole('article', { name: 'Math' }).getByRole('button', { name: 'Settings' }).click();
        await page.getByRole('button', { name: 'Uninstall' }).click();
        await page.click('#confirm-modal-ok');
        await expect.poll(() => deleted).toBe(true);
        await expect(page).toHaveURL(/\/settings\/plugins$/);
        await expect(page.getByRole('article', { name: 'Math' }).getByRole('button', { name: 'Install' })).toBeVisible();
    });
});

// ------------------------------------------------------------------
// Thread view and dashboard safety
// ------------------------------------------------------------------

async function openThread(page, comments) {
    await gotoAdmin(page, { comments });
    await page.evaluate(() => {
        app.currentDomainId = 1;
        app.selectPost('/blog/post');
    });
    await expect(page.locator('#comments-list .discuss-action-btn').first()).toBeVisible();
}

test.describe('thread view', () => {
    test.use({ timezoneId: 'Asia/Kolkata' });

    test('saving an edit leaves the date alone unless the moderator changed it', async ({ page }) => {
        const created = Date.UTC(2026, 11, 1, 10, 30);
        let body = null;
        await openThread(page, [sampleComment({ id: 3, created_at: created })]);
        await page.route(/\/api\/admin\/comments\/3$/, route => {
            body = route.request().postDataJSON();
            route.fulfill({ json: { content: '<p>Edited</p>', avatar: null } });
        });
        await page.evaluate(() => window.DiscussWidgetInstance.toggleEditForm(3));
        await expect(page.locator('#discuss-edit-date-3')).toHaveValue('2026-12-01T16:00');
        await page.locator('#discuss-edit-content-3').fill('Edited');
        await page.evaluate(() => window.DiscussWidgetInstance.saveEdit(3));
        await expect.poll(() => body).not.toBeNull();
        expect(body.created_at).toBeNull();

        body = null;
        await expect(page.locator('#discuss-edit-form-3')).toBeHidden();
        await page.evaluate(() => window.DiscussWidgetInstance.toggleEditForm(3));
        await page.locator('#discuss-edit-date-3').fill('2026-12-02T09:15');
        await page.evaluate(() => window.DiscussWidgetInstance.saveEdit(3));
        await expect.poll(() => body).not.toBeNull();
        expect(body.created_at).toBe(Date.UTC(2026, 11, 2, 3, 45));
    });

    test('a saved edit shows on the page and closes the form', async ({ page }) => {
        await openThread(page, [sampleComment({ id: 3, created_at: Date.UTC(2026, 11, 1, 10, 30) })]);
        await page.route(/\/api\/admin\/comments\/3$/, route =>
            route.fulfill({ json: { content: '<p>Edited</p>', avatar: null } }));
        await page.locator('#comment-3').getByRole('button', { name: 'Edit' }).click();
        await page.locator('#discuss-edit-date-3').fill('2026-12-02T09:15');
        await page.locator('#discuss-edit-content-3').fill('Edited');
        await page.locator('#comment-3').getByRole('button', { name: 'Save' }).click();

        await expect(page.getByText('Comment updated.')).toBeVisible();
        await expect(page.locator('#discuss-edit-form-3')).toBeHidden();
        await expect(page.locator('#comment-3 .discuss-comment-body')).toHaveText('Edited');
        await expect(page.locator('#comment-3 .discuss-comment-date')).toHaveText('Dec 2, 2026');
    });

    test("approving comment 1 doesn't rewire comment 12's button", async ({ page }) => {
        const approved = [];
        await openThread(page, [sampleComment({ id: 12, is_approved: 0, name: 'Twelve' }), sampleComment({ id: 1, is_approved: 0, name: 'One' })]);
        await page.route(/\/api\/admin\/comments\/\d+\/approve$/, route => {
            approved.push(route.request().url().match(/comments\/(\d+)/)[1]);
            route.fulfill({ status: 200, json: {} });
        });
        await page.evaluate(() => window.DiscussWidgetInstance.toggleApprove(1, 0));
        await expect.poll(() => approved).toEqual(['1']);
        await page.locator('#comment-12 .discuss-action-btn', { hasText: 'Approve' }).first().click();
        await expect.poll(() => approved).toEqual(['1', '12']);
    });
});

test.describe('dashboard safety', () => {
    test('a toast shows markup as text', async ({ page }) => {
        await gotoAdmin(page);
        await page.evaluate(() => app.showToast('<img src=x onerror="window.__toast=1">', 'error'));
        await expect(page.locator('.toast').last()).toContainText('<img src=x');
        expect(await page.evaluate(() => window.__toast)).toBeUndefined();
    });

    test('a blocked word with quotes and markup is shown as text and can be removed', async ({ page }) => {
        const word = `it's "<b>bold</b>"`;
        await gotoSettings(page, { domain: { ...DOMAIN, blocked_words: JSON.stringify([word]) } });
        await page.evaluate(() => app.switchSettingsTab('spam'));
        const tag = page.locator('.bw-tag');
        await expect(tag).toHaveCount(1);
        await expect(tag).toContainText(word);
        await tag.getByRole('button', { name: `Remove ${word}` }).click();
        await expect(tag).toHaveCount(0);
    });

    test('the settings tabs fade at the edge when more are hidden', async ({ page }) => {
        await page.setViewportSize({ width: 900, height: 800 });
        await gotoSettings(page);
        const tabs = page.locator('#settings-tabs');
        await expect(tabs).toHaveClass(/fade-end/);
        await tabs.evaluate(el => { el.scrollLeft = el.scrollWidth; el.dispatchEvent(new Event('scroll')); });
        await expect(tabs).toHaveClass(/fade-start/);
        await expect(tabs).not.toHaveClass(/fade-end/);
    });
});

test.describe('embed snippet', () => {
    test('the snippet loads the widget without blocking the page, and needs no options', async ({ page }) => {
        await gotoSettings(page);
        await page.evaluate(() => app.switchSettingsTab('embed'));
        const snippet = page.locator('#settings-embed-snippet');
        await expect(snippet).toContainText('<script async src=');
        await expect(snippet).not.toContainText('new DiscussWidget');
    });
});

test.describe('notification settings', () => {
    test('the From address loads and saves', async ({ page }) => {
        let patchBody = null;
        await gotoSettings(page, { domain: { ...DOMAIN, smtp_from_address: 'comments@example.com' }, onPatch: body => { patchBody = body; } });
        await page.evaluate(() => app.switchSettingsTab('notifications'));
        const field = page.getByLabel(/From address/);
        await expect(field).toHaveValue('comments@example.com');
        await field.fill('hello@example.com');
        await page.click('#settings-form [type="submit"]');
        await expect(page.locator('.toast')).toBeVisible();
        expect(patchBody?.smtp_from_address).toBe('hello@example.com');
    });
});
