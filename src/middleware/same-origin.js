// The dashboard API is only called by the dashboard, which this server serves
// itself. A browser marks every request with Sec-Fetch-Site, so a write started
// by a page on another origin (a script on a registered site, or a plain HTML
// form) is refused. Requiring JSON bodies, or XML for an import, covers older
// browsers that don't send the header, since a cross-origin page can't send
// either without CORS allowing it.
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function requireSameOriginWrites(req, res, next) {
    if (SAFE_METHODS.has(req.method)) return next();

    const fetchSite = req.headers['sec-fetch-site'];
    if (fetchSite && fetchSite !== 'same-origin') {
        return res.status(403).json({ error: 'Cross-origin request refused' });
    }

    const type = req.headers['content-type'];
    if (type && !/^application\/(json|xml)\b|^text\/xml\b/i.test(type)) {
        return res.status(415).json({ error: 'Requests must be JSON' });
    }

    next();
}
