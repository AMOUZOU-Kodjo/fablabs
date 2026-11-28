import { z } from 'zod';
export const uuid = z.string().uuid();
export const paginationQuery = z.object({ limit: z.coerce.number().int().min(1).max(100).optional(), cursor: z.string().optional(), page: z.coerce.number().int().min(1).optional() }).passthrough();
export const langParam = z.object({ lang: z.enum(['fr','en','tg','ewe']) });
export const idParam = z.object({ id: uuid });
