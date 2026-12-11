import { test } from 'node:test';
import assert from 'node:assert/strict';
import argon2 from 'argon2';
import { createTestDb, seedTestDb } from './helpers/db.js';
import { createFirstAdmin } from '../src/lib/first-admin.js';

const ENV = { ADMIN_USERNAME: 'owner', ADMIN_EMAIL: 'owner@example.com', ADMIN_PASSWORD: 'a long enough password' };

test('creates the first admin from the environment, with a hashed password', async () => {
    const db = createTestDb();
    const result = await createFirstAdmin(db, ENV);
    assert.deepEqual(result, { created: 'owner', problem: null });
    const admin = db.prepare('SELECT * FROM admins').get();
    assert.equal(admin.username, 'owner');
    assert.equal(admin.email, 'owner@example.com');
    assert.equal(admin.role, 'admin');
    assert.notEqual(admin.password, ENV.ADMIN_PASSWORD);
    assert.ok(await argon2.verify(admin.password, ENV.ADMIN_PASSWORD));
});

test('does nothing without the variables', async () => {
    const db = createTestDb();
    assert.deepEqual(await createFirstAdmin(db, {}), { created: null, problem: null });
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM admins').get().n, 0);
});

test('never touches an existing admin, even with different variables', async () => {
    const db = createTestDb();
    await seedTestDb(db);
    const before = db.prepare('SELECT * FROM admins').all();
    assert.deepEqual(await createFirstAdmin(db, ENV), { created: null, problem: null });
    assert.deepEqual(await createFirstAdmin(db, { ADMIN_USERNAME: 'x' }), { created: null, problem: null });
    assert.deepEqual(db.prepare('SELECT * FROM admins').all(), before);
});

test('runs once, so a restart with the same variables changes nothing', async () => {
    const db = createTestDb();
    await createFirstAdmin(db, ENV);
    const before = db.prepare('SELECT * FROM admins').all();
    assert.deepEqual(await createFirstAdmin(db, { ...ENV, ADMIN_PASSWORD: 'another long password' }), { created: null, problem: null });
    assert.deepEqual(db.prepare('SELECT * FROM admins').all(), before);
});

test('names what is wrong instead of creating an admin nobody can use', async () => {
    const cases = [
        [{ ADMIN_USERNAME: 'owner' }, /ADMIN_EMAIL and ADMIN_PASSWORD must be set too/],
        [{ ...ENV, ADMIN_PASSWORD: 'short' }, /at least 12 characters/],
        [{ ...ENV, ADMIN_EMAIL: 'a@example.com, b@example.com' }, /one email address/],
        [{ ...ENV, ADMIN_USERNAME: '   ' }, /1 to 64 characters/],
    ];
    for (const [env, message] of cases) {
        const db = createTestDb();
        const result = await createFirstAdmin(db, env);
        assert.equal(result.created, null);
        assert.match(result.problem, message);
        assert.equal(db.prepare('SELECT COUNT(*) AS n FROM admins').get().n, 0);
    }
});
