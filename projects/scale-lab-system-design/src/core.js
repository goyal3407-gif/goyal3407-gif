'use strict';
/**
 * ScaleLab core: the building blocks behind a URL shortener at scale.
 * - LRU cache (bounded memory, O(1) get/put)
 * - Token-bucket rate limiter (per-client fairness)
 * - Consistent hash ring (add/remove nodes, minimal key movement)
 * - Base62 short codes with collision-safe counter
 */

class LRUCache {
  constructor(capacity = 1000) {
    this.capacity = capacity;
    this.map = new Map(); // insertion order = recency order
    this.hits = 0;
    this.misses = 0;
  }
  get(key) {
    if (!this.map.has(key)) { this.misses += 1; return undefined; }
    const value = this.map.get(key);
    this.map.delete(key);
    this.map.set(key, value); // mark most-recently-used
    this.hits += 1;
    return value;
  }
  put(key, value) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.capacity) {
      this.map.delete(this.map.keys().next().value); // evict LRU
    }
  }
  stats() {
    const total = this.hits + this.misses;
    return { size: this.map.size, hits: this.hits, misses: this.misses,
             hitRate: total ? Math.round((this.hits / total) * 100) : 0 };
  }
}

class TokenBucket {
  constructor({ capacity = 60, refillPerSecond = 1 } = {}) {
    this.capacity = capacity;
    this.refillPerSecond = refillPerSecond;
    this.buckets = new Map();
  }
  allow(clientId, now = Date.now()) {
    let b = this.buckets.get(clientId);
    if (!b) { b = { tokens: this.capacity, updated: now }; this.buckets.set(clientId, b); }
    const elapsed = (now - b.updated) / 1000;
    b.tokens = Math.min(this.capacity, b.tokens + elapsed * this.refillPerSecond);
    b.updated = now;
    if (b.tokens < 1) return false;
    b.tokens -= 1;
    return true;
  }
}

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

class HashRing {
  constructor(nodes = [], virtualNodes = 100) {
    this.virtualNodes = virtualNodes;
    this.ring = [];
    nodes.forEach((n) => this.addNode(n));
  }
  addNode(node) {
    for (let i = 0; i < this.virtualNodes; i += 1) {
      this.ring.push({ hash: fnv1a(`${node}#${i}`), node });
    }
    this.ring.sort((a, b) => a.hash - b.hash);
  }
  removeNode(node) {
    this.ring = this.ring.filter((e) => e.node !== node);
  }
  getNode(key) {
    if (!this.ring.length) return null;
    const h = fnv1a(key);
    for (const entry of this.ring) if (entry.hash >= h) return entry.node;
    return this.ring[0].node; // wrap around
  }
}

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
function toBase62(n) {
  if (n === 0) return ALPHABET[0];
  let out = '';
  while (n > 0) { out = ALPHABET[n % 62] + out; n = Math.floor(n / 62); }
  return out;
}

class UrlShortener {
  constructor({ cacheSize = 1000, nodes = ['node-a', 'node-b', 'node-c'] } = {}) {
    this.store = new Map();       // code -> { url, clicks, createdAt }
    this.byUrl = new Map();       // url -> code (idempotent create)
    this.cache = new LRUCache(cacheSize);
    this.ring = new HashRing(nodes);
    this.counter = 100000;        // start at 6-char-ish codes
  }
  shorten(url) {
    if (!/^https?:\/\//.test(url)) throw new Error('valid http(s) url required');
    if (this.byUrl.has(url)) return this.byUrl.get(url); // idempotent
    const code = toBase62(this.counter++);
    this.store.set(code, { url, clicks: 0, createdAt: new Date().toISOString(),
                           shard: this.ring.getNode(code) });
    this.byUrl.set(url, code);
    return code;
  }
  resolve(code) {
    const cached = this.cache.get(code);
    if (cached) { this.store.get(code).clicks += 1; return cached; }
    const entry = this.store.get(code);
    if (!entry) return null;
    this.cache.put(code, entry.url);
    entry.clicks += 1;
    return entry.url;
  }
  stats(code) {
    const entry = this.store.get(code);
    return entry ? { code, ...entry } : null;
  }
}

module.exports = { LRUCache, TokenBucket, HashRing, UrlShortener, toBase62, fnv1a };
