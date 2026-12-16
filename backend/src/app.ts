import express from 'express';
import helmet from 'helmet';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { catalogRouter } from './modules/catalog/routes.js';
import { tryOnRouter } from './modules/tryon/routes.js';

export const app = express();

// Nginx là proxy duy nhất đứng trước, để giới hạn tần suất theo đúng IP của người dùng
app.set('trust proxy', 1);
app.use(helmet());
app.use(express.json({ limit: '1mb' }));
app.get('/api/v1/health', (_request, response) => {
  response.json({ status: 'ok' });
});
app.use('/api/v1', catalogRouter);
app.use('/api/v1/tryon', tryOnRouter);
app.use(notFoundHandler);
app.use(errorHandler);
