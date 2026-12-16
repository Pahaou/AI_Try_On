import type { RequestHandler } from 'express';
import { z } from 'zod';
import * as service from './service.js';

const querySchema = z.object({ from: z.iso.datetime().transform((value) => new Date(value)) });

export const getDashboard: RequestHandler = async (request, response) => {
  response.json(await service.getDashboard(querySchema.parse(request.query).from));
};
