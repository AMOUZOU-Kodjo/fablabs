import { Router } from 'express';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { ok, withRequestMeta } from '../../../shared/utils/http.js';
import { pool } from '../../../db/pool.js';
import { AppError } from '../../../shared/errors/app-error.js';

const r = Router();
r.get('/:id', asyncHandler(async (req, res) => {
  const { rows } = await pool.query(`SELECT u.id, p.display_name, p.bio, p.avatar_url, p.public_profile FROM users u LEFT JOIN profiles p ON p.user_id=u.id WHERE u.id=$1 AND u.deleted_at IS NULL`, [req.params.id]);
  if (!rows[0] || !rows[0].public_profile) throw new AppError('NOT_FOUND');
  return ok(res, { id: rows[0].id, displayName: rows[0].display_name, bio: rows[0].bio, avatarUrl: rows[0].avatar_url, publicProfile: rows[0].public_profile }, withRequestMeta(req));
}));
export default r;
