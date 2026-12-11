import argon2 from 'argon2';
import { isSingleEmail } from './email-address.js';

const VARS = ['ADMIN_USERNAME', 'ADMIN_EMAIL', 'ADMIN_PASSWORD'];

// Creates the first admin from ADMIN_USERNAME, ADMIN_EMAIL, and ADMIN_PASSWORD,
// for hosts where nobody can type into `npm run setup`, such as a deploy button
// or a server's startup script. It only acts while there's no admin at all, so
// changing the variables later never changes an existing account.
//
// Returns { created, problem }. A problem stops the start, so a typo shows up in
// the log instead of leaving a server nobody can sign in to.
export async function createFirstAdmin(db, env) {
    const set = VARS.filter((name) => env[name]);
    if (set.length === 0) return { created: null, problem: null };

    const count = db.prepare('SELECT COUNT(*) AS n FROM admins').get().n;
    if (count > 0) return { created: null, problem: null };

    if (set.length < VARS.length) {
        const missing = VARS.filter((name) => !env[name]).join(' and ');
        return { created: null, problem: `${missing} must be set too, to create the first admin.` };
    }
    const username = env.ADMIN_USERNAME.trim();
    const email = env.ADMIN_EMAIL.trim();
    if (!username || username.length > 64) return { created: null, problem: 'ADMIN_USERNAME must be 1 to 64 characters.' };
    if (!email || !isSingleEmail(email)) return { created: null, problem: 'ADMIN_EMAIL must be one email address.' };
    if (env.ADMIN_PASSWORD.length < 12) return { created: null, problem: 'ADMIN_PASSWORD must be at least 12 characters.' };

    const hash = await argon2.hash(env.ADMIN_PASSWORD);
    const now = Date.now();
    db.prepare(`
        INSERT INTO admins (username, email, password, created_at, updated_at, role)
        VALUES (?, ?, ?, ?, ?, 'admin')
    `).run(username, email, hash, now, now);
    return { created: username, problem: null };
}
