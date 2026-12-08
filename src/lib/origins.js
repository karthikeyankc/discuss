// The widget posts with the site owner's dashboard cookie, so the owner's own
// comments get the Author badge. That cookie counts only from an origin that
// can't be another site on the same hostname: the dashboard itself, https on
// the default port, localhost, or an exact entry in the site's allowed origins.
export function trustsAdminCookie(req, site) {
    const origin = req.headers.origin;
    if (!origin) return true;
    let url;
    try {
        url = new URL(origin);
    } catch {
        return false;
    }
    const host = req.headers.host;
    if (host && (origin === `https://${host}` || origin === `http://${host}`)) return true;
    if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return true;
    if (url.protocol === 'https:' && !url.port) return true;
    return Boolean(site?.allowed_origins?.split('\n').map(s => s.trim()).includes(origin));
}
