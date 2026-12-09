import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import { encrypt } from '../src/lib/encrypt.js';

process.env.ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');

const { previewEmailHtml, sendCommentNotification, sendReplyNotification, sendTestEmail, _setTransportForTest, _resetMailLimitsForTest, transportOptions, OWNER_EMAILS_PER_HOUR, COMMENTER_EMAILS_PER_DAY } = await import('../src/lib/mailer.js');
beforeEach(() => _resetMailLimitsForTest());

// Shared mock transport — captures sent emails without a real SMTP connection.
const sentEmails = [];
const mockTransport = {
    sendMail: async (opts) => { sentEmails.push(opts); return { messageId: 'test-id' }; },
};
_setTransportForTest(() => mockTransport);

// Domain with all SMTP fields encrypted and valid.
function makeDomain(overrides = {}) {
    return {
        domain: 'test.com',
        site_name: 'Test Site',
        smtp_host: encrypt('smtp.test.com'),
        smtp_port: 587,
        smtp_secure: 0,
        smtp_user: encrypt('sender@test.com'),
        smtp_pass: encrypt('s3cr3t'),
        smtp_from: encrypt('Test Discuss'),
        notify_email: encrypt('admin@test.com'),
        ...overrides,
    };
}

const fakeDomain = {
    domain: 'test.com',
    site_name: 'Test Site',
    smtp_host: null,
    smtp_user: null,
    smtp_from: null,
    notify_email: null,
    notify_on_comment: 0,
    notify_on_reply: 0,
};

// --- previewEmailHtml ---

test('preview type "comment" returns HTML with new comment heading', () => {
    const html = previewEmailHtml(fakeDomain, 'comment');
    assert.match(html, /New comment/);
    assert.match(html, /Test Site/);
});

test('preview type "reply-to-admin" returns HTML with reply heading', () => {
    const html = previewEmailHtml(fakeDomain, 'reply-to-admin');
    assert.match(html, /New reply to your comment/);
});

test('preview type "reply-to-commenter" returns HTML with replied context', () => {
    const html = previewEmailHtml(fakeDomain, 'reply-to-commenter');
    assert.match(html, /replied to your comment/);
    assert.match(html, /Continue the conversation/);
    assert.doesNotMatch(html, /Your comment/, 'no comment text, since the address was never confirmed');
});

test('preview HTML contains logo img when APP_URL is set', () => {
    process.env.APP_URL = 'https://discuss.example.com';
    const html = previewEmailHtml(fakeDomain, 'comment');
    assert.match(html, /logo\.png/);
    delete process.env.APP_URL;
});

test('preview HTML falls back to text logo when APP_URL is not set', () => {
    const prev = process.env.APP_URL;
    delete process.env.APP_URL;
    const html = previewEmailHtml(fakeDomain, 'comment');
    assert.match(html, /Discuss/);
    if (prev) process.env.APP_URL = prev;
});

test('preview HTML contains site name in footer', () => {
    const html = previewEmailHtml(fakeDomain, 'comment');
    assert.match(html, /Test Site/);
});

test('preview HTML contains Powered by Discuss link', () => {
    const html = previewEmailHtml(fakeDomain, 'comment');
    assert.match(html, /Powered by/);
    assert.match(html, /github\.com\/KarthikeyanKC\/discuss/);
});

test('preview HTML contains CTA button', () => {
    const html = previewEmailHtml(fakeDomain, 'comment');
    // Should have a button-styled anchor
    assert.match(html, /background:#2563eb/);
    assert.match(html, /View post/);
});

test('preview with APP_URL set uses dashboard link', () => {
    process.env.APP_URL = 'https://discuss.example.com';
    const html = previewEmailHtml(fakeDomain, 'comment');
    assert.match(html, /View in dashboard/);
    assert.match(html, /discuss\.example\.com\/admin/);
    delete process.env.APP_URL;
});

test('commenter reply footer uses commenter-specific reason text', () => {
    const html = previewEmailHtml(fakeDomain, 'reply-to-commenter');
    assert.match(html, /you commented on/);
    assert.doesNotMatch(html, /notifications are enabled/);
});

test('admin notification footer uses admin-specific reason text', () => {
    const html = previewEmailHtml(fakeDomain, 'comment');
    assert.match(html, /notifications are enabled/);
});

test('unknown type falls back to new comment template', () => {
    const html = previewEmailHtml(fakeDomain, 'unknown-type');
    assert.match(html, /New comment/);
});

// --- sendCommentNotification ---

test('sendCommentNotification sends to notify_email with correct subject', async () => {
    sentEmails.length = 0;
    const domain = makeDomain();
    const comment = { name: 'Bob', content: '<p>Hello!</p>', post_url: '/my-post' };

    await sendCommentNotification(domain, comment);

    assert.equal(sentEmails.length, 1);
    assert.equal(sentEmails[0].to, 'admin@test.com');
    assert.match(sentEmails[0].subject, /New comment on Test Site/);
    assert.match(sentEmails[0].html, /Hello!/);
    assert.match(sentEmails[0].html, /New comment/);
});

test('sendCommentNotification uses reply subject when isReply is true', async () => {
    sentEmails.length = 0;
    const domain = makeDomain();
    const comment = { name: 'Bob', content: '<p>A reply.</p>', post_url: '/my-post' };

    await sendCommentNotification(domain, comment, { isReply: true });

    assert.equal(sentEmails.length, 1);
    assert.match(sentEmails[0].subject, /New reply on Test Site/);
    assert.match(sentEmails[0].html, /New reply to your comment/);
});

test('sendCommentNotification sets From header with name and address', async () => {
    sentEmails.length = 0;
    await sendCommentNotification(makeDomain(), { name: 'Alice', content: 'Hi', post_url: '/p' });
    assert.deepEqual(sentEmails[0].from, { name: 'Test Discuss', address: 'sender@test.com' });
});

test('Resend and Postmark send from the From address, since their usernames are not email addresses', async () => {
    sentEmails.length = 0;
    const resend = makeDomain({ smtp_user: encrypt('resend'), smtp_from_address: encrypt('comments@blog.test') });
    await sendCommentNotification(resend, { name: 'Alice', content: 'Hi', post_url: '/p' });
    await sendReplyNotification(resend, { email: 'reader@test.com', post_url: '/p' });
    await sendTestEmail(resend);
    assert.equal(sentEmails.length, 3);
    for (const email of sentEmails) assert.deepEqual(email.from, { name: 'Test Discuss', address: 'comments@blog.test' });
});

test('without a usable From address nothing is sent, and the test email says what to fill in', async () => {
    sentEmails.length = 0;
    const warn = console.warn;
    console.warn = () => {};
    try {
        const token = makeDomain({ id: 88, smtp_user: encrypt('pm-api-token-123') });
        await sendCommentNotification(token, { name: 'Alice', content: 'Hi', post_url: '/p' });
        await sendReplyNotification(token, { email: 'reader@test.com', post_url: '/p' });
        assert.equal(sentEmails.length, 0);
        await assert.rejects(sendTestEmail(token), /Fill in the From address/);
    } finally {
        console.warn = warn;
    }
});

test('sendCommentNotification returns without sending when smtp_host is null', async () => {
    sentEmails.length = 0;
    await sendCommentNotification(makeDomain({ smtp_host: null }), { name: 'Bob', content: 'Hi', post_url: '/p' });
    assert.equal(sentEmails.length, 0);
});

test('sendCommentNotification returns without sending when notify_email is null', async () => {
    sentEmails.length = 0;
    await sendCommentNotification(makeDomain({ notify_email: null }), { name: 'Bob', content: 'Hi', post_url: '/p' });
    assert.equal(sentEmails.length, 0);
});

// --- sendReplyNotification ---

test('sendReplyNotification sends to parentComment.email', async () => {
    sentEmails.length = 0;
    const domain = makeDomain();
    const parent = { name: 'Jane', email: 'jane@test.com', content: '<p>Original</p>', post_url: '/post' };
    const reply  = { name: 'Bob',  content: '<p>Reply</p>',   post_url: '/post' };

    await sendReplyNotification(domain, parent, reply);

    assert.equal(sentEmails.length, 1);
    assert.deepEqual(sentEmails[0].to, { address: 'jane@test.com' }, 'an address object, never parsed as a list');
    assert.match(sentEmails[0].subject, /replied to your comment/);
    assert.match(sentEmails[0].html, /replied to your comment/);
    for (const typed of ['Original', 'Reply', 'Bob', 'Jane']) assert.ok(!sentEmails[0].html.includes(typed), typed);
});

test('sendReplyNotification returns without sending when smtp_host is null', async () => {
    sentEmails.length = 0;
    const domain = makeDomain({ smtp_host: null });
    const parent = { name: 'Jane', email: 'jane@test.com', content: 'Hi', post_url: '/post' };
    const reply  = { name: 'Bob',  content: 'Reply',         post_url: '/post' };

    await sendReplyNotification(domain, parent, reply);

    assert.equal(sentEmails.length, 0);
});

test('sendReplyNotification returns without sending when parentComment.email is falsy', async () => {
    sentEmails.length = 0;
    const domain = makeDomain();
    const parent = { name: 'Jane', email: null, content: 'Hi', post_url: '/post' };
    const reply  = { name: 'Bob',  content: 'Reply',          post_url: '/post' };

    await sendReplyNotification(domain, parent, reply);

    assert.equal(sentEmails.length, 0);
});

// --- sendTestEmail ---

test('sendTestEmail sends to notify_email with correct subject', async () => {
    sentEmails.length = 0;
    await sendTestEmail(makeDomain());

    assert.equal(sentEmails.length, 1);
    assert.equal(sentEmails[0].to, 'admin@test.com');
    assert.match(sentEmails[0].subject, /Test email from Discuss for Test Site/);
    assert.match(sentEmails[0].html, /set up for/);
});

test('sendTestEmail throws when smtp_host is null', async () => {
    await assert.rejects(
        () => sendTestEmail(makeDomain({ smtp_host: null })),
        { message: 'SMTP not configured' },
    );
});

test('sendTestEmail throws when notify_email is null', async () => {
    await assert.rejects(
        () => sendTestEmail(makeDomain({ notify_email: null })),
        { message: 'Notification email not set' },
    );
});

test('notification email escapes a display name', async () => {
    sentEmails.length = 0;
    const name = '<img src=x onerror=alert(1)>';
    await sendCommentNotification(makeDomain(), {
        name,
        content: '<p>Hello!</p>',
        post_url: '/my-post',
    });
    await sendReplyNotification(makeDomain(), {
        name: 'Jane',
        email: 'jane@test.com',
        content: '<p>Original</p>',
        post_url: '/post',
    }, {
        name,
        content: '<p>Reply</p>',
        post_url: '/post',
    });

    assert.equal(sentEmails.length, 2);
    assert.match(sentEmails[0].html, /&lt;img src=x onerror=alert\(1\)&gt;/);
    assert.ok(!sentEmails[1].html.includes('onerror'), 'the reply email carries no names at all');
    for (const email of sentEmails) {
        assert.doesNotMatch(email.html, /<img src=x/);
    }
});

test('notification email escapes the post URL and site name', async () => {
    sentEmails.length = 0;
    const domain = makeDomain({ site_name: '<b>Site</b>' });
    const post_url = '/x"><img src=x onerror=alert(1)>';
    await sendCommentNotification(domain, { name: 'Ann', content: '<p>Hi</p>', post_url });
    await sendReplyNotification(domain, {
        name: 'Jane', email: 'jane@test.com', content: '<p>Original</p>', post_url,
    }, { name: 'Ann', content: '<p>Reply</p>', post_url });

    assert.equal(sentEmails.length, 2);
    for (const email of sentEmails) {
        assert.doesNotMatch(email.html, /<img src=x/);
        assert.doesNotMatch(email.html, /<b>Site<\/b>/);
        assert.match(email.html, /&lt;b&gt;Site&lt;\/b&gt;/);
        assert.match(email.html, /https:\/\/test\.com\/x%22%3E%3Cimg/);
    }
});

// --- Mail that strangers could abuse ---

test('a stored email that is a list of addresses gets no mail', async () => {
    sentEmails.length = 0;
    for (const email of ['a@x.test, b@x.test', 'a@x.test;b@x.test', 'Group: a@x.test, b@x.test;', 'Name <a@x.test>']) {
        await sendReplyNotification(makeDomain(), { email, post_url: '/p' });
    }
    assert.equal(sentEmails.length, 0);
});

test('one address gets at most the daily number of reply emails, and a site can turn them off', async () => {
    sentEmails.length = 0;
    for (let i = 0; i < COMMENTER_EMAILS_PER_DAY + 3; i++) await sendReplyNotification(makeDomain(), { email: 'Jane@test.com', post_url: '/p' });
    assert.equal(sentEmails.length, COMMENTER_EMAILS_PER_DAY);
    sentEmails.length = 0;
    await sendReplyNotification(makeDomain({ notify_commenters: 0 }), { email: 'other@test.com', post_url: '/p' });
    assert.equal(sentEmails.length, 0);
});

test('the site owner gets at most the hourly number of notifications', async () => {
    sentEmails.length = 0;
    const warn = console.warn;
    console.warn = () => {};
    try {
        for (let i = 0; i < OWNER_EMAILS_PER_HOUR + 5; i++) await sendCommentNotification(makeDomain({ id: 77 }), { name: 'A', content: '<p>x</p>', post_url: '/p' });
    } finally {
        console.warn = warn;
    }
    assert.equal(sentEmails.length, OWNER_EMAILS_PER_HOUR);
});

test('a thread key that points elsewhere links to the site in every email', async () => {
    sentEmails.length = 0;
    for (const post_url of ['@evil.example/login', '.evil.example/x', '//evil.example/x']) {
        await sendCommentNotification(makeDomain(), { name: 'A', content: '<p>x</p>', post_url });
        await sendReplyNotification(makeDomain(), { email: `r${sentEmails.length}@test.com`, post_url });
    }
    assert.equal(sentEmails.length, 6);
    for (const email of sentEmails) {
        assert.ok(!email.html.includes('evil.example'), email.html.match(/href="[^"]*"/g)?.join(' '));
        assert.match(email.html, /href="https:\/\/test\.com\/"/);
    }
});

test('SMTP without SSL/TLS must upgrade with STARTTLS, unless it is local or the site allows it', () => {
    assert.equal(transportOptions(makeDomain()).requireTLS, true);
    assert.equal(transportOptions(makeDomain()).connectionTimeout, 10000);
    assert.equal(transportOptions(makeDomain({ smtp_secure: 1, smtp_port: 465 })).requireTLS, false);
    assert.equal(transportOptions(makeDomain({ smtp_host: encrypt('localhost') })).requireTLS, false);
    assert.equal(transportOptions(makeDomain({ smtp_allow_insecure: 1 })).requireTLS, false);
});
