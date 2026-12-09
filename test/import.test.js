import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createTestDb, seedTestDb } from './helpers/db.js';
import { detectFormat, parseExport, importComments, threadPath } from '../src/lib/import/index.js';
import { toMarkdown } from '../src/lib/import/wordpress.js';
import { renderMarkdown } from '../src/lib/render.js';

const DISQUS = fileURLToPath(new URL('./fixtures/import/disqus.xml', import.meta.url));
const WORDPRESS = fileURLToPath(new URL('./fixtures/import/wordpress.xml', import.meta.url));

async function freshSite() {
    const db = createTestDb();
    const { domainId } = await seedTestDb(db);
    const site = db.prepare('SELECT * FROM domains WHERE id = ?').get(domainId);
    return { db, site };
}

const rows = db => db.prepare('SELECT * FROM comments ORDER BY created_at').all();

test('detectFormat tells Disqus and WordPress exports apart', () => {
    assert.equal(detectFormat(fs.readFileSync(DISQUS, 'utf8')), 'disqus');
    assert.equal(detectFormat(fs.readFileSync(WORDPRESS, 'utf8')), 'wordpress');
    assert.equal(detectFormat('<rss></rss>'), null);
});

test('threadPath keeps only the path, without trailing slashes', () => {
    assert.equal(threadPath('https://old.example.org/posts/a/?utm=x#c1'), '/posts/a');
    assert.equal(threadPath('not a url'), '');
    // The home page is "/", as the widget stores it, so its comments aren't skipped.
    assert.equal(threadPath('https://old.example.org/'), '/');
    assert.equal(threadPath('https://old.example.org'), '/');
});

test('a dry run reports what it would import and writes nothing', async () => {
    const { db, site } = await freshSite();
    const records = await parseExport(fs.readFileSync(DISQUS), 'disqus');
    const summary = await importComments(db, { site, records });
    assert.equal(summary.found, 6);
    assert.equal(summary.imported, 3);
    assert.equal(rows(db).length, 0);
});

test('Disqus import keeps the thread, skips spam and deleted comments, and moves orphaned replies up', async () => {
    const { db, site } = await freshSite();
    const records = await parseExport(fs.readFileSync(DISQUS), 'disqus');
    const summary = await importComments(db, { site, records, write: true, authorEmail: 'sam@example.org' });

    assert.equal(summary.imported, 3);
    assert.deepEqual(summary.skipped, { deleted: 2, spam: 1 });
    assert.equal(summary.movedUp, 1);

    const [lina, sam, omar] = rows(db);
    assert.equal(lina.post_url, '/posts/riding-in-wind');
    assert.equal(lina.created_at, Date.parse('2019-04-02T08:00:00Z'));
    assert.equal(lina.email, '', 'emails are only kept when asked');
    assert.match(lina.avatar, /^https:\/\/www\.gravatar\.com\/avatar\/[0-9a-f]{32}\?d=404$/, 'a Gravatar, the same as a new comment');
    assert.equal(lina.reply_count, 1);
    assert.match(lina.content, /<a href="https:\/\/example.net\/tips" rel="nofollow noopener" target="_blank">my tips<\/a>/);

    assert.equal(sam.parent_id, lina.id);
    assert.equal(sam.is_author, 1, 'the owner is matched by email, ignoring case');
    assert.equal(lina.is_author, 0);

    // Omar replied to Ben's deleted reply to Sam, so Omar's reply moves up to Sam.
    assert.equal(omar.parent_id, sam.id);
    assert.equal(sam.reply_count, 1);
    assert.ok(!omar.content.includes('<script'), 'imported HTML is sanitised like any comment');
    assert.equal(omar.is_approved, 1);
});

test('importing the same export twice adds nothing the second time', async () => {
    const { db, site } = await freshSite();
    const records = await parseExport(fs.readFileSync(DISQUS), 'disqus');
    await importComments(db, { site, records, write: true });
    const again = await importComments(db, { site, records: await parseExport(fs.readFileSync(DISQUS), 'disqus'), write: true });
    assert.equal(again.imported, 0);
    assert.equal(again.alreadyImported, 3);
    assert.equal(rows(db).length, 3);
});

test('WordPress import keeps line breaks, holds unapproved comments, and skips pingbacks, spam, and trash', async () => {
    const { db, site } = await freshSite();
    const records = await parseExport(fs.readFileSync(WORDPRESS), 'wordpress');
    const summary = await importComments(db, { site, records, write: true });

    assert.equal(summary.found, 5);
    assert.equal(summary.imported, 2);
    assert.equal(summary.pending, 1);
    assert.deepEqual(summary.skipped, { pingbacks: 1, spam: 1, deleted: 1 });

    const [ravi, jo] = rows(db);
    assert.equal(ravi.post_url, '/2020/05/first-overnighter');
    assert.equal(ravi.created_at, Date.parse('2020-05-03T10:00:00Z'));
    assert.equal(ravi.content, '<p>Loved this.<br />\nDid you carry a stove?</p>\n<p>Asking for <a href="https://example.net" rel="nofollow noopener" target="_blank">a friend</a>.</p>\n');
    assert.equal(ravi.is_approved, 1);
    assert.equal(jo.parent_id, ravi.id);
    assert.equal(jo.is_approved, 0, 'a comment waiting for approval in WordPress waits in Discuss too');
});

test('a reply dated before its parent is still imported under it', async () => {
    const { db, site } = await freshSite();
    const base = { url: 'https://example.com/p/', name: 'A', email: '', status: 'approved' };
    const records = [
        { ...base, ref: 'x:2', parentRef: 'x:1', raw: 'reply', createdAt: 1000 },
        { ...base, ref: 'x:1', parentRef: null, raw: 'parent', createdAt: 2000 },
    ];
    await importComments(db, { site, records, write: true });
    const [reply, parent] = rows(db);
    assert.equal(reply.parent_id, parent.id);
});

test('keepEmails stores the commenters\' emails', async () => {
    const { db, site } = await freshSite();
    await importComments(db, { site, records: await parseExport(fs.readFileSync(DISQUS), 'disqus'), write: true, keepEmails: true });
    assert.equal(rows(db)[0].email, 'lina@example.net');
});

// --- Broken and awkward exports ---

const base = { url: 'https://example.com/p/', name: 'A', email: '', raw: 'text', status: 'approved' };
const rec = (ref, parentRef, extra = {}) => ({ ...base, ref, parentRef, createdAt: Number(ref.split(':')[1]) * 1000, ...extra });

async function withTimeout(promise) {
    let timer;
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('import hung')), 2000); });
    try { return await Promise.race([promise, timeout]); } finally { clearTimeout(timer); }
}

test('a left-out comment that replies to itself does not hang the import', async () => {
    const { db, site } = await freshSite();
    const records = [rec('x:1', 'x:1', { status: 'spam' }), rec('x:2', 'x:1')];
    const summary = await withTimeout(importComments(db, { site, records, write: true }));
    assert.equal(summary.imported, 1);
    assert.equal(rows(db)[0].parent_id, 0);
});

test('left-out comments that reply to each other in a loop do not hang the import', async () => {
    const { db, site } = await freshSite();
    const records = [rec('x:1', 'x:2', { status: 'deleted' }), rec('x:2', 'x:1', { status: 'deleted' }), rec('x:3', 'x:1')];
    const summary = await withTimeout(importComments(db, { site, records, write: true }));
    assert.equal(summary.imported, 1);
    assert.equal(rows(db)[0].parent_id, 0);
});

test('imported comments that reply to each other in a loop are all imported', async () => {
    const { db, site } = await freshSite();
    const records = [rec('x:1', 'x:2'), rec('x:2', 'x:1'), rec('x:3', 'x:3')];
    const summary = await withTimeout(importComments(db, { site, records, write: true }));
    assert.equal(summary.imported, 3);
});

test('comments without an id are left out, and a repeated id counts once', async () => {
    const { db, site } = await freshSite();
    const records = [rec('x:1', null), { ...rec('x:2', null), ref: null }, rec('x:1', null)];
    const dry = await importComments(db, { site, records });
    const real = await importComments(db, { site, records, write: true });
    assert.equal(dry.imported, 1);
    assert.equal(real.imported, 1, 'the dry run and the import agree');
    assert.deepEqual(real.skipped, { 'without an id': 1, duplicate: 1 });
});

test('a reply never attaches to a comment on another page', async () => {
    const { db, site } = await freshSite();
    const records = [rec('x:1', null), rec('x:2', 'x:1', { url: 'https://example.com/other/' })];
    await importComments(db, { site, records, write: true });
    assert.ok(rows(db).every(r => r.parent_id === 0));
});

test('a reply to an imported comment that was deleted since becomes a comment of its own', async () => {
    const { db, site } = await freshSite();
    await importComments(db, { site, records: [rec('x:1', null)], write: true });
    db.prepare('UPDATE comments SET is_deleted = 1').run();
    await importComments(db, { site, records: [rec('x:1', null), rec('x:2', 'x:1')], write: true });
    assert.equal(db.prepare("SELECT parent_id FROM comments WHERE import_ref = 'x:2'").get().parent_id, 0);
});

test('two WordPress blogs with the same comment ids both import', async () => {
    const { db, site } = await freshSite();
    const first = fs.readFileSync(WORDPRESS, 'utf8');
    const second = first.replaceAll('https://fieldnotes.example', 'https://other.example');
    await importComments(db, { site, records: await parseExport(Buffer.from(first), 'wordpress'), write: true });
    const again = await importComments(db, { site, records: await parseExport(Buffer.from(second), 'wordpress'), write: true });
    assert.equal(again.imported, 2);
    assert.equal(again.alreadyImported, 0);
});

test('WordPress text that looks like Markdown stays as written', () => {
    const html = text => renderMarkdown(toMarkdown(text));
    assert.match(html('2010. What a year that was.'), /<p>2010\. What a year that was\.<\/p>/);
    assert.match(html('# of riders was 3'), /<p># of riders was 3<\/p>/);
    assert.match(html('I *really* mean it_now'), /I \*really\* mean it_now/);
    assert.match(html('> not a quote'), /<p>&gt; not a quote<\/p>/);
    assert.match(html('    indented'), /<p>indented<\/p>/);
    assert.match(html('See <a href="https://example.com/a_b*c">this</a>'), /href="https:\/\/example.com\/a_b\*c"/);
});

test('WordPress dates fall back to local time, and trashed posts and notes stay out', async () => {
    const xml = fs.readFileSync(WORDPRESS, 'utf8')
        .replace('<wp:comment_date_gmt><![CDATA[2020-05-03 10:00:00]]></wp:comment_date_gmt>', '<wp:comment_date_gmt><![CDATA[0000-00-00 00:00:00]]></wp:comment_date_gmt>')
        .replace('<wp:comment_approved><![CDATA[0]]></wp:comment_approved>', '<wp:comment_approved><![CDATA[post-trashed]]></wp:comment_approved>')
        .replace('<wp:comment_type><![CDATA[comment]]></wp:comment_type>', '<wp:comment_type><![CDATA[comment]]></wp:comment_type>')
        .replace("<wp:comment_content><![CDATA[spam]]></wp:comment_content>\n      <wp:comment_approved><![CDATA[spam]]></wp:comment_approved>",
                 "<wp:comment_content><![CDATA[Private note]]></wp:comment_content>\n      <wp:comment_approved><![CDATA[1]]></wp:comment_approved>\n      <wp:comment_type><![CDATA[note]]></wp:comment_type>");
    const records = await parseExport(Buffer.from(xml), 'wordpress');
    const ravi = records.find(r => r.name === 'Ravi');
    assert.equal(ravi.createdAt, Date.parse('2020-05-03T15:30:00Z'));
    assert.equal(records.find(r => r.name === 'Jo').status, 'deleted');
    assert.equal(records.find(r => r.name === 'Bot').status, 'other');
});

test('detectFormat reads the root element, not a mention of Disqus in a post', () => {
    const wp = fs.readFileSync(WORDPRESS, 'utf8').replace('<title>Field Notes</title>', '<title>Moving off http://disqus.com</title>');
    assert.equal(detectFormat(wp), 'wordpress');
});
