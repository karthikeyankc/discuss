// A site's domain is matched against the hostname browsers send, which is
// always lowercase and has no scheme, port, or path. So "https://Example.com/"
// is stored as "example.com". Returns the hostname, or null when the input
// isn't one.
export function normaliseDomain(input) {
    if (typeof input !== 'string') return null;
    const trimmed = input.trim();
    if (!trimmed || /\s/.test(trimmed)) return null;
    let url;
    try {
        url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    } catch {
        return null;
    }
    if (url.username || url.password || url.port || url.search || url.hash) return null;
    if (url.pathname !== '/' && url.pathname !== '') return null;
    const host = url.hostname.toLowerCase().replace(/\.$/, '');
    if (!host || !/^[a-z0-9.-]+$|^\[[0-9a-f:]+\]$/.test(host)) return null;
    return host;
}
