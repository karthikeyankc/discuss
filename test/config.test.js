import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET = 'test-secret-for-config-tests';
const { parseTrustProxy } = await import('../src/config.js');

test('TRUST_PROXY defaults to trusting only a proxy on this machine', () => {
    assert.equal(parseTrustProxy(undefined), 'loopback');
    assert.equal(parseTrustProxy(''), 'loopback');
});

test('TRUST_PROXY accepts true, false, and a number of hops', () => {
    assert.equal(parseTrustProxy('true'), true);
    assert.equal(parseTrustProxy('false'), false);
    assert.equal(parseTrustProxy('2'), 2);
});

test('TRUST_PROXY passes a list of addresses through to Express', () => {
    assert.equal(parseTrustProxy('10.0.0.1, 10.0.0.2'), '10.0.0.1, 10.0.0.2');
});
