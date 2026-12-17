import { test, expect } from '@playwright/test';
import { mockApi, initWidget, sampleComment } from './helpers.js';

const BASE = '/test/fixtures/base.html';
const AUTO = '/test/fixtures/auto.html';

// ------------------------------------------------------------------
// Rendering
// ------------------------------------------------------------------

test.describe('rendering', () => {
    test('renders the comment form', async ({ page }) => {
        await mockApi(page);
        await page.goto(BASE);
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');

        await expect(page.getByRole('heading', { name: 'Leave a comment' })).toBeVisible();
        await expect(page.getByPlaceholder('Name')).toBeVisible();
        await expect(page.getByPlaceholder('Email (optional)')).toBeVisible();
        await expect(page.getByRole('button', { name: /post/i })).toBeVisible();
    });

    test('renders a custom title', async ({ page }) => {
        await mockApi(page);
        await page.goto(BASE);
        await initWidget(page, { title: 'Join the discussion' });
        await page.waitForSelector('#discuss-comments form');

        await expect(page.getByRole('heading', { name: 'Join the discussion' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Leave a comment' })).toHaveCount(0);
    });

    test('renders empty state with form and no comments', async ({ page }) => {
        await mockApi(page);
        await page.goto(BASE);
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');

        await expect(page.getByRole('heading', { name: 'Leave a comment' })).toBeVisible();
        await expect(page.locator('.discuss-comment-body')).toHaveCount(0);
    });

    test('renders comments returned by the API', async ({ page }) => {
        await page.goto(BASE);
        await mockApi(page, {
            comments: [
                sampleComment({ id: 1, name: 'Alice', content: '<p>Hello from Alice.</p>' }),
                sampleComment({ id: 2, name: 'Bob',   content: '<p>Hello from Bob.</p>' }),
            ],
        });
        await initWidget(page);
        await page.waitForSelector('.discuss-comment-body');

        await expect(page.getByText('Hello from Alice.')).toBeVisible();
        await expect(page.getByText('Hello from Bob.')).toBeVisible();
    });

    test('renders nested replies indented under parent', async ({ page }) => {
        await page.goto(BASE);
        // Widget builds the tree from a flat array using parent_id — pass flat, not nested
        await mockApi(page, {
            comments: [
                sampleComment({ id: 1, name: 'Parent', content: '<p>Top-level.</p>', parent_id: 0 }),
                sampleComment({ id: 2, name: 'Child',  content: '<p>Reply here.</p>', parent_id: 1 }),
            ],
        });
        await initWidget(page);
        await page.waitForSelector('.discuss-comment-body');

        await expect(page.getByText('Top-level.')).toBeVisible();
        await expect(page.getByText('Reply here.')).toBeVisible();

        // Child is rendered inside a .discuss-nested container
        const nested = page.locator('.discuss-nested');
        await expect(nested).toHaveCount(1);
        await expect(nested.getByText('Reply here.')).toBeVisible();
    });

    test('auto-init via script src infers serverUrl and renders', async ({ page }) => {
        await mockApi(page);
        await page.goto(AUTO);
        await page.waitForSelector('#discuss-comments form');

        await expect(page.getByRole('heading', { name: 'Leave a comment' })).toBeVisible();
    });

    for (const [label, query] of [['with a container', ''], ['without a container', '?no-container']]) {
        test(`a widget created after the script replaces auto-init (${label})`, async ({ page }) => {
            await mockApi(page);
            const requests = [];
            page.on('request', r => { if (r.url().includes('/api/comments')) requests.push(new URL(r.url()).pathname); });
            await page.goto('/test/fixtures/manual.html' + query);
            await expect(page.getByRole('heading', { name: 'Leave a note' })).toBeVisible();
            await expect(page.getByRole('heading', { name: 'Leave a comment' })).toHaveCount(0);
            expect(requests.filter(p => p.endsWith('/config'))).toHaveLength(1);
            expect(requests.filter(p => p.endsWith('/api/comments'))).toHaveLength(1);
        });
    }

    test('an older widget on the same container cannot overwrite a newer one', async ({ page }) => {
        await mockApi(page);
        let calls = 0;
        await page.route('**/api/comments?*', async route => {
            calls += 1;
            // The first widget's comments arrive after the second widget has rendered.
            if (calls === 1) await new Promise(r => setTimeout(r, 400));
            await route.fulfill({ json: [] });
        });
        await page.goto(BASE);
        const firstRequest = page.waitForRequest('**/api/comments?*');
        await page.evaluate(() => {
            const el = document.getElementById('discuss-comments');
            el.removeAttribute('data-is-admin');
            window.firstWidget = new window.DiscussWidget({ container: el, title: 'First' });
        });
        await firstRequest;
        await page.evaluate(async () => {
            const el = document.getElementById('discuss-comments');
            const second = new window.DiscussWidget({ container: el, title: 'Second' });
            await Promise.all([window.firstWidget.ready, second.ready]);
        });
        expect(calls).toBe(2);
        await expect(page.getByRole('heading', { name: 'Second' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'First' })).toHaveCount(0);
    });

    test('renders markdown bold and inline code in comment body', async ({ page }) => {
        await page.goto(BASE);
        await mockApi(page, {
            comments: [
                sampleComment({ content: '<p>Say <strong>hello</strong> with <code>greet()</code></p>' }),
            ],
        });
        await initWidget(page);
        await page.waitForSelector('.discuss-comment-body');

        await expect(page.locator('.discuss-comment-body strong')).toContainText('hello');
        await expect(page.locator('.discuss-comment-body code')).toContainText('greet()');
    });
});

// ------------------------------------------------------------------
// Form
// ------------------------------------------------------------------

test.describe('images', () => {
    test('an image in a comment fits inside the comment', async ({ page }) => {
        await page.route('https://images.example/**', (route) => route.fulfill({
            contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="3000" height="300"><rect width="3000" height="300" fill="teal"/></svg>',
        }));
        await mockApi(page, { comments: [sampleComment({
            content: '<p><img alt="A wide photo" src="https://images.example/wide.svg" loading="lazy" decoding="async" referrerpolicy="no-referrer" /></p>',
        })] });
        await page.goto(BASE);
        await initWidget(page);

        const img = page.getByRole('img', { name: 'A wide photo' });
        await expect(img).toBeVisible();
        await expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth)).toBe(3000);
        const [imgBox, bodyBox] = await Promise.all([img.boundingBox(), page.locator('.discuss-comment-body').boundingBox()]);
        expect(imgBox.width).toBeLessThanOrEqual(bodyBox.width);
        expect(imgBox.height).toBeCloseTo(imgBox.width / 10, 0);
    });
});

test.describe('form', () => {
    test.beforeEach(async ({ page }) => {
        await mockApi(page);
        await page.goto(BASE);
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');
    });

    test('name and content are required; email is optional', async ({ page }) => {
        await expect(page.getByPlaceholder('Name')).toHaveAttribute('required', '');
        await expect(page.getByRole('textbox', { name: /content|thoughts/i })).toHaveAttribute('required', '');
        // Email must NOT have required
        const emailAttr = await page.getByPlaceholder('Email (optional)').getAttribute('required');
        expect(emailAttr).toBeNull();
    });

    test('the Post button is as tall as the name and email fields', async ({ page }) => {
        const height = locator => locator.evaluate(el => el.getBoundingClientRect().height);
        const post = await height(page.getByRole('button', { name: 'Post' }));
        expect(post).toBe(await height(page.getByPlaceholder('Name')));
        expect(post).toBe(await height(page.getByPlaceholder('Email (optional)')));
    });

    test('honeypot field is present in DOM but hidden from users', async ({ page }) => {
        const honeypot = page.locator('input[name="honeypot_field"]');
        await expect(honeypot).not.toBeVisible();
        expect(await honeypot.count()).toBe(1);
        // Must have tabindex=-1 so keyboard users cannot reach it
        await expect(honeypot).toHaveAttribute('tabindex', '-1');
    });

    test('placeholder option overrides the default textarea placeholder', async ({ page }) => {
        await page.goto(BASE);
        await mockApi(page);
        await initWidget(page, { placeholder: 'Write something...' });
        await page.waitForSelector('#discuss-comments form');

        await expect(page.locator('textarea[name="content"]'))
            .toHaveAttribute('placeholder', 'Write something...');
    });

    test('honeypot_question config renders a hidden labelled input', async ({ page }) => {
        await page.goto(BASE);
        await mockApi(page, { config: { honeypot_question: 'What colour is the sky?', primary_color: null } });
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');

        const hpInput = page.locator('input[name="honeypot_answer_given"]');
        await expect(hpInput).toHaveCount(1);
        await expect(hpInput).not.toBeVisible();
        await expect(hpInput).toHaveAttribute('placeholder', 'What colour is the sky?');
    });

    test('submit button is disabled while a post is in flight', async ({ page }) => {
        // Delay the POST response so we can observe the disabled state
        await page.route('**/api/comments', async (route) => {
            if (route.request().method() === 'POST') {
                await new Promise((r) => setTimeout(r, 300));
                route.fulfill({ json: { id: 99 } });
            } else {
                route.fulfill({ json: [] });
            }
        });
        await page.goto(BASE);
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');

        await page.getByPlaceholder('Name').fill('Tester');
        await page.getByRole('textbox', { name: /thoughts/i }).fill('Test comment');

        const submitBtn = page.getByRole('button', { name: /post/i });
        await submitBtn.click();

        await expect(submitBtn).toBeDisabled();
    });
});

// ------------------------------------------------------------------
// Interactions
// ------------------------------------------------------------------

test.describe('interactions', () => {
    const COMMENT = sampleComment();

    test.beforeEach(async ({ page }) => {
        await mockApi(page, { comments: [COMMENT] });
        await page.goto(BASE);
        await initWidget(page);
        await page.waitForSelector('.discuss-reply-btn');
    });

    test('reply button shows reply form on first click', async ({ page }) => {
        await expect(page.locator('#discuss-reply-form-1')).toBeHidden();
        await page.locator('.discuss-reply-btn').first().click();
        await expect(page.locator('#discuss-reply-form-1')).toBeVisible();
    });

    test('reply button hides reply form on second click (toggle)', async ({ page }) => {
        await page.locator('.discuss-reply-btn').first().click();
        await expect(page.locator('#discuss-reply-form-1')).toBeVisible();

        await page.locator('.discuss-reply-btn').first().click();
        await expect(page.locator('#discuss-reply-form-1')).toBeHidden();
    });

    test('reply form contains its own submit button', async ({ page }) => {
        await page.locator('.discuss-reply-btn').first().click();
        const replyForm = page.locator('#discuss-reply-form-1');
        await expect(replyForm.getByRole('button', { name: /post/i })).toBeVisible();
    });

    test('collapse button toggles comment body and children visibility', async ({ page }) => {
        const collapseBtn = page.locator('.discuss-collapse-btn').first();
        // Body is visible initially
        await expect(page.locator('.discuss-comment-body').first()).toBeVisible();

        await collapseBtn.click();
        await expect(page.locator('.discuss-comment-body').first()).toBeHidden();

        await collapseBtn.click();
        await expect(page.locator('.discuss-comment-body').first()).toBeVisible();
    });
});

// ------------------------------------------------------------------
// Form submission
// ------------------------------------------------------------------

test.describe('loading', () => {
    test('the settings and the thread are fetched at the same time', async ({ page }) => {
        const started = [];
        let release;
        const gate = new Promise(resolve => { release = resolve; });
        await page.route('**/api/comments*', async route => {
            started.push('thread');
            await gate;
            route.fulfill({ json: [] });
        });
        await page.route('**/api/comments/config*', async route => {
            started.push('config');
            await gate;
            route.fulfill({ json: { primary_color: null, honeypot_question: null } });
        });
        await page.goto(BASE);
        await initWidget(page);
        await expect.poll(() => started.length).toBe(2);
        release();
        await page.waitForSelector('#discuss-comments form');
    });

    test('a shared link to a comment scrolls to it once the thread has loaded', async ({ page }) => {
        const filler = Array.from({ length: 30 }, (_, i) => sampleComment({ id: 100 + i, name: `Reader ${i}`, content: '<p>' + 'Long comment. '.repeat(40) + '</p>' }));
        await mockApi(page, { comments: [...filler, sampleComment({ id: 77, name: 'Target', content: '<p>Linked comment</p>' })] });
        await page.goto(BASE + '#comment-77');
        await initWidget(page);
        await expect(page.locator('#comment-77')).toBeInViewport();
    });

    test('the honeypot fields are hidden by an attribute, so they stay hidden without the stylesheet', async ({ page }) => {
        await mockApi(page, { config: { honeypot_question: 'Leave this blank' } });
        await page.goto(BASE);
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');
        for (const name of ['honeypot_field', 'honeypot_answer_given']) {
            const input = page.locator(`form[data-parent="0"] input[name="${name}"]`);
            await expect(input).toHaveAttribute('hidden', '');
            await expect(input).toBeHidden();
        }
    });
});

test.describe('styles and events (issue #20)', () => {
    test('a strict Content Security Policy blocks nothing the widget does, dark mode included', async ({ page }) => {
        await page.route('**/test/fixtures/base.html', async route => {
            const response = await route.fetch();
            route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': "style-src 'self'; script-src 'self' 'unsafe-inline'" } });
        });
        await mockApi(page, { comments: [sampleComment({ id: 1, name: 'Ann' }), sampleComment({ id: 2, parent_id: 1, name: 'Bob' })] });
        await page.goto(BASE);
        await page.evaluate(() => {
            window.__violations = [];
            document.addEventListener('securitypolicyviolation', e => window.__violations.push(`${e.violatedDirective} ${e.sample || e.blockedURI}`));
            document.documentElement.classList.add('dark');
        });
        await initWidget(page, { darkSelector: '.dark' });
        await page.waitForSelector('#comment-2');
        await page.getByRole('button', { name: 'Reply' }).first().click();
        await expect(page.locator('form[data-parent="1"]')).toBeVisible();
        expect(await page.evaluate(() => window.__violations)).toEqual([]);
        await expect(page.locator('#discuss-comments .discuss-root')).toHaveCSS('color', 'oklch(0.982 0.004 250)');
    });

    test('a reply form is only built when its Reply button is pressed', async ({ page }) => {
        await mockApi(page, { comments: [sampleComment({ id: 1 }), sampleComment({ id: 2 })] });
        await page.goto(BASE);
        await initWidget(page);
        await page.waitForSelector('#comment-2');
        await expect(page.locator('form[data-parent]')).toHaveCount(1);
        await page.locator('#comment-2').getByRole('button', { name: 'Reply' }).click();
        await expect(page.locator('form[data-parent="2"]')).toBeVisible();
        await page.locator('#comment-2').getByRole('button', { name: 'Reply' }).click();
        await expect(page.locator('form[data-parent="2"]')).toBeHidden();
    });

    test('a second widget on the same container posts once', async ({ page }) => {
        let posts = 0;
        await page.route('**/api/comments*', route => {
            if (route.request().method() === 'POST') { posts++; return route.fulfill({ status: 201, json: { id: 9 } }); }
            route.fulfill({ json: [] });
        });
        await page.route('**/api/comments/config*', route => route.fulfill({ json: { primary_color: null, honeypot_question: null } }));
        await page.goto(BASE);
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');
        await page.evaluate(() => new window.DiscussWidget({ container: document.getElementById('discuss-comments') }).ready);
        await page.getByPlaceholder('Name').fill('Tester');
        await page.getByRole('textbox', { name: /thoughts/i }).fill('Once');
        await page.getByRole('button', { name: /post/i }).click();
        // Both listeners would fire on the same click, so a second post would already be sent
        // by the time the form resets after the first one succeeds.
        await expect(page.locator('form[data-parent="0"] textarea')).toHaveValue('');
        expect(posts).toBe(1);
    });

    test('a collapsed thread hides its replies and turns its chevron', async ({ page }) => {
        await mockApi(page, { comments: [sampleComment({ id: 1, name: 'Ann' }), sampleComment({ id: 2, parent_id: 1, name: 'Bob', content: '<p>A reply</p>' })] });
        await page.goto(BASE);
        await initWidget(page);
        await page.waitForSelector('#comment-2');
        await page.locator('#comment-1 .discuss-collapse-btn').first().click();
        await expect(page.getByText('A reply')).toBeHidden();
        await page.locator('#comment-1 .discuss-collapse-btn').first().click();
        await expect(page.getByText('A reply')).toBeVisible();
    });
});

test.describe('plugin stylesheets', () => {
    const STYLES = { href: '/api/plugin-styles/0123456789abcdef.css', prefixes: ['discuss-hl-'] };

    async function open(page, comments) {
        const styleRequests = [];
        await page.route('**/api/plugin-styles/**', route => {
            styleRequests.push(route.request().url());
            route.fulfill({ contentType: 'text/css', body: '.discuss-hl-kw{color:rgb(215,58,73)}' });
        });
        await mockApi(page, { config: { plugin_css: STYLES }, comments });
        await page.goto(BASE);
        await initWidget(page);
        await page.waitForSelector('#discuss-comments .discuss-root');
        return styleRequests;
    }

    test("a thread with a plugin's classes loads its stylesheet before showing them", async ({ page }) => {
        const requests = await open(page, [sampleComment({ content: '<pre><code><span class="discuss-hl-kw">const</span></code></pre>' })]);
        expect(requests).toHaveLength(1);
        await expect(page.locator('.discuss-hl-kw')).toHaveCSS('color', 'rgb(215, 58, 73)');
    });

    test("a thread without them never requests the stylesheet", async ({ page }) => {
        const requests = await open(page, [sampleComment({ content: '<p>No code here.</p>' })]);
        expect(requests).toHaveLength(0);
    });
});

test.describe('form submission', () => {
    test('successful submit resets the form and re-renders comments', async ({ page }) => {
        // Use stateful mock: initial GET returns [], POST succeeds, next GET returns the comment.
        // This also avoids a hidden reply-form Name input interfering with the fill() selector.
        const postedComment = sampleComment({ id: 99, name: 'Tester', content: '<p>Posted!</p>' });
        let returnComment = false;
        await page.route('**/api/comments*', route => {
            if (route.request().method() === 'GET')
                return route.fulfill({ json: returnComment ? [postedComment] : [] });
            returnComment = true;
            return route.fulfill({ json: { id: 99 } });
        });
        await page.route('**/api/comments/config*', route =>
            route.fulfill({ json: { primary_color: null, honeypot_question: null } })
        );
        await page.goto(BASE);
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');

        await page.getByPlaceholder('Name').fill('Tester');
        await page.getByRole('textbox', { name: /thoughts/i }).fill('Posted!');
        await page.getByRole('button', { name: /post/i }).click();

        // The comment box empties after success and the name is kept for next time
        // (form[data-parent="0"] scopes away from hidden reply forms).
        const form = page.locator('form[data-parent="0"]');
        await expect(form.locator('textarea')).toHaveValue('', { timeout: 3000 });
        await expect(form.getByPlaceholder('Name')).toHaveValue('Tester');
        // init() re-fetches and renders the posted comment
        await expect(page.getByText('Posted!')).toBeVisible({ timeout: 3000 });
    });

    test('a comment held for review says it is waiting for approval', async ({ page }) => {
        await page.route('**/api/comments*', route => {
            if (route.request().method() === 'POST') return route.fulfill({ status: 201, json: { id: 99, status: 'pending' } });
            return route.fulfill({ json: [] });
        });
        await page.route('**/api/comments/config*', route =>
            route.fulfill({ json: { primary_color: null, honeypot_question: null } })
        );
        await page.goto(BASE);
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');

        await page.getByPlaceholder('Name').fill('Tester');
        await page.getByRole('textbox', { name: /thoughts/i }).fill('Held');
        await page.getByRole('button', { name: /post/i }).click();

        await expect(page.getByRole('status')).toHaveText('Thanks. Your comment will appear once a moderator approves it.');
    });

    test('failed submit shows the error message from the API', async ({ page }) => {
        await page.route('**/api/comments*', async route => {
            if (route.request().method() === 'POST')
                return route.fulfill({ status: 422, json: { error: 'Comment too short.' } });
            return route.fulfill({ json: [] });
        });
        await page.route('**/api/comments/config*', route =>
            route.fulfill({ json: { primary_color: null, honeypot_question: null } })
        );
        await page.goto(BASE);
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');

        let dialogMessage = null;
        page.on('dialog', async dialog => {
            dialogMessage = dialog.message();
            await dialog.dismiss();
        });

        await page.getByPlaceholder('Name').fill('Tester');
        await page.getByRole('textbox', { name: /thoughts/i }).fill('Hi');
        await page.getByRole('button', { name: /post/i }).click();

        await expect.poll(() => dialogMessage, { timeout: 3000 }).toBe('Comment too short.');
    });
});

// ------------------------------------------------------------------
// Comment editing
// ------------------------------------------------------------------

test.describe('editing', () => {
    const EDIT_TOKEN = 'a'.repeat(64);
    const POSTED_ID = 42;

    async function setupEditMocks(page, { patchStatus = 200, patchBody = null } = {}) {
        await page.route('**/api/comments/config*', route =>
            route.fulfill({ json: { primary_color: null, honeypot_question: null } })
        );

        let submitted = false;
        let wasEdited = false;

        // GET and POST on the collection URL — **/api/comments* matches /api/comments and /api/comments?...
        // but NOT /api/comments/42 (Playwright's * doesn't cross path separators).
        await page.route('**/api/comments*', route => {
            const method = route.request().method();
            if (method === 'POST') {
                submitted = true;
                return route.fulfill({ json: { id: POSTED_ID, editToken: EDIT_TOKEN } });
            }
            if (method === 'GET') {
                return route.fulfill({
                    json: submitted ? [{
                        id: POSTED_ID,
                        name: 'Tester',
                        content: wasEdited ? '<p>Fixed typo here.</p>' : '<p>Original content.</p>',
                        content_raw: wasEdited ? 'Fixed typo here.' : 'Original content.',
                        created_at: Date.now(),
                        edited_at: wasEdited ? Date.now() : null,
                        parent_id: 0,
                        fav_count: 0, reply_count: 0, is_pinned: 0, is_author: 0, avatar: '',
                    }] : [],
                });
            }
            route.fallback();
        });

        // PATCH on the item URL — needs a separate pattern because * doesn't cross /
        await page.route(`**/api/comments/${POSTED_ID}*`, route => {
            if (route.request().method() === 'PATCH') {
                if (patchStatus === 200) wasEdited = true;
                const body = patchBody ?? { id: POSTED_ID, edited_at: Date.now() };
                return route.fulfill({ status: patchStatus, json: body });
            }
            route.fallback();
        });
    }

    test('edit button appears after submitting a comment', async ({ page }) => {
        await page.goto(BASE);
        await setupEditMocks(page);
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');

        await page.getByPlaceholder('Name').fill('Tester');
        await page.getByRole('textbox', { name: /thoughts/i }).fill('Original content.');
        await page.getByRole('button', { name: /post/i }).click();

        await expect(page.locator('.discuss-edit-btn')).toBeVisible({ timeout: 3000 });
    });

    test('clicking edit shows an inline textarea with the raw content', async ({ page }) => {
        await page.goto(BASE);
        await setupEditMocks(page);
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');

        await page.getByPlaceholder('Name').fill('Tester');
        await page.getByRole('textbox', { name: /thoughts/i }).fill('Original content.');
        await page.getByRole('button', { name: /post/i }).click();

        await page.locator('.discuss-edit-btn').click();

        // Edit textarea lives inside .discuss-comment-body (not the reply form)
        const editArea = page.locator(`#discuss-collapse-target-${POSTED_ID} .discuss-comment-body textarea`);
        await expect(editArea).toBeVisible({ timeout: 3000 });
        await expect(editArea).toHaveValue('Original content.');
    });

    test('saving an edit re-renders the widget', async ({ page }) => {
        await page.goto(BASE);
        await setupEditMocks(page);
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');

        await page.getByPlaceholder('Name').fill('Tester');
        await page.getByRole('textbox', { name: /thoughts/i }).fill('Original content.');
        await page.getByRole('button', { name: /post/i }).click();
        await page.locator('.discuss-edit-btn').click();

        const editArea = page.locator(`#discuss-collapse-target-${POSTED_ID} .discuss-comment-body textarea`);
        await editArea.fill('Fixed typo here.');
        await page.locator(`#discuss-collapse-target-${POSTED_ID}`).getByRole('button', { name: 'Save' }).click();

        await expect(page.getByText('Fixed typo here.')).toBeVisible({ timeout: 3000 });
    });

    test('cancelling edit restores original content', async ({ page }) => {
        await page.goto(BASE);
        await setupEditMocks(page);
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');

        await page.getByPlaceholder('Name').fill('Tester');
        await page.getByRole('textbox', { name: /thoughts/i }).fill('Original content.');
        await page.getByRole('button', { name: /post/i }).click();
        await page.locator('.discuss-edit-btn').click();

        const editArea = page.locator(`#discuss-collapse-target-${POSTED_ID} .discuss-comment-body textarea`);
        await editArea.fill('Discard this.');
        await page.locator(`#discuss-collapse-target-${POSTED_ID}`).getByRole('button', { name: 'Cancel' }).click();

        await expect(page.locator('.discuss-comment-body').first()).toContainText('Original content.');
        await expect(page.locator(`#discuss-collapse-target-${POSTED_ID} .discuss-comment-body textarea`)).toHaveCount(0);
    });

    test('(edited) label appears on a comment that has edited_at set', async ({ page }) => {
        await page.route('**/api/comments/config*', route =>
            route.fulfill({ json: { primary_color: null, honeypot_question: null } })
        );
        await page.route('**/api/comments*', route => {
            if (route.request().method() === 'GET')
                return route.fulfill({
                    json: [{
                        id: 7,
                        name: 'Edited User',
                        content: '<p>Corrected comment.</p>',
                        content_raw: 'Corrected comment.',
                        created_at: Date.now(),
                        edited_at: Date.now(),
                        parent_id: 0,
                        fav_count: 0, reply_count: 0, is_pinned: 0, is_author: 0, avatar: '',
                    }],
                });
            route.fulfill({ json: { id: 7 } });
        });
        await page.goto(BASE);
        await initWidget(page);
        await page.waitForSelector('.discuss-comment-body');

        await expect(page.getByText('(edited)')).toBeVisible();
    });

    test('failed PATCH shows an error dialog', async ({ page }) => {
        await page.goto(BASE);
        await setupEditMocks(page, { patchStatus: 403, patchBody: { error: 'Edit window expired' } }); // patchBody overrides default null
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');

        await page.getByPlaceholder('Name').fill('Tester');
        await page.getByRole('textbox', { name: /thoughts/i }).fill('Original content.');
        await page.getByRole('button', { name: /post/i }).click();
        await page.locator('.discuss-edit-btn').click();

        let dialogMessage = null;
        page.on('dialog', async dialog => {
            dialogMessage = dialog.message();
            await dialog.dismiss();
        });

        await page.locator(`#discuss-collapse-target-${POSTED_ID} .discuss-comment-body textarea`).fill('Too late edit.');
        await page.locator(`#discuss-collapse-target-${POSTED_ID}`).getByRole('button', { name: 'Save' }).click();

        await expect.poll(() => dialogMessage, { timeout: 3000 }).toBe('Edit window expired');
    });

    test('action buttons are hidden while edit form is open and restored on cancel', async ({ page }) => {
        await page.goto(BASE);
        await setupEditMocks(page);
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');

        await page.getByPlaceholder('Name').fill('Tester');
        await page.getByRole('textbox', { name: /thoughts/i }).fill('Original content.');
        await page.getByRole('button', { name: /post/i }).click();

        const collapseTarget = page.locator(`#discuss-collapse-target-${POSTED_ID}`);
        const replyBtn = collapseTarget.getByRole('button', { name: /reply/i });

        // Open edit — Reply/Share/Edit buttons should be hidden
        await page.locator('.discuss-edit-btn').click();
        await expect(replyBtn).toBeHidden({ timeout: 3000 });

        // Cancel — buttons should come back, no textarea left in body
        await collapseTarget.getByRole('button', { name: 'Cancel' }).click();
        await expect(replyBtn).toBeVisible({ timeout: 3000 });
        await expect(collapseTarget.locator('.discuss-comment-body textarea')).toHaveCount(0);
    });

    test('cancelling edit multiple times does not accumulate listeners or corrupt content', async ({ page }) => {
        await page.goto(BASE);
        await setupEditMocks(page);
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');

        await page.getByPlaceholder('Name').fill('Tester');
        await page.getByRole('textbox', { name: /thoughts/i }).fill('Original content.');
        await page.getByRole('button', { name: /post/i }).click();

        const collapseTarget = page.locator(`#discuss-collapse-target-${POSTED_ID}`);
        const editArea = collapseTarget.locator('.discuss-comment-body textarea');

        // First edit cycle: open, cancel
        await page.locator('.discuss-edit-btn').click();
        await expect(editArea).toBeVisible({ timeout: 3000 });
        await collapseTarget.getByRole('button', { name: 'Cancel' }).click();
        await expect(editArea).toHaveCount(0);
        await expect(page.locator('.discuss-comment-body').first()).toContainText('Original content.');

        // Second edit cycle: open, verify raw content is correct and only one textarea exists
        await page.locator('.discuss-edit-btn').click();
        await expect(editArea).toHaveCount(1);
        await expect(editArea).toHaveValue('Original content.');

        // Cancel again — content still intact
        await collapseTarget.getByRole('button', { name: 'Cancel' }).click();
        await expect(editArea).toHaveCount(0);
        await expect(page.locator('.discuss-comment-body').first()).toContainText('Original content.');
    });
});

// ------------------------------------------------------------------
// Avatars
// ------------------------------------------------------------------

test.describe('avatars', () => {
    test('the Post button keeps its label after posting', async ({ page }) => {
        await page.route('**/api/comments*', route =>
            route.fulfill({ json: route.request().method() === 'GET' ? [] : { id: 1 } })
        );
        await page.route('**/api/comments/config*', route =>
            route.fulfill({ json: { primary_color: null, honeypot_question: null } })
        );
        await page.goto(BASE);
        await initWidget(page);
        const form = page.locator('form[data-parent="0"]');
        await form.getByPlaceholder('Name').fill('Reader');
        await form.getByRole('textbox', { name: /thoughts/i }).fill('Hello');
        await form.getByRole('button', { name: 'Post' }).click();
        await expect(form.getByRole('button', { name: 'Post', exact: true })).toBeEnabled();
        await expect(form.locator('[type="submit"] svg')).toHaveCount(1);
    });

    test('a comment without a Gravatar loads no avatar image', async ({ page }) => {
        await mockApi(page, {
            comments: [
                sampleComment({ id: 1, name: 'Private', avatar: null }),
                sampleComment({ id: 2, name: 'Public', avatar: 'https://www.gravatar.com/avatar/0?d=404' }),
            ],
        });
        await page.goto(BASE);
        await initWidget(page);
        await page.waitForSelector('#discuss-comments .discuss-comment-body');
        await expect(page.locator('#comment-1 .discuss-avatar img')).toHaveCount(0);
        await expect(page.locator('#comment-2 .discuss-avatar img')).toHaveCount(1);
    });
});

// ------------------------------------------------------------------
// Remembering the commenter
// ------------------------------------------------------------------

test.describe('remembering the commenter', () => {
    async function post(page, name, email) {
        await page.getByPlaceholder('Name').fill(name);
        await page.getByPlaceholder('Email (optional)').fill(email);
        await page.getByRole('textbox', { name: /thoughts/i }).fill('Hello.');
        await Promise.all([
            page.waitForResponse(r => r.request().method() === 'POST'),
            page.getByRole('button', { name: 'Post' }).click(),
        ]);
    }

    test('the name and email are filled in on the next visit, and in a reply', async ({ page }) => {
        await mockApi(page, { comments: [sampleComment()] });
        await page.goto(BASE);
        await initWidget(page);
        await page.waitForSelector('#discuss-comments form');
        await post(page, 'Ann "<b>"', 'ann@example.com');
        await expect.poll(() => page.evaluate(() => localStorage.getItem('discuss-commenter')))
            .toBe(JSON.stringify({ name: 'Ann "<b>"', email: 'ann@example.com' }));

        await page.goto(BASE);
        await initWidget(page);
        const form = page.locator('#discuss-comments form').first();
        await expect(form.getByPlaceholder('Name')).toHaveValue('Ann "<b>"');
        await expect(form.getByPlaceholder('Email (optional)')).toHaveValue('ann@example.com');
        await expect(page.locator('#discuss-comments b')).toHaveCount(0);

        await page.getByRole('button', { name: /reply/i }).first().click();
        const reply = page.locator('#discuss-comments form[data-parent="1"]');
        await expect(reply.getByPlaceholder('Name')).toHaveValue('Ann "<b>"');
    });

    test('a site can turn it off', async ({ page }) => {
        await mockApi(page);
        await page.goto(BASE);
        await initWidget(page, { remember: false });
        await page.waitForSelector('#discuss-comments form');
        await post(page, 'Ann', 'ann@example.com');
        await expect(page.locator('#discuss-comments .discuss-status')).toHaveCount(0);
        await expect(page.getByPlaceholder('Name')).toHaveValue('');
        expect(await page.evaluate(() => localStorage.getItem('discuss-commenter'))).toBeNull();
    });
});
