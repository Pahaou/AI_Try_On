import type { RequestHandler } from 'express';
import { currentUser } from '../../../middleware/auth.js';
import { idParamsSchema } from '../../../validators.js';
import * as service from './service.js';
import { updateUserSchema, userListSchema } from './validators.js';

export const listUsers: RequestHandler = async (request, response) => {
  response.json(await service.listUsers(userListSchema.parse(request.query)));
};

export const updateUser: RequestHandler = async (request, response) => {
  const { id } = idParamsSchema.parse(request.params);
  await service.updateUser(id, currentUser(response).id, updateUserSchema.parse(request.body));
  response.status(204).end();
};
