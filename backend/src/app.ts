import express from 'express';
import helmet from 'helmet';
import { requireUser } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { rateLimit } from './middleware/rate-limit.js';
import { adminRouter } from './modules/admin/routes.js';
import { answer } from './modules/assistant/controller.js';
import { authRouter } from './modules/auth/routes.js';
import { catalogRouter } from './modules/catalog/routes.js';
import { deleteComment } from './modules/community/controller.js';
import { favoritesRouter } from './modules/favorites/routes.js';
import { cleanMedia } from './modules/media/controller.js';
import { notificationsRouter } from './modules/notifications/routes.js';
import { postsRouter } from './modules/posts/routes.js';
import { createReport } from './modules/reports/controller.js';
import { reviewsRouter } from './modules/reviews/routes.js';
import { tryOnRouter } from './modules/tryon/routes.js';

export const app = express();

// Nginx, hoặc Vercel, là proxy duy nhất đứng trước, để giới hạn tần suất theo đúng IP của người dùng
app.set('trust proxy', 1);
app.use(helmet());
app.use(express.json({ limit: '1mb' }));
app.get('/api/v1/health', (_request, response) => {
  response.json({ status: 'ok' });
});
app.use('/api/v1', catalogRouter);
app.use('/api/v1', reviewsRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/favorites', favoritesRouter);
app.use('/api/v1/posts', postsRouter);
app.delete('/api/v1/comments/:id', requireUser, deleteComment);
app.post('/api/v1/reports', rateLimit(60 * 60_000, 30), requireUser, createReport);
app.post('/api/v1/assistant/messages', rateLimit(60 * 60_000, 40), answer);
app.use('/api/v1/notifications', notificationsRouter);
app.use('/api/v1/tryon', tryOnRouter);
app.use('/api/v1/admin', adminRouter);
app.get('/api/v1/cron/clean-media', cleanMedia);
app.use(notFoundHandler);
app.use(errorHandler);
