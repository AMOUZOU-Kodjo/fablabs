import { Router } from 'express';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { requireAuth } from '../../middlewares/require-auth.js';
import { authorize } from '../../middlewares/authorize.js';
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

r.get('/admin', requireAuth, authorize('stats.read:admin'), asyncHandler(async (req, res) => {
  const [archives, organizations, fablabs, events, published, pending, overdue, moderators, reports] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS c FROM archive_items WHERE deleted_at IS NULL AND editorial_status='published' AND visibility='public' AND sensitivity='public'`),
    pool.query(`SELECT COUNT(*)::int AS c FROM organizations WHERE deleted_at IS NULL AND is_published=true`),
    pool.query(`SELECT COUNT(*)::int AS c FROM organizations WHERE deleted_at IS NULL AND is_published=true AND org_type='fablab'`),
    pool.query(`SELECT COUNT(*)::int AS c FROM archive_items WHERE deleted_at IS NULL AND editorial_status='published' AND visibility='public' AND sensitivity='public' AND item_type='event'`),
    pool.query(`SELECT MAX(publication_date) AS c FROM archive_items WHERE deleted_at IS NULL AND editorial_status='published' AND visibility='public' AND sensitivity='public'`),
    pool.query(`SELECT COUNT(*)::int AS c FROM submissions WHERE closed_at IS NULL`),
    pool.query(`SELECT COUNT(*)::int AS c FROM submissions WHERE closed_at IS NULL AND sla_due_at IS NOT NULL AND sla_due_at < now()`),
    pool.query(`SELECT COUNT(DISTINCT ur.user_id)::int AS c FROM user_roles ur JOIN roles ro ON ro.id=ur.role_id WHERE ro.code IN ('moderator_specialized','national_team','national_replacement') AND ur.revoked_at IS NULL AND (ur.valid_to IS NULL OR ur.valid_to > now())`),
    pool.query(`SELECT COUNT(*)::int AS c FROM content_reports WHERE status IN ('open','triaged')`),
  ]);
  return ok(res, {
    archiveCount: archives.rows[0].c,
    organizationCount: organizations.rows[0].c,
    fablabCount: fablabs.rows[0].c,
    eventCount: events.rows[0].c,
    lastPublishedAt: published.rows[0].c,
    pendingSubmissions: pending.rows[0].c,
    overdueSubmissions: overdue.rows[0].c,
    activeModerators: moderators.rows[0].c,
    openReports: reports.rows[0].c,
  }, withRequestMeta(req));
}));
export default r;
