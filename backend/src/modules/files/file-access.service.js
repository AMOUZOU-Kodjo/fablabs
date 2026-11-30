import { pool } from '../../db/pool.js';
import { AppError } from '../../shared/errors/app-error.js';

export async function canAccessFile(user, fileId) {
  const { rows } = await pool.query(`SELECT * FROM files WHERE id=$1 AND deleted_at IS NULL`, [fileId]);
  if (!rows[0]) return { ok: false, file: null };
  const f = rows[0];
  if (f.scan_status === 'clean' && f.access_class === 'public') return { ok: true, file: f };
  if (f.scan_status === 'clean') {
    const { rows: attached } = await pool.query(
      `SELECT ai.id FROM archive_item_files af JOIN archive_items ai ON ai.id=af.archive_item_id
       WHERE af.file_id=$1 AND ai.editorial_status='published' AND ai.visibility='public' AND ai.sensitivity='public' LIMIT 1`,
      [fileId]
    );
    if (attached[0]) return { ok: true, file: f };
    if (f.purpose === 'organization_logo') {
      const { rows: linked } = await pool.query(
        `SELECT 1 FROM organizations
         WHERE is_published=true AND deleted_at IS NULL
           AND (logo_url=$1 OR logo_url LIKE '%'||$2||'%') LIMIT 1`,
        [`/api/v1/files/${fileId}/download`, fileId]
      );
      if (linked[0]) return { ok: true, file: f };
    }
  }
  if (!user) return { ok: false, file: f };
  if (f.uploaded_by === user.id) return { ok: true, file: f };
  const { rows: roles } = await pool.query(`SELECT r.code FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=$1`, [user.id]);
  const codes = new Set(roles.map((r) => r.code));
  if (codes.has('superadmin') || codes.has('admin') || [...codes].some((c) => c.startsWith('moderator') || c.startsWith('national_'))) return { ok: true, file: f };
  return { ok: false, file: f };
}

export async function assertFileAccess(user, fileId) {
  const { ok, file } = await canAccessFile(user, fileId);
  if (!ok) throw new AppError('NOT_FOUND'); // anti-oracle
  if (file.scan_status !== 'clean' && file.access_class === 'public') throw new AppError('NOT_FOUND');
  return file;
}
