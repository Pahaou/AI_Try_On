import { Router } from 'express';
import { rateLimit } from '../../middleware/rate-limit.js';
import * as controller from './controller.js';

export const tryOnRouter = Router();

// Khách chưa đăng nhập cũng ghi được vào database, nên phải giới hạn theo IP.
tryOnRouter.use(rateLimit(60_000, 120));
tryOnRouter.post('/sessions', controller.createSession);
tryOnRouter.patch('/sessions/:id', controller.finishSession);
