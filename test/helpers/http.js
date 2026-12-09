import { createApp } from '../../src/app.js';
import { generateToken } from '../../src/middleware/auth.js';
import { createTestDb, seedTestDb } from './db.js';

// Starts the real app, as server.js builds it, on a free port with a fresh
// seeded database. `call` returns the status, the parsed JSON (or null), the raw
// text, and the headers, so a failing assertion can show what came back.
export async function startApp({ limits = false, db } = {}) {
    db ??= createTestDb();
    const { adminId, domainId } = await seedTestDb(db);
    const app = createApp(db, { limits });
    const server = await new Promise((resolve, reject) => {
        const s = app.listen(0, '127.0.0.1', err => err ? reject(err) : resolve(s));
    });
    const origin = `http://127.0.0.1:${server.address().port}`;
    const cookie = `admin_token=${generateToken(adminId)}`;
    const json = { 'Content-Type': 'application/json' };
    const visitor = { ...json, Origin: 'https://example.com' };
    const admin = { ...json, Cookie: cookie, 'Sec-Fetch-Site': 'same-origin' };

    async function call(method, path, body, headers = visitor) {
        const res = await fetch(origin + path, {
            method,
            headers,
            body: body === undefined || body === null ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
        });
        const text = await res.text();
        let parsed = null;
        try { parsed = JSON.parse(text); } catch {}
        return { status: res.status, body: parsed, text, headers: res.headers };
    }

    async function close() {
        server.closeAllConnections();
        await new Promise(resolve => server.close(resolve));
    }

    return { db, adminId, domainId, origin, call, close, admin, visitor, cookie };
}
