import { Router } from 'express';
import { optionalUser, requireUser } from '../../middleware/auth.js';
import { imageBody } from '../../middleware/image.js';
import { rateLimit } from '../../middleware/rate-limit.js';
import * as controller from './controller.js';

export const tryOnRouter = Router();

// Khách chưa đăng nhập cũng ghi được vào database, nên phải giới hạn theo IP.
tryOnRouter.use(rateLimit(60_000, 120));
tryOnRouter.post('/sessions', optionalUser, controller.createSession);
tryOnRouter.patch('/sessions/:id', optionalUser, controller.finishSession);

tryOnRouter.use(requireUser);
const uploadLimit = rateLimit(60 * 60_000, 60);
tryOnRouter.post('/sessions/:id/results', uploadLimit, imageBody, controller.saveResult);
tryOnRouter.put('/sessions/:id/input', uploadLimit, imageBody, controller.saveInput);
tryOnRouter.route('/sessions').get(controller.listSessions).delete(controller.deleteHistory);
tryOnRouter.delete('/sessions/:id', controller.deleteSession);
tryOnRouter.get('/results', controller.listResults);
tryOnRouter.delete('/results/:id', controller.deleteResult);
