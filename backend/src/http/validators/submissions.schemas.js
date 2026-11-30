import { z } from 'zod';
import { uuid } from './common.schemas.js';

const lang = z.enum(['fr', 'en']);
const translation = z.object({
  lang,
  title: z.string().min(1).max(300),
  summary: z.string().nullable().optional(),
  body: z.string().nullable().optional(),
  tags: z.array(z.string()).optional(),
}).strict();

export const createSubmissionSchema = z.object({
  archiveItemId: uuid,
  submissionKind: z.enum(['new', 'update', 'correction', 'verification_related']).optional(),
  note: z.string().max(2000).optional(),
}).strict();

export const correctionSchema = z.object({
  translations: z.array(translation).optional(),
  specialized: z.record(z.any()).optional(),
  fileIds: z.array(uuid).optional(),
  changeSummary: z.string().min(1).max(2000),
  isMajorChange: z.boolean().optional(),
}).strict();

export const decisionSchema = z.object({
  decision: z.enum(['approve', 'request_changes', 'reject']),
  contentVersionId: uuid,
  comment: z.string().max(2000).optional(),
}).strict();

export const transitionSchema = z.object({ reason: z.string().min(1).max(2000).optional() }).strict();

export const assignmentSchema = z.object({
  moderatorId: uuid,
  assignmentKind: z.enum(['manual', 'replacement']).optional(),
  justification: z.string().max(2000).optional(),
  recommendationId: uuid.optional(),
}).strict();

export const unassignSchema = z.object({ reason: z.string().min(1).max(2000) }).strict();
export const recommendSchema = z.object({ force: z.boolean().optional() }).strict();
export const listSubmissionsSchema = z.object({
  scope: z.enum(['mine', 'assigned']).optional(),
  status: z.string().optional(),
  kind: z.enum(['new', 'update', 'correction', 'verification_related']).optional(),
  q: z.string().trim().max(120).optional(),
  archiveItemId: uuid.optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

export const submissionsStatsSchema = z.object({
  scope: z.enum(['mine', 'assigned']).optional(),
}).strict();
