import db from './db/index.js';
import argon2 from 'argon2';
import readline from 'readline';

// npm run setup                       creates an admin.
// npm run setup -- --reset <username>  sets a new password for an existing admin
//                                      and signs them out everywhere.

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const question = (query) => new Promise(resolve => rl.question(query, resolve));

// Asks without showing what's typed.
function hidden(query) {
    return new Promise(resolve => {
        const write = rl._writeToOutput.bind(rl);
        rl._writeToOutput = (text) => write(text.startsWith(query) ? text : '');
        rl.question(query, (answer) => {
            rl._writeToOutput = write;
            process.stdout.write('\n');
            resolve(answer);
        });
    });
}

async function newPassword() {
    const password = await hidden('Password: ');
    const again = await hidden('Password again: ');
    if (!password || password !== again) {
        console.error(password ? 'The passwords are different.' : 'A password is required.');
        process.exit(1);
    }
    if (password.length < 12) {
        console.error('Use a password of at least 12 characters.');
        process.exit(1);
    }
    return argon2.hash(password);
}

async function create() {
    console.log('--- Discuss Admin Setup ---');
    const username = (await question('Admin Username: ')).trim();
    const email = (await question('Admin Email: ')).trim();
    if (!username || !email) {
        console.error('All fields are required.');
        process.exit(1);
    }
    const hash = await newPassword();
    const now = Date.now();
    try {
        db.prepare(`
            INSERT INTO admins (username, email, password, created_at, updated_at, role)
            VALUES (?, ?, ?, ?, ?, 'admin')
        `).run(username, email, hash, now, now);
        console.log('Admin user created successfully.');
    } catch (err) {
        console.error(err.message.includes('UNIQUE constraint failed')
            ? 'An admin with this username or email already exists. To set a new password, run: npm run setup -- --reset <username>'
            : `Error creating admin: ${err.message}`);
        process.exitCode = 1;
    }
}

async function reset(username) {
    const admin = db.prepare('SELECT id FROM admins WHERE username = ?').get(username);
    if (!admin) {
        console.error(`There's no admin called ${username}.`);
        process.exit(1);
    }
    console.log(`Setting a new password for ${username}.`);
    const hash = await newPassword();
    db.prepare('UPDATE admins SET password = ?, token_version = COALESCE(token_version, 0) + 1, updated_at = ? WHERE id = ?')
        .run(hash, Date.now(), admin.id);
    console.log('Password changed. Every session of this admin is signed out.');
}

const args = process.argv.slice(2);
const at = args.indexOf('--reset');
try {
    if (at !== -1) {
        if (!args[at + 1]) {
            console.error('Usage: npm run setup -- --reset <username>');
            process.exit(1);
        }
        await reset(args[at + 1]);
    } else {
        await create();
    }
} finally {
    rl.close();
}
