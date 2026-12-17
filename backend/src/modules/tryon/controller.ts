import type { RequestHandler } from 'express';
import { currentUser, viewerId } from '../../middleware/auth.js';
import { idParamsSchema, pageSchema } from '../../validators.js';
import * as service from './service.js';
import { consentSchema, createSessionSchema, finishSessionSchema, saveResultSchema } from './validators.js';

const idOf = (params: unknown) => idParamsSchema.parse(params).id;

export const createSession: RequestHandler = async (request, response) => {
  const { shadeId } = createSessionSchema.parse(request.body);
  response.status(201).json(await service.createSession(shadeId, viewerId(response)));
};
export const finishSession: RequestHandler = async (request, response) => {
  await service.finishSession(idOf(request.params), viewerId(response) ?? null, finishSessionSchema.parse(request.body));
  response.status(204).end();
};

export const saveResult: RequestHandler = async (request, response) => {
  const { intensity, consentVersion } = saveResultSchema.parse(request.query);
  const result = await service.saveResult(idOf(request.params), currentUser(response).id, request.body, intensity, consentVersion);
  response.status(201).json(result);
};
export const saveInput: RequestHandler = async (request, response) => {
  const { consentVersion } = consentSchema.parse(request.query);
  await service.saveInput(idOf(request.params), currentUser(response).id, request.body, consentVersion);
  response.status(204).end();
};

export const listSessions: RequestHandler = async (request, response) => {
  const { page, limit } = pageSchema.parse(request.query);
  response.json(await service.listSessions(currentUser(response).id, page, limit));
};
export const listResults: RequestHandler = async (request, response) => {
  const { page, limit } = pageSchema.parse(request.query);
  response.json(await service.listResults(currentUser(response).id, page, limit));
};

export const deleteResult: RequestHandler = async (request, response) => {
  await service.deleteResult(idOf(request.params), currentUser(response).id);
  response.status(204).end();
};
export const deleteSession: RequestHandler = async (request, response) => {
  await service.deleteSession(idOf(request.params), currentUser(response).id);
  response.status(204).end();
};
export const deleteHistory: RequestHandler = async (_request, response) => {
  await service.deleteHistory(currentUser(response).id);
  response.status(204).end();
};
