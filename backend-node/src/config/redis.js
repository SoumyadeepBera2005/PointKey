const Redis = require('ioredis');

const url = process.env.REDIS_URL;
let redis = null;
if (url) {
  try {
    redis = new Redis(url, { lazyConnect: true, connectTimeout: 2000, maxRetriesPerRequest: 1 });
    redis.on('error', () => { /* degrade gracefully: app works without Redis */ });
    redis.connect().catch(() => {});
  } catch (_) {
    redis = null;
  }
}

/**
 * In-memory fallback so OTP works even when Redis is not installed/running
 * (single-process dev setups). Keys carry their own expiry timestamps.
 */
const memStore = new Map();
// When Redis fails for a key, its old value may still be readable. Prefer the
// in-memory copy for that key so a failed SET cannot make a fresh OTP look old.
const memoryAuthoritativeKeys = new Set();
function memGet(key) {
  const entry = memStore.get(key);
  if (!entry) return null;
  if (entry.exp <= Date.now()) { memStore.delete(key); return null; }
  return entry.val;
}
function memSet(key, value, ttlSeconds) {
  memStore.set(key, { val: String(value), exp: Date.now() + ttlSeconds * 1000 });
}
// Opportunistic sweep to avoid unbounded growth of the fallback map.
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of memStore) if (v.exp <= now) memStore.delete(k);
}, 60 * 1000).unref();

/** Best-effort cache helpers — never throw when Redis is unavailable. */
async function cacheGet(key) {
  if (memoryAuthoritativeKeys.has(key)) return memGet(key);
  try { const v = redis ? await redis.get(key) : null; if (v !== null && v !== undefined) return v; } catch { /* fall through */ }
  return memGet(key);
}
async function cacheSet(key, value, ttlSeconds = 60) {
  try {
    if (!redis) throw new Error('Redis unavailable');
    await redis.set(key, value, 'EX', ttlSeconds);
    memoryAuthoritativeKeys.delete(key);
  } catch {
    memoryAuthoritativeKeys.add(key);
  }
  memSet(key, value, ttlSeconds);
}
async function cacheDel(key) {
  // Ignore a potentially stale Redis value if deletion cannot reach Redis.
  memoryAuthoritativeKeys.add(key);
  try { if (redis) await redis.del(key); } catch { /* best effort */ }
  memStore.delete(key);
}
async function cacheFlushPrefix(prefix) {
  for (const k of memStore.keys()) {
    if (String(k).startsWith(prefix)) {
      memoryAuthoritativeKeys.add(k);
      memStore.delete(k);
    }
  }
  try {
    if (redis) {
      const keys = await redis.keys(`${prefix}*`);
      if (keys && keys.length > 0) await redis.del(...keys);
    }
  } catch { /* best effort */ }
}

module.exports = { redis, cacheGet, cacheSet, cacheDel, cacheFlushPrefix };
