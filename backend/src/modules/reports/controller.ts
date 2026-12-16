import type { RequestHandler } from 'express';
import { currentUser } from '../../middleware/auth.js';
import { idParamsSchema } from '../../validators.js';
import * as service from './service.js';
import { closeReportSchema, createReportSchema, reportListSchema } from './validators.js';

export const createReport: RequestHandler = async (request, response) => {
  await service.createReport(currentUser(response).id, createReportSchema.parse(request.body));
  response.status(204).end();
};

export const listReports: RequestHandler = async (request, response) => {
  const { status, page, limit } = reportListSchema.parse(request.query);
  response.json(await service.listReports(status, page, limit));
};

export const closeReport: RequestHandler = async (request, response) => {
  await service.closeReport(idParamsSchema.parse(request.params).id, closeReportSchema.parse(request.body).status);
  response.status(204).end();
};
