import type { RequestHandler } from 'express';
import * as service from './service.js';
import { createSessionSchema, finishSessionSchema, sessionParamsSchema } from './validators.js';

export const createSession: RequestHandler = async (request, response) => {
  response.status(201).json(await service.createSession(createSessionSchema.parse(request.body).shadeId));
};

export const finishSession: RequestHandler = async (request, response) => {
  const { id } = sessionParamsSchema.parse(request.params);
  await service.finishSession(id, finishSessionSchema.parse(request.body));
  response.status(204).end();
};
