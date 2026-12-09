import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import fs from 'fs';
import os from 'os';
import path from 'path';

// src/db/index.js opens its database when imported, so DB_PATH must point at a
// temporary file before the import below.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'discuss-db-'));
const dbPath = path.join(dir, 'discuss.db');
process.env.DB_PATH = dbPath;

// A database whose rows sit only in its -wal file, as a process that exits
// without closing the database leaves it. This connection stays open, so its
// own close can't fold the rows in.
const previousRun = new Database(dbPath);
previousRun.pragma('journal_mode = WAL');
previousRun.exec('CREATE TABLE leftover (id INTEGER PRIMARY KEY)');
previousRun.prepare('INSERT INTO leftover DEFAULT VALUES').run();
assert.ok(fs.statSync(`${dbPath}-wal`).size > 0);

// The schema as it was up to v0.6.1, with the unused fav_count column.
const oldSchema = fs.readFileSync(new URL('../src/db/schema.sql', import.meta.url), 'utf8')
    .replace('    permalink TEXT,\n', '    permalink TEXT,\n    fav_count INTEGER DEFAULT 0,\n');
assert.ok(oldSchema.includes('fav_count'));
previousRun.exec(oldSchema);

const { default: db } = await import('../src/db/index.js');

after(() => {
    db.close();
    previousRun.close();
    fs.rmSync(dir, { recursive: true, force: true });
});

test('opens the database at DB_PATH', () => {
    assert.equal(db.name, dbPath);
});

test('folds a previous run\'s -wal file into the database file on start', () => {
    assert.equal(fs.statSync(`${dbPath}-wal`).size, 0);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM leftover').get().n, 1);
});

test('startup drops the unused fav_count column from an older database', () => {
    const columns = db.prepare('PRAGMA table_info(comments)').all().map(c => c.name);
    assert.ok(columns.includes('content_raw'));
    assert.ok(!columns.includes('fav_count'));
});

// --- migrate() ---

const { migrate } = await import('../src/db/migrate.js');
const oldest = fs.readFileSync(new URL('./fixtures/schema-oldest.sql', import.meta.url), 'utf8');

function memoryDb(sql) {
    const mem = new Database(':memory:');
    mem.pragma('foreign_keys = ON');
    if (sql) mem.exec(sql);
    return mem;
}

// Every table's columns (in any order) and every index, as SQLite reports them.
function shape(mem) {
    const tables = mem.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(t => t.name);
    return {
        columns: Object.fromEntries(tables.map(t => [t, mem.prepare(`PRAGMA table_info(${t})`).all()
            .map(c => `${c.name} ${c.type} ${c.notnull} ${c.dflt_value} ${c.pk}`).sort()])),
        indexes: mem.prepare("SELECT name, tbl_name, sql FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL ORDER BY name").all(),
    };
}

function seedOldRows(mem) {
    mem.prepare("INSERT INTO admins (username, email, password, created_at, updated_at) VALUES ('a', 'a@x.test', 'h', 1, 1)").run();
    mem.prepare("INSERT INTO domains (domain, site_name, admin_id, created_at, updated_at) VALUES ('Example.COM', 'Site', 1, 1, 1)").run();
    const add = mem.prepare("INSERT INTO comments (name, email, content, created_at, updated_at, post_url, domain_id) VALUES ('Ann', '', ?, 1, 1, ?, 1)");
    add.run('<p>One</p>', '/posts/a/');
    add.run('<p>Two</p>', '');
}

test('migrate brings the oldest schema to the same columns and indexes as a new database, and fixes its rows once', () => {
    const fresh = memoryDb();
    migrate(fresh);
    const old = memoryDb(oldest);
    seedOldRows(old);
    migrate(old);

    assert.deepEqual(shape(old), shape(fresh));
    assert.equal(old.pragma('user_version', { simple: true }), 1);
    assert.equal(old.prepare('SELECT domain FROM domains').get().domain, 'example.com');
    assert.deepEqual(old.prepare('SELECT post_url, content_raw FROM comments ORDER BY id').all(),
        [{ post_url: '/posts/a', content_raw: '<p>One</p>' }, { post_url: '/', content_raw: '<p>Two</p>' }]);
});

test('a second migrate changes nothing', () => {
    const mem = memoryDb(oldest);
    seedOldRows(mem);
    migrate(mem);
    const before = { shape: shape(mem), rows: mem.prepare('SELECT * FROM comments').all(), version: mem.pragma('user_version', { simple: true }) };
    // A row the one-off fixes would have changed, written after they ran, stays as it is.
    mem.prepare("UPDATE comments SET post_url = '/kept/' WHERE id = 1").run();
    before.rows[0].post_url = '/kept/';
    migrate(mem);
    assert.deepEqual({ shape: shape(mem), rows: mem.prepare('SELECT * FROM comments').all(), version: mem.pragma('user_version', { simple: true }) }, before);
});

test('a migration that fails leaves the database as it was', () => {
    const mem = memoryDb(oldest);
    seedOldRows(mem);
    mem.exec("CREATE TRIGGER refuse BEFORE UPDATE ON comments BEGIN SELECT RAISE(ABORT, 'disk full'); END");
    const before = shape(mem);
    assert.throws(() => migrate(mem), /disk full/);
    assert.deepEqual(shape(mem), before);
    assert.equal(mem.pragma('user_version', { simple: true }), 0);
});

test('a new database starts at the current version with no fixes left to run', () => {
    const mem = memoryDb();
    migrate(mem);
    assert.equal(mem.pragma('user_version', { simple: true }), 1);
});
