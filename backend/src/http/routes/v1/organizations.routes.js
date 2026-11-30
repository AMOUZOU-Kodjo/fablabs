import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { requireAuth, requireVerifiedEmail } from '../../middlewares/require-auth.js';
import { validate } from '../../middlewares/validate.js';
import { organizationsController } from '../../../modules/organizations/organizations.controller.js';
import { writableQuery } from '../../../shared/utils/pagination.js';

const r = Router();
const id = { params: z.object({ id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i) }) };
const idLang = { params: z.object({ id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i), lang: z.enum(['fr','en','tg','ewe']) }) };
const idMember = { params: z.object({ id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i), membershipId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i) }) };
const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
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
const translationSchema = z.object({ lang: z.enum(['fr','en','tg','ewe']), name: z.string().min(1).max(200), description: z.string().max(5000).nullable().optional() }).strict();
const locationSchema = z.object({
  regionId: uuid,
  addressLine: z.string().max(255).optional(),
  city: z.string().max(120).optional(),
  postalCode: z.string().max(16).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
}).strict();
const createOrganizationSchema = z.object({
  orgType: z.enum(['fablab','school','training','ngo','company','public_institution','other']),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(160).optional(),
  translations: z.array(translationSchema).min(1),
  location: locationSchema.nullable().optional(),
  website: z.string().url().max(1024).nullable().optional(),
  emailPublic: z.string().email().max(320).nullable().optional(),
  phonePublic: z.string().max(32).nullable().optional(),
  logoFileId: uuid.nullable().optional(),
}).strict();
const updateOrganizationSchema = createOrganizationSchema.partial().superRefine((value, ctx) => {
  if (!Object.keys(value).length) ctx.addIssue({ code: 'custom', message: 'empty' });
});
r.get('/', writableQuery, validate({ query: listQuery }), asyncHandler(organizationsController.list));
r.get('/:id', writableQuery, validate({ ...id, query: z.object({ lang: z.enum(['fr','en']).optional() }).strict() }), asyncHandler(organizationsController.getById));
r.get('/:id/manage', requireAuth, validate({ ...id, query: z.object({ lang: z.enum(['fr','en']).optional() }).strict() }), asyncHandler(organizationsController.getForEdit));
r.post('/', requireAuth, requireVerifiedEmail, validate({ body: createOrganizationSchema }), asyncHandler(organizationsController.create));
r.patch('/:id', requireAuth, requireVerifiedEmail, validate({ ...id, body: updateOrganizationSchema }), asyncHandler(organizationsController.update));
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
