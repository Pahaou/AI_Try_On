import { Router } from 'express';
import { requireUser } from '../../middleware/auth.js';
import * as controller from './controller.js';

export const notificationsRouter = Router();

notificationsRouter.use(requireUser);
notificationsRouter.route('/').get(controller.listNotifications).patch(controller.markAllRead);
notificationsRouter.patch('/:id', controller.markRead);
