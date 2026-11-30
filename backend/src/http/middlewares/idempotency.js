import { pool } from '../../db/pool.js';
import { AppError } from '../../shared/errors/app-error.js';
import { sha256 } from '../../shared/utils/crypto.js';
import { requiresIdempotency } from '../../shared/utils/idempotency-routes.js';

export function idempotent(scopeFromReq) {
  return async (req, res, next) => {
    if (!requiresIdempotency(req.method, req.baseUrl + req.path)) return next();
    const key = req.get('Idempotency-Key');
    if (!key) return next(new AppError('VALIDATION_ERROR', [{ field: 'Idempotency-Key', issue: 'required' }]));
    const actorId = req.user?.id || null;
    const scope = typeof scopeFromReq === 'function' ? scopeFromReq(req) : scopeFromReq;
    const keyHash = sha256(String(key));
    const requestHash = sha256(JSON.stringify({ method: req.method, path: req.baseUrl + req.path, body: req.body }));
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const existing = await client.query(
        `SELECT * FROM idempotency_keys WHERE scope=$1 AND key_hash=$2 AND actor_id IS NOT DISTINCT FROM $3 FOR UPDATE`,
        [scope, keyHash, actorId]
      );
      if (existing.rows[0]) {
        const row = existing.rows[0];
        if (row.request_hash !== requestHash) { await client.query('ROLLBACK'); return next(new AppError('IDEMPOTENCY_CONFLICT')); }
        if (row.status === 'completed') {
          await client.query('COMMIT');
          res.status(row.response_status || 200);
          return res.json(row.response_body);
        }
        await client.query('ROLLBACK');
        return next(new AppError('CONFLICT', [{ field: 'Idempotency-Key', issue: 'in_progress' }]));
      }
      await client.query(
        `INSERT INTO idempotency_keys (scope,key_hash,actor_id,request_hash,status,expires_at) VALUES ($1,$2,$3,$4,'in_progress',now()+interval '24 hours')`,
        [scope, keyHash, actorId, requestHash]
      );
      await client.query('COMMIT');
    } catch (e) {
      try { await client.query('ROLLBACK'); } catch {}
      client.release();
      return next(e);
    }
    client.release();

    const originalJson = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode < 400) {
        pool.query(
          `UPDATE idempotency_keys SET status='completed', response_status=$4, response_body=$5::jsonb WHERE scope=$1 AND key_hash=$2 AND actor_id IS NOT DISTINCT FROM $3`,
          [scope, keyHash, actorId, res.statusCode, JSON.stringify(body)]
        ).catch(() => {});
      }
      return originalJson(body);
    };
    next();
  };
}
