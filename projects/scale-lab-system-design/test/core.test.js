'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { LRUCache, TokenBucket, HashRing, UrlShortener } = require('../src/core');

test('LRU evicts least recently used', () => {
  const c = new LRUCache(2);
  c.put('a', 1); c.put('b', 2); c.get('a'); c.put('c', 3);
  assert.strictEqual(c.get('b'), undefined);
  assert.strictEqual(c.get('a'), 1);
});

test('token bucket limits bursts then refills', () => {
  const limiter = new TokenBucket({ capacity: 2, refillPerSecond: 1 });
  const t0 = 1000000;
  assert.ok(limiter.allow('client', t0));
  assert.ok(limiter.allow('client', t0));
  assert.ok(!limiter.allow('client', t0));
  assert.ok(limiter.allow('client', t0 + 1000)); // 1s later: 1 token back
});

test('consistent hashing moves few keys when a node joins', () => {
  const keys = Array.from({ length: 1000 }, (_, i) => `key-${i}`);
  const before = new HashRing(['a', 'b', 'c']);
  const after = new HashRing(['a', 'b', 'c', 'd']);
  const moved = keys.filter((k) => before.getNode(k) !== after.getNode(k)).length;
  assert.ok(moved < 400, `moved ${moved}/1000 keys`);
});

test('shorten is idempotent and resolve counts clicks', () => {
  const s = new UrlShortener();
  const code1 = s.shorten('https://example.com/page');
  const code2 = s.shorten('https://example.com/page');
  assert.strictEqual(code1, code2);
  assert.strictEqual(s.resolve(code1), 'https://example.com/page');
  assert.strictEqual(s.stats(code1).clicks, 1);
  assert.ok(s.stats(code1).shard);
});

test('invalid url rejected, unknown code returns null', () => {
  const s = new UrlShortener();
  assert.throws(() => s.shorten('not-a-url'), /valid/);
  assert.strictEqual(s.resolve('nope'), null);
});
