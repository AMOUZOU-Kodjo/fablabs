import { pool } from '../../db/pool.js';

export async function audit({ actorId, action, entityType, entityId, result = 'success', requestId, ip, userAgent, details }) {
  await pool.query(
    `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, result, request_id, ip, user_agent, details)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)`,
    [actorId || null, action, entityType, entityId || null, result, requestId || null, ip || null, userAgent || null, details ? JSON.stringify(details) : null]
  );
}
