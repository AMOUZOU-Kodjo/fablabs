import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { requireAuth } from '../../middlewares/require-auth.js';
import { validate } from '../../middlewares/validate.js';
import { organizationsController } from '../../../modules/organizations/organizations.controller.js';
import { writableQuery } from '../../../shared/utils/pagination.js';

const r = Router();
const id = { params: z.object({ id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i) }) };
const idLang = { params: z.object({ id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i), lang: z.enum(['fr','en','tg','ewe']) }) };
const idMember = { params: z.object({ id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i), membershipId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i) }) };
const listQuery = z.object({
  type: z.enum(['fablab','school','training','ngo','company','public_institution','other']).optional(),
  region: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).optional(),
  verificationStatus: z.enum(['draft','under_review','needs_more_info','verified','rejected','suspended','expired']).optional(),
  q: z.string().min(1).max(200).optional(),
  lang: z.enum(['fr','en']).optional(),
  sort: z.string().regex(/^(name|createdAt|verificationStatus):(asc|desc)$/).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
}).strict();
r.get('/', writableQuery, validate({ query: listQuery }), asyncHandler(organizationsController.list));
r.get('/:id', writableQuery, validate({ ...id, query: z.object({ lang: z.enum(['fr','en']).optional() }).strict() }), asyncHandler(organizationsController.getById));
r.post('/', requireAuth, validate({ body: z.object({ orgType: z.string(), slug: z.string().optional(), translations: z.array(z.record(z.any())).optional(), location: z.record(z.any()).optional(), website: z.string().optional(), emailPublic: z.string().optional(), phonePublic: z.string().optional() }).strict() }), asyncHandler(organizationsController.create));
r.patch('/:id', requireAuth, validate({ ...id, body: z.record(z.any()) }), asyncHandler(organizationsController.update));
r.get('/:id/members', requireAuth, validate(id), asyncHandler(organizationsController.listMembers));
r.post('/:id/members', requireAuth, validate({ ...id, body: z.object({ userId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i), memberRole: z.string().optional(), isRepresentative: z.boolean().optional() }).strict() }), asyncHandler(organizationsController.addMember));
r.patch('/:id/members/:membershipId', requireAuth, validate({ ...idMember, body: z.record(z.any()) }), asyncHandler(organizationsController.updateMember));
r.delete('/:id/members/:membershipId', requireAuth, validate(idMember), asyncHandler(organizationsController.removeMember));
r.get('/:id/verification-cases', requireAuth, validate(id), asyncHandler(organizationsController.listVerificationCases));
r.post('/:id/verification-cases', requireAuth, validate(id), asyncHandler(organizationsController.createVerificationCase));
r.post('/:id/translations', requireAuth, validate({ ...id, body: z.object({ lang: z.enum(['fr','en','tg','ewe']), name: z.string().min(1), description: z.string().optional() }).strict() }), asyncHandler(organizationsController.addTranslation));
r.patch('/:id/translations/:lang', requireAuth, validate({ ...idLang, body: z.object({ name: z.string().optional(), description: z.string().optional() }).strict() }), asyncHandler(organizationsController.updateTranslation));
r.delete('/:id/translations/:lang', requireAuth, validate(idLang), asyncHandler(organizationsController.deleteTranslation));
export default r;
