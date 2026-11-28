import { Router } from 'express';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { ok, withRequestMeta } from '../../../shared/utils/http.js';
import { pool } from '../../../db/pool.js';

const r = Router();
r.get('/public', asyncHandler(async (req, res) => {
  const [archives, organizations, fablabs, events, published] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS c FROM archive_items WHERE deleted_at IS NULL AND editorial_status='published' AND visibility='public' AND sensitivity='public'`),
    pool.query(`SELECT COUNT(*)::int AS c FROM organizations WHERE deleted_at IS NULL AND is_published=true`),
    pool.query(`SELECT COUNT(*)::int AS c FROM organizations WHERE deleted_at IS NULL AND is_published=true AND org_type='fablab'`),
    pool.query(`SELECT COUNT(*)::int AS c FROM archive_items WHERE deleted_at IS NULL AND editorial_status='published' AND visibility='public' AND sensitivity='public' AND item_type='event'`),
    pool.query(`SELECT MAX(publication_date) AS c FROM archive_items WHERE deleted_at IS NULL AND editorial_status='published' AND visibility='public' AND sensitivity='public'`),
  ]);
  return ok(res, {
    archiveCount: archives.rows[0].c,
    organizationCount: organizations.rows[0].c,
    fablabCount: fablabs.rows[0].c,
    eventCount: events.rows[0].c,
    lastPublishedAt: published.rows[0].c,
  }, withRequestMeta(req));
}));
export default r;
