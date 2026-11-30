import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { requireAuth, requireVerifiedEmail } from '../../middlewares/require-auth.js';
import { idempotent } from '../../middlewares/idempotency.js';
import { validate } from '../../middlewares/validate.js';
import { submissionsController } from '../../../modules/submissions/submissions.controller.js';
import {
  createSubmissionSchema, correctionSchema, decisionSchema, transitionSchema,
  assignmentSchema, unassignSchema, recommendSchema, listSubmissionsSchema,
  submissionsStatsSchema,
} from '../../validators/submissions.schemas.js';
import { idParam } from '../../validators/common.schemas.js';

const r = Router();
const idSchema = { params: idParam };
const assignmentParams = { params: z.object({ id: z.string().uuid(), assignmentId: z.string().uuid() }) };
r.use(requireAuth);
r.post('/', requireVerifiedEmail, idempotent((req) => `submissions:create:${req.user.id}`), validate({ body: createSubmissionSchema }), asyncHandler(submissionsController.create));
r.get('/', validate({ query: listSubmissionsSchema }), asyncHandler(submissionsController.list));
r.get('/stats', validate({ query: submissionsStatsSchema }), asyncHandler(submissionsController.stats));
r.get('/:id', validate(idSchema), asyncHandler(submissionsController.getById));
r.get('/:id/history', validate(idSchema), asyncHandler(submissionsController.history));
r.get('/:id/decisions', validate(idSchema), asyncHandler(submissionsController.decisions));
r.post('/:id/corrections', requireVerifiedEmail, validate({ ...idSchema, body: correctionSchema }), asyncHandler(submissionsController.corrections));
r.post('/:id/decisions', requireVerifiedEmail, idempotent((req) => `submissions:decide:${req.params.id}:${req.user.id}`), validate({ ...idSchema, body: decisionSchema }), asyncHandler(submissionsController.decide));
r.post('/:id/publish', requireVerifiedEmail, idempotent((req) => `submissions:publish:${req.params.id}`), validate({ ...idSchema, body: transitionSchema }), asyncHandler(submissionsController.publish));
r.post('/:id/withdraw', requireVerifiedEmail, validate({ ...idSchema, body: transitionSchema }), asyncHandler(submissionsController.withdraw));
r.delete('/:id', requireVerifiedEmail, validate(idSchema), asyncHandler(submissionsController.delete));
r.post('/:id/suspend', requireVerifiedEmail, validate({ ...idSchema, body: transitionSchema }), asyncHandler(submissionsController.suspend));
r.post('/:id/restore', requireVerifiedEmail, validate({ ...idSchema, body: transitionSchema }), asyncHandler(submissionsController.restore));
r.post('/:id/archive', requireVerifiedEmail, validate({ ...idSchema, body: transitionSchema }), asyncHandler(submissionsController.archive));
r.get('/:id/assignments/recommendations', validate(idSchema), asyncHandler(submissionsController.recommendations));
r.post('/:id/assignments/recommendations', requireVerifiedEmail, validate({ ...idSchema, body: recommendSchema }), asyncHandler(submissionsController.generateRecommendations));
r.get('/:id/assignments', validate(idSchema), asyncHandler(submissionsController.listAssignments));
r.post('/:id/assignments', requireVerifiedEmail, idempotent((req) => `submissions:assign:${req.params.id}`), validate({ ...idSchema, body: assignmentSchema }), asyncHandler(submissionsController.createAssignment));
r.delete('/:id/assignments/:assignmentId', requireVerifiedEmail, validate({ ...assignmentParams, body: unassignSchema }), asyncHandler(submissionsController.deleteAssignment));
export default r;
