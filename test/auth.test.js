import { test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret-for-auth-tests';

const { generateToken, buildAuthenticateAdmin, verifyAdminToken } = await import('../src/middleware/auth.js');
const { checkSecrets } = await import('../src/config.js');
const { createTestDb, seedTestDb } = await import('./helpers/db.js');

const db = createTestDb();
const { adminId } = await seedTestDb(db);
const authenticateAdmin = buildAuthenticateAdmin(db);

// --- generateToken ---

test('generateToken returns a signed JWT', () => {
    const token = generateToken(42);
    const decoded = jwt.verify(token, 'test-secret-for-auth-tests');
    assert.equal(decoded.id, 42);
});

test('generateToken expires in 1 day', () => {
    const token = generateToken(1);
    const decoded = jwt.decode(token);
    const ttl = decoded.exp - decoded.iat;
    assert.equal(ttl, 86400);
});

// --- authenticateAdmin middleware ---

function mockRes() {
    const res = {};
    res.status = (code) => { res.statusCode = code; return res; };
    res.json = (body) => { res.body = body; return res; };
    return res;
}

test('authenticateAdmin calls next() with a valid token', () => {
    const token = generateToken(adminId);
    const req = { cookies: { admin_token: token } };
    const res = mockRes();
    let called = false;
    authenticateAdmin(req, res, () => { called = true; });
    assert.ok(called);
    assert.equal(req.adminId, adminId);
});

test('a token signed before the admin signed out, or for an admin that no longer exists, is refused', () => {
    const token = generateToken(adminId);
    assert.equal(verifyAdminToken(db, token), adminId);
    db.prepare('UPDATE admins SET token_version = token_version + 1 WHERE id = ?').run(adminId);
    assert.equal(verifyAdminToken(db, token), null);
    assert.equal(verifyAdminToken(db, generateToken(adminId, 1)), adminId);
    assert.equal(verifyAdminToken(db, generateToken(9999)), null);
    db.prepare('UPDATE admins SET token_version = 0 WHERE id = ?').run(adminId);
});

test('authenticateAdmin returns 401 with no token', () => {
    const req = { cookies: {} };
    const res = mockRes();
    authenticateAdmin(req, res, () => {});
    assert.equal(res.statusCode, 401);
    assert.match(res.body.error, /No token/);
});

test('authenticateAdmin returns 401 with an invalid token', () => {
    const req = { cookies: { admin_token: 'not.a.valid.token' } };
    const res = mockRes();
    authenticateAdmin(req, res, () => {});
    assert.equal(res.statusCode, 401);
    assert.match(res.body.error, /Invalid token/);
});

test('authenticateAdmin returns 401 with a token signed by a different secret', () => {
    const token = jwt.sign({ id: 1 }, 'wrong-secret');
    const req = { cookies: { admin_token: token } };
    const res = mockRes();
    authenticateAdmin(req, res, () => {});
    assert.equal(res.statusCode, 401);
});

test('authenticateAdmin returns 401 with an expired token', () => {
    const token = jwt.sign({ id: 1 }, 'test-secret-for-auth-tests', { expiresIn: -1 });
    const req = { cookies: { admin_token: token } };
    const res = mockRes();
    authenticateAdmin(req, res, () => {});
    assert.equal(res.statusCode, 401);
});

// --- Secrets at startup ---

test('outside development, a missing, short, or published JWT_SECRET stops the start', () => {
    assert.match(checkSecrets({ NODE_ENV: 'production' })[0], /not set/);
    assert.match(checkSecrets({})[0], /not set/, 'an unset NODE_ENV counts as production');
    assert.match(checkSecrets({ NODE_ENV: 'production', JWT_SECRET: 'change-me-to-a-long-random-string' })[0], /example value/);
    assert.match(checkSecrets({ NODE_ENV: 'production', JWT_SECRET: 'dev-only-insecure-secret-change-in-production' })[0], /example value/);
    assert.match(checkSecrets({ NODE_ENV: 'production', JWT_SECRET: 'short' })[0], /at least 32/);
    assert.deepEqual(checkSecrets({ NODE_ENV: 'production', JWT_SECRET: 'x'.repeat(40) }), []);
    assert.deepEqual(checkSecrets({ NODE_ENV: 'development' }), []);
    assert.deepEqual(checkSecrets({ NODE_ENV: 'test', JWT_SECRET: 'short' }), []);
});

test('an ENCRYPTION_KEY that is not 64 hexadecimal characters stops the start', () => {
    assert.match(checkSecrets({ NODE_ENV: 'test', ENCRYPTION_KEY: 'abc' })[0], /64 hexadecimal/);
    assert.deepEqual(checkSecrets({ NODE_ENV: 'test', ENCRYPTION_KEY: 'a'.repeat(64) }), []);
});
