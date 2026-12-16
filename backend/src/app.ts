import express from 'express';
import helmet from 'helmet';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { catalogRouter } from './modules/catalog/routes.js';

export const app = express();

app.use(helmet());
app.use(express.json({ limit: '1mb' }));
app.get('/api/v1/health', (_request, response) => {
  response.json({ status: 'ok' });
});
app.use('/api/v1', catalogRouter);
app.use(notFoundHandler);
app.use(errorHandler);
