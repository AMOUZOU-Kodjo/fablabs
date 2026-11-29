import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { requireAuth, requireVerifiedEmail } from '../../middlewares/require-auth.js';
import { validate } from '../../middlewares/validate.js';
import { archivesController } from '../../../modules/archives/archives.controller.js';
import { writableQuery } from '../../../shared/utils/pagination.js';

const r = Router();
const id = { params: z.object({ id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i) }) };
const idLang = { params: z.object({ id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i), lang: z.enum(['fr','en','tg','ewe']) }) };
const translationSchema = z.object({ lang: z.enum(['fr','en','tg','ewe']), title: z.string().min(1), summary: z.string().optional(), body: z.string().optional(), tags: z.array(z.string()).optional() }).strict();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => !Number.isNaN(Date.parse(v)));
const listQuery = z.object({
  type: z.enum(['project','document','equipment','event','resource']).optional(),
  region: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).optional(),
  organization: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i).optional(),
  category: z.string().regex(/^[a-z0-9_-]{1,64}$/).optional(),
  lang: z.enum(['fr','en']).optional(),
  dateFrom: isoDate.optional(),
  dateTo: isoDate.optional(),
  q: z.string().min(1).max(200).optional(),
  sort: z.string().regex(/^(publicationDate|title|createdAt|updatedAt):(asc|desc)$/).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

r.get('/', writableQuery, validate({ query: listQuery }), asyncHandler(archivesController.list));
r.get('/:id', writableQuery, validate({ ...id, query: z.object({ lang: z.enum(['fr','en']).optional() }).strict() }), asyncHandler(archivesController.getById));
const createDraftSchema = z.object({
  itemType: z.string().min(1),
  organizationId: z.string().uuid().optional().nullable(),
  locationId: z.string().uuid().optional().nullable(),
  sensitivity: z.enum(['public','internal','restricted','confidential']).optional(),
  visibility: z.enum(['public','authenticated','organization','explicit_permissions']).optional(),
  translations: z.array(translationSchema).min(1),
  fileIds: z.array(z.string().uuid()).optional(),
  licenseCode: z.string().max(64).optional().nullable(),
  attributionText: z.string().max(2000).optional().nullable(),
  reuseAllowed: z.boolean().optional(),
  validFrom: z.string().datetime().optional().nullable(),
  validTo: z.string().datetime().optional().nullable(),
}).strict();
const updateDraftSchema = createDraftSchema.partial().strict();

r.post('/', requireAuth, requireVerifiedEmail, validate({ body: createDraftSchema }), asyncHandler(archivesController.createDraft));
r.patch('/:id', requireAuth, requireVerifiedEmail, validate({ ...id, body: updateDraftSchema }), asyncHandler(archivesController.updateDraft));
r.post('/:id/translations', requireAuth, requireVerifiedEmail, validate({ ...id, body: translationSchema }), asyncHandler(archivesController.addTranslation));
r.patch('/:id/translations/:lang', requireAuth, requireVerifiedEmail, validate({ ...idLang, body: translationSchema.partial().strict() }), asyncHandler(archivesController.updateTranslation));
r.delete('/:id/translations/:lang', requireAuth, requireVerifiedEmail, validate(idLang), asyncHandler(archivesController.deleteTranslation));
export default r;
