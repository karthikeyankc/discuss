import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareComment, renderComment } from '../src/lib/comment-pipeline.js';

const site = { id: 1, blocked_words: JSON.stringify(['spamword']) };

test('renderComment renders Markdown to sanitised HTML', async () => {
    const html = await renderComment(site, '**hi** <script>alert(1)</script>');
    assert.match(html, /<strong>hi<\/strong>/);
    assert.doesNotMatch(html, /<script/);
});

test('prepareComment trims the Markdown it stores and renders', async () => {
    const out = await prepareComment({ site, raw: '  hello  \n', by: 'visitor' });
    assert.equal(out.contentRaw, 'hello');
    assert.equal(out.content.trim(), '<p>hello</p>');
});

test('prepareComment allows a clean comment from a visitor', async () => {
    const out = await prepareComment({ site, raw: 'a clean comment', by: 'visitor' });
    assert.equal(out.verdict, 'allow');
});

test('prepareComment holds a visitor comment with a blocked word', async () => {
    const out = await prepareComment({ site, raw: 'this has SpamWord in it', by: 'visitor' });
    assert.equal(out.verdict, 'pending');
});

test('prepareComment skips moderation checks for an admin', async () => {
    const out = await prepareComment({ site, raw: 'this has spamword in it', by: 'admin' });
    assert.equal(out.verdict, 'allow');
});

test('prepareComment treats missing text as empty', async () => {
    const out = await prepareComment({ site, raw: undefined, by: 'visitor' });
    assert.equal(out.contentRaw, '');
});
