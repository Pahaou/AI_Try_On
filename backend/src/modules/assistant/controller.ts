import type { RequestHandler } from 'express';
import * as service from './service.js';
import { messagesSchema } from './validators.js';

export const answer: RequestHandler = async (request, response) => {
  response.json(await service.answer(messagesSchema.parse(request.body).messages));
};
