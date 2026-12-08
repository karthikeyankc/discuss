import sax from 'sax';

// Reads a WordPress export (WXR), the file Tools → Export produces. Each post or
// page is an RSS <item> with its <link>, and its comments are <wp:comment>
// elements inside it. The wp namespace ends in the WXR version (1.0, 1.1, 1.2).

const isWp = uri => uri?.startsWith('http://wordpress.org/export/');

export function parseWordPress(stream) {
    return new Promise((resolve, reject) => {
        const parser = sax.createStream(true, { xmlns: true, trim: false });
        const comments = [];
        const path = [];
        let site = '';
        let link = null;
        let comment = null;
        let text = '';

        parser.on('opentag', node => {
            path.push(node.local);
            text = '';
            if (node.local === 'item' && !node.uri) link = '';
            if (link !== null && node.local === 'comment' && isWp(node.uri)) comment = {};
        });
        parser.on('text', t => { text += t; });
        parser.on('cdata', t => { text += t; });
        parser.on('closetag', () => {
            const name = path.pop();
            const parent = path[path.length - 1];
            if (comment && name !== 'comment') {
                comment[name] = text;
            } else if (comment && name === 'comment') {
                comments.push({ ...comment, link });
                comment = null;
            } else if (link !== null && name === 'link' && parent === 'item') {
                link = text.trim();
            } else if (name === 'item') {
                link = null;
            } else if (parent === 'channel' && (name === 'base_site_url' || (name === 'link' && !site))) {
                site = text.trim();
            }
            text = '';
        });
        parser.on('error', reject);
        parser.on('end', () => resolve(comments.map(c => toRecord(c, site))));
        stream.on('error', reject);
        stream.pipe(parser);
    });
}

// WordPress comment IDs are only unique within one blog, so a ref carries the blog's address.
const ref = (site, id) => (id > 0 ? `wordpress:${site}:${id}` : null);

// Plain comments and product reviews. Other types (block notes, WooCommerce order
// notes, and so on) aren't public comments.
const COMMENT_TYPES = new Set(['', 'comment', 'review']);

function toRecord(c, site) {
    const approved = (c.comment_approved || '').trim();
    const type = (c.comment_type || '').trim();
    let status = 'pending';
    if (type === 'pingback' || type === 'trackback') status = 'pingback';
    else if (!COMMENT_TYPES.has(type)) status = 'other';
    else if (approved === '1') status = 'approved';
    else if (approved === 'spam') status = 'spam';
    else if (approved === 'trash' || approved === 'post-trashed') status = 'deleted';

    // Some importers write a zero GMT date. The site's local time is close enough then.
    let date = (c.comment_date_gmt || '').trim();
    if (!date || date.startsWith('0000')) date = (c.comment_date || '').trim();

    return {
        ref: ref(site, parseInt(c.comment_id, 10)),
        parentRef: ref(site, parseInt(c.comment_parent, 10)),
        url: c.link || '',
        raw: toMarkdown(c.comment_content || ''),
        createdAt: Date.parse(`${date.replace(' ', 'T')}Z`),
        name: (c.comment_author || '').trim(),
        email: (c.comment_author_email || '').trim(),
        status,
    };
}

// WordPress comments are plain text with a little HTML, shown with a blank line as
// a new paragraph and a single line break as a <br>. Discuss stores Markdown, so
// anything Markdown would treat as syntax (a "2010." that would start a list, a
// "#" that would make a heading, *stars*) is escaped. HTML tags are left alone,
// so links still work, and two trailing spaces turn a single line break into a <br>.
export function toMarkdown(text) {
    return text
        .replace(/\r\n?/g, '\n')
        .trim()
        .split('\n')
        .map(line => line
            .replace(/^[ \t]+/, '')
            .split(/(<[^>]*>)/)
            .map((part, i) => (i % 2 ? part : part.replace(/[\\`*_[\]|~]/g, '\\$&')))
            .join('')
            .replace(/^([#>+=-])/, '\\$1')
            .replace(/^(\d+)([.)])/, '$1\\$2'))
        .join('\n')
        .replace(/([^\n])\n(?!\n)/g, '$1  \n');
}
