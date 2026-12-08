import sax from 'sax';

// Reads a Disqus export (https://help.disqus.com/en/articles/1717164-comments-export).
// The file lists every thread, then every post. A post points at its thread and its
// parent by their dsq:id attributes, and its message is HTML.

const DISQUS = 'http://disqus.com';
const INTERNALS = 'http://disqus.com/disqus-internals';

export function parseDisqus(stream) {
    return new Promise((resolve, reject) => {
        const parser = sax.createStream(true, { xmlns: true, trim: false });
        const threads = new Map();
        const posts = [];
        const path = [];
        let thread = null;
        let post = null;
        let text = '';

        const dsqId = node => node.attributes['dsq:id']?.value
            ?? Object.values(node.attributes).find(a => a.uri === INTERNALS && a.local === 'id')?.value;

        parser.on('opentag', node => {
            path.push(node.local);
            text = '';
            if (node.uri !== DISQUS) return;
            if (path.length === 2 && node.local === 'thread') thread = { ref: dsqId(node), link: '', deleted: false };
            if (path.length === 2 && node.local === 'post') post = { ref: dsqId(node), threadRef: null, parentRef: null, html: '', createdAt: '', name: '', email: '', deleted: false, spam: false };
            if (post && path.length === 3 && node.local === 'thread') post.threadRef = dsqId(node);
            if (post && path.length === 3 && node.local === 'parent') post.parentRef = dsqId(node);
        });
        parser.on('text', t => { text += t; });
        parser.on('cdata', t => { text += t; });
        parser.on('closetag', () => {
            const name = path.pop();
            const value = text.trim();
            if (thread && path.length === 2) {
                if (name === 'link') thread.link = value;
                if (name === 'isDeleted') thread.deleted = value === 'true';
            } else if (thread && path.length === 1 && name === 'thread') {
                threads.set(thread.ref, thread);
                thread = null;
            } else if (post && path.length === 2) {
                if (name === 'message') post.html = text;
                if (name === 'createdAt') post.createdAt = value;
                if (name === 'isDeleted') post.deleted = value === 'true';
                if (name === 'isSpam') post.spam = value === 'true';
            } else if (post && path.length === 3 && path[2] === 'author') {
                if (name === 'name') post.name = value;
                if (name === 'email') post.email = value;
            } else if (post && path.length === 1 && name === 'post') {
                posts.push(post);
                post = null;
            }
            text = '';
        });
        parser.on('error', reject);
        parser.on('end', () => resolve(toRecords(threads, posts)));
        stream.on('error', reject);
        stream.pipe(parser);
    });
}

function toRecords(threads, posts) {
    return posts.map(p => {
        const t = threads.get(p.threadRef);
        let status = 'approved';
        if (!t || !t.link) status = 'no-thread';
        else if (t.deleted || p.deleted) status = 'deleted';
        else if (p.spam) status = 'spam';
        return {
            ref: p.ref ? `disqus:${p.ref}` : null,
            parentRef: p.parentRef ? `disqus:${p.parentRef}` : null,
            url: t?.link || '',
            raw: p.html.trim(),
            createdAt: Date.parse(p.createdAt),
            name: p.name,
            email: p.email,
            status,
        };
    });
}
