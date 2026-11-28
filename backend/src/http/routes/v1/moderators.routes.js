import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { requireAuth } from '../../middlewares/require-auth.js';
import { validate } from '../../middlewares/validate.js';
import { ok, withRequestMeta } from '../../../shared/utils/http.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { pool } from '../../../db/pool.js';
import { authorizationService } from '../../../modules/permissions/authorization.service.js';
import { eligibleModerators } from '../../../modules/submissions/submissions.service.js';

const r = Router();

r.get('/eligible', requireAuth, validate({ query: z.object({
  submissionId: z.string().uuid(),
  sensitivityMax: z.enum(['public', 'internal', 'restricted', 'confidential']).optional(),
  region: z.string().optional(),
  category: z.string().optional(),
}).strict() }), asyncHandler(async (req, res) => {
  const canReview = await authorizationService.hasAny(req.user.id, ['moderation.assign.confirm', 'moderation.recommend']);
  if (!canReview) throw new AppError('PERMISSION_DENIED');
  const sub = (await pool.query(`SELECT * FROM submissions WHERE id=$1`, [req.query.submissionId])).rows[0];
  if (!sub) throw new AppError('NOT_FOUND');
  const context = await authorizationService.buildContext(sub);
  const candidates = await eligibleModerators(pool, sub, {
    ...context,
    regionId: req.query.region || context.regionId,
    category: req.query.category || context.category,
    sensitivity: req.query.sensitivityMax || context.sensitivity,
  });
  const data = candidates.map((c) => ({
    userId: c.id,
    displayName: c.displayName,
    assignmentType: c.assignmentType,
    scopes: c.scopes,
    sensitivityMax: c.sensitivityMax,
    activeAssignments: c.activeAssignments,
    available: c.available,
  }));
  return ok(res, data, withRequestMeta(req));
}));

export default r;
