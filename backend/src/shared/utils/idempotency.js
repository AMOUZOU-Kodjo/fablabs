import { pool } from '../../db/pool.js';
import { AppError } from '../errors/app-error.js';
import { sha256 } from './crypto.js';

export async function withIdempotency({ req, scope, handler }) {
  const key = req.get('Idempotency-Key');
  if (!key) throw new AppError('VALIDATION_ERROR', [{ field: 'Idempotency-Key', issue: 'required' }]);
  const actorId = req.user?.id || null;
  const keyHash = sha256(key);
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
      if (row.request_hash !== requestHash) {
        await client.query('ROLLBACK');
        throw new AppError('IDEMPOTENCY_CONFLICT');
      }
      if (row.status === 'completed') {
        await client.query('COMMIT');
        return { replay: true, status: row.response_status, body: row.response_body };
      }
      await client.query('ROLLBACK');
      throw new AppError('CONFLICT', [{ field: 'Idempotency-Key', issue: 'in_progress' }]);
    }
    await client.query(
      `INSERT INTO idempotency_keys (scope,key_hash,actor_id,request_hash,status,expires_at) VALUES ($1,$2,$3,$4,'in_progress',now()+interval '24 hours')`,
      [scope, keyHash, actorId, requestHash]
    );
    await client.query('COMMIT');
  } catch (e) {
    try { await client.query('ROLLBACK'); } catch {}
    throw e;
  } finally { client.release(); }

  const result = await handler();
  await pool.query(
    `UPDATE idempotency_keys SET status='completed', response_status=$4, response_body=$5::jsonb WHERE scope=$1 AND key_hash=$2 AND actor_id IS NOT DISTINCT FROM $3`,
    [scope, keyHash, actorId, result.status, JSON.stringify(result.body)]
  );
  return { replay: false, ...result };
}
