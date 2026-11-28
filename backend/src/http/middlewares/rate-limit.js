import { pool } from '../../db/pool.js';
import { AppError } from '../../shared/errors/app-error.js';
import { sha256 } from '../../shared/utils/crypto.js';
import { logger } from './logger.js';

const fallbackCounters = new Map();

function windowStart(now, windowMs) {
  return new Date(Math.floor(now / windowMs) * windowMs);
}

function fallbackLimit({ scope, keyHash, now, windowMs, max, lockMs }) {
  const bucketKey = `${scope}:${keyHash}`;
  const current = fallbackCounters.get(bucketKey);
  const expired = !current || current.windowEnd <= now;
  const windowEnd = expired
    ? windowStart(now, windowMs).getTime() + windowMs
    : current.windowEnd;

  if (!expired && current.lockedUntil && current.lockedUntil > now) {
    return Math.ceil((current.lockedUntil - now) / 1000);
  }

  const counter = expired ? 1 : current.counter + 1;
  if (counter > max) {
    const lockedUntil = now + (lockMs || windowMs);
    fallbackCounters.set(bucketKey, { counter, windowEnd, lockedUntil });
    return Math.ceil((lockedUntil - now) / 1000);
  }

  fallbackCounters.set(bucketKey, { counter, windowEnd, lockedUntil: null });
  return null;
}

export function rateLimit({ scope, keyFn, windowMs, max, lockMs }) {
  return async (req, _res, next) => {
    try {
      const key = keyFn(req);
      if (!key) return next();

      const keyHash = sha256(String(key));
      const now = Date.now();
      const ws = windowStart(now, windowMs);
      const we = new Date(ws.getTime() + windowMs);
      let client;

      try {
        client = await pool.connect();
        await client.query('BEGIN');
        const { rows } = await client.query(
          `INSERT INTO rate_limit_counters (scope, key_hash, window_start, window_end, counter, updated_at)
           VALUES ($1,$2,$3,$4,1,now())
           ON CONFLICT (scope, key_hash) DO UPDATE
           SET counter = CASE WHEN rate_limit_counters.window_end <= $3 THEN 1 ELSE rate_limit_counters.counter + 1 END,
               window_start = CASE WHEN rate_limit_counters.window_end <= $3 THEN $3 ELSE rate_limit_counters.window_start END,
               window_end = CASE WHEN rate_limit_counters.window_end <= $3 THEN $4 ELSE rate_limit_counters.window_end END,
               locked_until = CASE WHEN rate_limit_counters.window_end <= $3 THEN NULL ELSE rate_limit_counters.locked_until END,
               updated_at = now()
          RETURNING counter, locked_until, window_end`,
          [scope, keyHash, ws, we]
        );
        const row = rows[0];
        if (row.locked_until && new Date(row.locked_until) > new Date()) {
          const retryAfter = Math.ceil((new Date(row.locked_until).getTime() - now) / 1000);
          await client.query('COMMIT');
          return next(new AppError('RATE_LIMITED', { retryAfter }));
        }
        if (row.counter > max) {
          const lockedUntil = lockMs ? new Date(now + lockMs) : new Date(row.window_end);
          await client.query(`UPDATE rate_limit_counters SET locked_until=$3 WHERE scope=$1 AND key_hash=$2`, [scope, keyHash, lockedUntil]);
          await client.query('COMMIT');
          const retryAfter = Math.ceil((lockedUntil.getTime() - now) / 1000);
          return next(new AppError('RATE_LIMITED', { retryAfter }));
        }
        await client.query('COMMIT');
        return next();
      } catch (error) {
        if (client) {
          try {
            await client.query('ROLLBACK');
          } catch (rollbackError) {
            logger.debug({ err: rollbackError }, 'Rate-limit rollback failed');
          }
        }
        logger.warn({ err: error, scope }, 'Rate-limit store unavailable; using local fallback');
        const retryAfter = fallbackLimit({ scope, keyHash, now, windowMs, max, lockMs });
        if (retryAfter) return next(new AppError('RATE_LIMITED', { retryAfter }));
        return next();
      } finally {
        client?.release();
      }
    } catch (error) {
      return next(error);
    }
  };
}
