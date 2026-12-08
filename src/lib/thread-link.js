// A thread key is whatever the site owner set, usually the page's path. Links
// built from it go in emails, the dashboard, and spam checks, so a key that
// would point somewhere else (such as "@evil.example/x") links to the site's
// home page instead.
export function threadLink(site, key) {
    const root = `https://${site.domain}/`;
    let origin;
    try {
        origin = new URL(root).origin;
    } catch {
        return root;
    }
    if (typeof key === 'string' && key.startsWith('/')) {
        try {
            const url = new URL(key, root);
            if (url.origin === origin) return url.href;
        } catch {}
    }
    return root;
}

// Trailing slashes are dropped so /post and /post/ are one thread. The home
// page's key stays "/".
export function normaliseThreadKey(key) {
    if (typeof key !== 'string') return key;
    const trimmed = key.replace(/\/+$/, '');
    return trimmed || (key ? '/' : '');
}
