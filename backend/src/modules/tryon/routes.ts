import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { HttpError } from '../../middleware/error.js';
import * as controller from './controller.js';

export const tryOnRouter = Router();

// Khách chưa đăng nhập cũng ghi được vào database, nên phải giới hạn theo IP.
tryOnRouter.use(
  rateLimit({
    windowMs: 60_000,
    limit: 120,
    standardHeaders: true,
    legacyHeaders: false,
    handler: () => {
      throw new HttpError(429, 'RATE_LIMITED', 'Bạn thao tác quá nhanh, hãy thử lại sau ít phút');
    }
  })
);
tryOnRouter.post('/sessions', controller.createSession);
tryOnRouter.patch('/sessions/:id', controller.finishSession);
