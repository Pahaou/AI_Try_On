import type { RequestHandler } from 'express';
import { currentUser } from '../../middleware/auth.js';
import { idParamsSchema, keyParamsSchema } from '../../validators.js';
import * as repository from './repository.js';
import * as service from './service.js';
import { createArticleSchema, postListSchema, updateArticleSchema } from './validators.js';

export const listPublished: RequestHandler = async (request, response) => {
  const { page, limit } = postListSchema.parse(request.query);
  response.json(await service.listPublished(page, limit));
};
export const getPublished: RequestHandler = async (request, response) => {
  response.json(await service.getPublished(keyParamsSchema.parse(request.params).id));
};

// ---------- Quản trị ----------

export const listForAdmin: RequestHandler = async (request, response) => {
  const { page, limit } = postListSchema.parse(request.query);
  response.json(await service.listForAdmin(page, limit));
};
export const getForAdmin: RequestHandler = async (request, response) => {
  response.json(await service.getForAdmin(idParamsSchema.parse(request.params).id));
};
export const createArticle: RequestHandler = async (request, response) => {
  response.status(201).json(await repository.createArticle(currentUser(response).id, createArticleSchema.parse(request.body)));
};
export const updateArticle: RequestHandler = async (request, response) => {
  await repository.updateArticle(idParamsSchema.parse(request.params).id, updateArticleSchema.parse(request.body));
  response.status(204).end();
};
export const deleteArticle: RequestHandler = async (request, response) => {
  await repository.deleteArticle(idParamsSchema.parse(request.params).id);
  response.status(204).end();
};
