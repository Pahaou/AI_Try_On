import type { RequestHandler } from 'express';
import { z } from 'zod';
import { currentUser } from '../../middleware/auth.js';
import { idParamsSchema, pageSchema } from '../../validators.js';
import * as service from './service.js';

const readSchema = z.strictObject({ read: z.literal(true) });

export const listNotifications: RequestHandler = async (request, response) => {
  const { page, limit } = pageSchema.parse(request.query);
  response.json(await service.listNotifications(currentUser(response).id, page, limit));
};

export const markRead: RequestHandler = async (request, response) => {
  const { id } = idParamsSchema.parse(request.params);
  readSchema.parse(request.body);
  await service.markRead(currentUser(response).id, id);
  response.status(204).end();
};

export const markAllRead: RequestHandler = async (request, response) => {
  readSchema.parse(request.body);
  await service.markRead(currentUser(response).id);
  response.status(204).end();
};
