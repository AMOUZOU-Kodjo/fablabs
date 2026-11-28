import { pool } from '../../db/pool.js';

export const notificationsService = {
  async list(user, query) {
    const limit = Math.min(100, Math.max(1, Number(query.limit || 20)));
    const unreadOnly = String(query.unreadOnly || 'false') === 'true';
    const args = [user.id]; let where = 'WHERE user_id=$1';
    if (unreadOnly) where += ' AND read_at IS NULL';
    args.push(limit);
    const { rows } = await pool.query(`SELECT id,channel,type,payload,read_at,created_at FROM notifications ${where} ORDER BY created_at DESC LIMIT $2`, args);
    return rows.map((r) => ({ id: r.id, channel: r.channel, type: r.type, payload: r.payload, readAt: r.read_at, createdAt: r.created_at }));
  },
  async markRead(user, body) {
    const ids = Array.isArray(body.notificationIds) ? body.notificationIds : [];
    if (ids.length === 0) {
      await pool.query(`UPDATE notifications SET read_at=now() WHERE user_id=$1 AND read_at IS NULL`, [user.id]);
      return;
    }
    await pool.query(`UPDATE notifications SET read_at=now() WHERE user_id=$1 AND id = ANY($2::uuid[])`, [user.id, ids]);
  },
};
