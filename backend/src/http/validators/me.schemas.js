import { z } from 'zod';

export const patchMeSchema = z.object({
  displayName: z.string().min(1).max(120).optional(),
  bio: z.string().max(2000).nullable().optional(),
  avatarFileId: z.string().uuid().nullable().optional(),
  locale: z.enum(['fr','en']).optional(),
  publicProfile: z.boolean().optional(),
}).strict();

export const patchLangSchema = z.object({ lang: z.enum(['fr','en']) }).strict();
export const patchPasswordSchema = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(12) }).strict();

export const notificationPreferencesSchema = z.object({
  email: z.object({
    submissionUpdates: z.boolean().optional(),
    moderationAlerts: z.boolean().optional(),
    organizationUpdates: z.boolean().optional(),
    security: z.literal(true).optional(),
  }).strict().optional(),
  // legacy flat shape
  emailSubmissionUpdates: z.boolean().optional(),
  emailModerationAlerts: z.boolean().optional(),
  emailOrganizationUpdates: z.boolean().optional(),
  security: z.boolean().optional(),
  account: z.boolean().optional(),
}).strict();
