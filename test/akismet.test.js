import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';

const { loadPlugins, OFFICIAL_DIR } = await import('../src/lib/plugins/registry.js');
const akismet = await import('../plugins/akismet/index.js');

// A ctx whose http answers like Akismet and records each call.
function fakeCtx({ answer = 'false', headers = {}, status = 200, settings = {} } = {}) {
    const calls = [];
    const logs = [];
    return {
        calls,
        logs,
        site: { id: 1, domain: 'blog.example.com', name: 'Blog' },
        settings: { apiKey: 'key-123', testMode: false, ...settings },
        log: { info: m => logs.push(m), warn: m => logs.push(m), error: m => logs.push(m) },
        http: async (url, options) => {
            calls.push({ url, options, form: Object.fromEntries(new URLSearchParams(options.body)) });
            return new Response(answer, { status, headers });
        },
    };
}

const input = {
    comment: { name: 'Ann', email: 'ann@example.org', content: 'Nice post', html: '<p>Nice post</p>', postUrl: '/p', permalink: 'https://blog.example.com/p', parentId: 0 },
    request: { ip: '203.0.113.9', userAgent: 'Browser/1.0', referrer: 'https://blog.example.com/p' },
    isEdit: false,
};

test('the official Akismet plugin loads and its manifest is valid', async () => {
    const plugins = await loadPlugins([{ dir: OFFICIAL_DIR, official: true }]);
    const plugin = plugins.get('akismet');
    assert.ok(plugin, 'found in plugins/');
    assert.equal(plugin.error, null);
    assert.deepEqual(plugin.manifest.declares.hosts, ['rest.akismet.com']);
    assert.ok(plugin.manifest.settings.find(s => s.key === 'apiKey').required);
});

test('comment-check gets every field Akismet uses, form-encoded', async () => {
    const ctx = fakeCtx();
    assert.deepEqual(await akismet.beforeSave(input, ctx), { verdict: 'allow' });
    const [call] = ctx.calls;
    assert.equal(call.url, 'https://rest.akismet.com/1.1/comment-check');
    assert.equal(call.options.method, 'POST');
    assert.equal(call.options.headers['Content-Type'], 'application/x-www-form-urlencoded');
    assert.match(call.options.headers['User-Agent'], /^Discuss \| discuss-akismet\/\d/);
    assert.deepEqual(call.form, {
        api_key: 'key-123',
        blog: 'https://blog.example.com',
        user_ip: '203.0.113.9',
        user_agent: 'Browser/1.0',
        referrer: 'https://blog.example.com/p',
        permalink: 'https://blog.example.com/p',
        comment_type: 'comment',
        comment_author: 'Ann',
        comment_author_email: 'ann@example.org',
        comment_content: 'Nice post',
        blog_charset: 'UTF-8',
    });
});

test('a reply, an edit, and test mode each add what Akismet expects', async () => {
    const ctx = fakeCtx({ settings: { testMode: true } });
    await akismet.beforeSave({ ...input, comment: { ...input.comment, parentId: 4, email: '' }, isEdit: true }, ctx);
    const { form } = ctx.calls[0];
    assert.equal(form.comment_type, 'reply');
    assert.equal(form.recheck_reason, 'edit');
    assert.equal(form.is_test, '1');
    assert.ok(!('comment_author_email' in form), 'empty fields are left out');
});

test('"true" is spam, and the discard tip is noted in the reason', async () => {
    assert.deepEqual(await akismet.beforeSave(input, fakeCtx({ answer: 'true' })), { verdict: 'spam', reason: 'Akismet flagged this as spam' });
    const blatant = await akismet.beforeSave(input, fakeCtx({ answer: 'true', headers: { 'X-akismet-pro-tip': 'discard' } }));
    assert.equal(blatant.reason, 'Akismet: blatant spam');
});

test('any other answer is an error that carries Akismet\'s explanation', async () => {
    const ctx = fakeCtx({ answer: 'invalid', headers: { 'X-akismet-debug-help': 'Empty "api_key" value' } });
    await assert.rejects(akismet.beforeSave(input, ctx), /comment-check answered 200 "invalid". Empty "api_key" value/);
});

test('a moderator\'s spam and not-spam calls go back to Akismet with the same fields', async () => {
    const thanks = 'Thanks for making the web a better place.';
    const spam = fakeCtx({ answer: thanks });
    await akismet.afterModerate({ ...input, action: 'spam', comment: { ...input.comment, id: 7 } }, spam);
    assert.equal(spam.calls[0].url, 'https://rest.akismet.com/1.1/submit-spam');
    assert.equal(spam.calls[0].form.user_ip, '203.0.113.9');
    assert.equal(spam.calls[0].form.comment_content, 'Nice post');

    const ham = fakeCtx({ answer: thanks });
    await akismet.afterModerate({ ...input, action: 'not-spam', comment: { ...input.comment, id: 7 } }, ham);
    assert.equal(ham.calls[0].url, 'https://rest.akismet.com/1.1/submit-ham');

    const bad = fakeCtx({ answer: 'invalid' });
    await assert.rejects(akismet.afterModerate({ ...input, action: 'spam', comment: { ...input.comment, id: 7 } }, bad), /submit-spam answered/);
});

test('approving or holding sends nothing, and neither does a comment without request details', async () => {
    const ctx = fakeCtx();
    await akismet.afterModerate({ ...input, action: 'approve' }, ctx);
    await akismet.afterModerate({ ...input, action: 'hold' }, ctx);
    await akismet.afterModerate({ ...input, action: 'spam', comment: { ...input.comment, id: 9 }, request: { ip: null } }, ctx);
    assert.equal(ctx.calls.length, 0);
    assert.match(ctx.logs[0], /skipped submit-spam for comment 9/);
});
