import { pool } from '../../db/pool.js';
import { AppError } from '../../shared/errors/app-error.js';

function mapNotification(r) {
  const payload = r.payload && typeof r.payload === 'object' ? r.payload : {};
  return {
    id: r.id,
    type: r.type,
    title: payload.title || r.type,
    body: payload.body || payload.message || '',
    payload,
    readAt: r.read_at,
    createdAt: r.created_at,
  };
}

export const notificationsService = {
  async list(user, query) {
    const limit = Math.min(100, Math.max(1, Number(query.limit || query.pageSize || 20)));
    const unread = query.unread === 'true' ? true : query.unread === 'false' ? false : (String(query.unreadOnly || 'false') === 'true' ? true : null);
    const args = [user.id];
    let where = 'WHERE user_id=$1';
    if (unread === true) where += ' AND read_at IS NULL';
    if (unread === false) where += ' AND read_at IS NOT NULL';
    if (query.type) { args.push(String(query.type)); where += ` AND type=$${args.length}`; }
    args.push(limit);
    const { rows } = await pool.query(`SELECT id,channel,type,payload,read_at,created_at FROM notifications ${where} ORDER BY created_at DESC LIMIT $${args.length}`, args);
    return rows.map(mapNotification);
  },
  async unreadCount(user) {
    const { rows } = await pool.query(`SELECT COUNT(*)::int AS count FROM notifications WHERE user_id=$1 AND read_at IS NULL`, [user.id]);
    return { count: rows[0]?.count || 0 };
  },
  async markRead(user, body) {
    const ids = Array.isArray(body.notificationIds) ? body.notificationIds.filter(Boolean) : [];
    if (ids.length === 0) {
      const { rowCount } = await pool.query(`UPDATE notifications SET read_at=COALESCE(read_at, now()) WHERE user_id=$1 AND read_at IS NULL`, [user.id]);
      return rowCount;
    }
    const { rows, rowCount } = await pool.query(
      `UPDATE notifications SET read_at=COALESCE(read_at, now()) WHERE user_id=$1 AND id = ANY($2::uuid[]) RETURNING id,channel,type,payload,read_at,created_at`,
      [user.id, ids]
    );
    if (body.returnOne) {
      const row = rows.find((r) => r.id === body.returnOne);
      if (!row) throw new AppError('NOT_FOUND');
      return mapNotification(row);
    }
    return rowCount;
  },
};
