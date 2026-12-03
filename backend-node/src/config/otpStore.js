const db = require('./db');
const { cacheGet, cacheSet, cacheDel } = require('./redis');

let ensureTablePromise = null;
let tableReady = false;

async function ensureOtpTable() {
  if (tableReady) return true;
  if (!ensureTablePromise) {
    ensureTablePromise = db
      .query(
        `CREATE TABLE IF NOT EXISTS otp_store (
          cache_key VARCHAR(255) PRIMARY KEY,
          cache_value TEXT NOT NULL,
          expires_at BIGINT NOT NULL
        )`
      )
      .then(() => {
        tableReady = true;
        return true;
      })
      .catch(() => {
        ensureTablePromise = null;
        return false;
      });
  }
  return ensureTablePromise;
}

// Opportunistic sweep of expired rows in MySQL (every 10 minutes)
setInterval(() => {
  if (!tableReady) return;
  db.query('DELETE FROM otp_store WHERE expires_at <= ?', [Date.now()]).catch(() => {});
}, 10 * 60 * 1000).unref();

async function otpSet(key, value, ttlSeconds = 300) {
  const strVal = String(value);
  const expiresAt = Date.now() + ttlSeconds * 1000;
  await Promise.allSettled([
    cacheSet(key, strVal, ttlSeconds),
    (async () => {
      const ok = await ensureOtpTable();
      if (ok) {
        await db.query(
          `INSERT INTO otp_store (cache_key, cache_value, expires_at)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE cache_value = VALUES(cache_value), expires_at = VALUES(expires_at)`,
          [key, strVal, expiresAt]
        );
      }
    })(),
  ]);
}

async function otpGet(key) {
  const cached = await cacheGet(key);
  if (cached !== null && cached !== undefined) return cached;

  try {
    const ok = await ensureOtpTable();
    if (!ok) return null;
    const [[row]] = await db.query(
      'SELECT cache_value, expires_at FROM otp_store WHERE cache_key = ? LIMIT 1',
      [key]
    );
    if (!row) return null;
    const expiresAt = Number(row.expires_at || 0);
    if (expiresAt <= Date.now()) {
      await db.query('DELETE FROM otp_store WHERE cache_key = ?', [key]).catch(() => {});
      return null;
    }
    const remainingSec = Math.max(1, Math.ceil((expiresAt - Date.now()) / 1000));
    await cacheSet(key, row.cache_value, remainingSec).catch(() => {});
    return row.cache_value;
  } catch {
    return null;
  }
}

async function otpDel(key) {
  await Promise.allSettled([
    cacheDel(key),
    (async () => {
      const ok = await ensureOtpTable();
      if (ok) {
        await db.query('DELETE FROM otp_store WHERE cache_key = ?', [key]);
      }
    })(),
  ]);
}

module.exports = { otpSet, otpGet, otpDel };
