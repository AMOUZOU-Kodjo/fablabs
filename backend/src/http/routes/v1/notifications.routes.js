import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { requireAuth } from '../../middlewares/require-auth.js';
import { validate } from '../../middlewares/validate.js';
import { notificationsController } from '../../../modules/notifications/notifications.controller.js';

const r = Router();
r.use(requireAuth);
r.get('/', asyncHandler(notificationsController.list));
r.get('/unread-count', asyncHandler(notificationsController.unreadCount));
r.patch('/:id/read', validate({ params: z.object({ id: z.string().uuid() }) }), asyncHandler(notificationsController.markOneRead));
r.post('/read-all', asyncHandler(notificationsController.readAll));
// legacy
r.post('/mark-read', validate({ body: z.object({ notificationIds: z.array(z.string().uuid()).optional() }).strict() }), asyncHandler(notificationsController.markRead));
r.post('/:id/read', validate({ params: z.object({ id: z.string().uuid() }) }), asyncHandler(notificationsController.markOneRead));
export default r;
