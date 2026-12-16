import { Router } from 'express';
import { requireAdmin, requireUser } from '../../middleware/auth.js';
import { rateLimit } from '../../middleware/rate-limit.js';
import * as controller from './controller.js';

export const reviewsRouter = Router();

reviewsRouter.get('/products/:id/reviews', controller.listPublished);

reviewsRouter.get('/reviews/mine', requireUser, controller.listOwn);
reviewsRouter.post('/reviews', rateLimit(60 * 60_000, 30), requireUser, controller.createReview);
reviewsRouter.patch('/reviews/:id', requireUser, controller.updateReview);
reviewsRouter.delete('/reviews/:id', requireUser, controller.deleteReview);

reviewsRouter.get('/admin/reviews', requireUser, requireAdmin, controller.listForModeration);
reviewsRouter.patch('/admin/reviews/:id', requireUser, requireAdmin, controller.moderate);
