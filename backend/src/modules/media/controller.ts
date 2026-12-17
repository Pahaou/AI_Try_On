import type { RequestHandler } from 'express';
import { env } from '../../config/env.js';
import { notFoundHandler } from '../../middleware/error.js';
import { cleanUpMedia } from './service.js';

/** Vercel gọi mỗi ngày một lần, kèm CRON_SECRET. Khi tự chạy server thì server.ts dọn mỗi giờ. */
export const cleanMedia: RequestHandler = async (request, response, next) => {
  if (!env.CRON_SECRET || request.headers.authorization !== `Bearer ${env.CRON_SECRET}`) return notFoundHandler(request, response, next);
  await cleanUpMedia();
  response.status(204).end();
};
