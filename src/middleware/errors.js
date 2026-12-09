// The widget and the dashboard read every API answer as JSON, so an error from
// the API is JSON too. Unexpected errors are logged, and the visitor only sees
// a generic message.
export function jsonErrors(err, req, res, next) {
    if (res.headersSent) return next(err);
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'The request body is not valid JSON' });
    }
    if (err.type === 'entity.too.large') {
        return res.status(413).json({ error: 'The request is too large' });
    }
    if (err.status >= 400 && err.status < 500 && err.expose) {
        return res.status(err.status).json({ error: err.message });
    }
    console.error(`${req.method} ${req.originalUrl}:`, err);
    res.status(500).json({ error: 'Something went wrong on the server' });
}

export function apiNotFound(req, res) {
    res.status(404).json({ error: 'Not found' });
}
