import { test } from 'node:test';
import assert from 'node:assert/strict';

test('a visitor display name cannot inject markup into the comment header', async () => {
    globalThis.window = {
        location: { origin: 'http://comments.test', pathname: '/post' },
    };
    globalThis.document = {
        currentScript: null,
        documentElement: {},
        body: {},
        head: { appendChild() {} },
        getElementById() { return null; },
        createElement() {
            return { style: {}, appendChild() {}, removeChild() {} };
        },
    };
    globalThis.fetch = async () => {
        throw new Error('offline');
    };

    const { DiscussWidget } = await import('../src/client/core.js');
    const widget = new DiscussWidget({
        container: { innerHTML: '', style: { setProperty() {} }, addEventListener() {} },
        serverUrl: 'http://comments.test',
        postUrl: '/post',
    });

    const name = '<img src=x onerror=alert(1)>';
    const avatar = 'https://www.gravatar.com/avatar/abc?d=404" onerror="alert(1)';
    const html = widget.renderComment({
        id: 7,
        name,
        avatar,
        content: '<p>ok</p>',
        created_at: Date.now(),
        children: [],
        parent_id: 0,
    }, 3, '<svg onload=alert(1)>', 4);

    assert.match(html, /&lt;svg onload=alert\(1\)&gt;<\/a>ok/);
    assert.doesNotMatch(html, /<img src=x/);
    assert.doesNotMatch(html, /<svg onload/);
    assert.doesNotMatch(html, /onerror="alert/);
    assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
    assert.match(html, /&lt;svg onload=alert\(1\)&gt;/);
    assert.match(html, /src="https:\/\/www\.gravatar\.com\/avatar\/abc\?d=404&quot; onerror=&quot;alert\(1\)"/);
});

test('the widget form escapes the placeholder and honeypot question', async () => {
    const { DiscussWidget } = await import('../src/client/core.js');
    const widget = new DiscussWidget({
        container: { innerHTML: '', style: { setProperty() {} }, addEventListener() {} },
        serverUrl: 'http://comments.test',
        postUrl: '/post',
        placeholder: '"><img src=x onerror=alert(1)>',
    });
    widget.config = { honeypot_question: '"><svg onload=alert(1)>' };
    const html = widget.renderForm(0);

    assert.doesNotMatch(html, /<img src=x/);
    assert.doesNotMatch(html, /<svg onload/);
    assert.match(html, /placeholder="&quot;&gt;&lt;img src=x onerror=alert\(1\)&gt;"/);
    assert.match(html, /placeholder="&quot;&gt;&lt;svg onload=alert\(1\)&gt;"/);
});
