import type { RequestHandler } from 'express';
import { currentUser, viewerId } from '../../middleware/auth.js';
import { idParamsSchema, keyParamsSchema, pageSchema } from '../../validators.js';
import * as community from '../community/service.js';
import * as repository from './repository.js';
import * as service from './service.js';
import { createArticleSchema, postListSchema, updateArticleSchema } from './validators.js';

export const listPublished: RequestHandler = async (request, response) => {
  const { kind, page, limit } = postListSchema.parse(request.query);
  const list = kind === 'COMMUNITY' ? community.listPosts(viewerId(response), page, limit) : service.listPublished(page, limit);
  response.json(await list);
};
export const getPublished: RequestHandler = async (request, response) => {
  const key = keyParamsSchema.parse(request.params).id;
  const article = await service.findPublished(key);
  // Chỉ bài Beauty Tips có slug; UUID có thể thuộc cả hai loại
  if (article) response.json(article);
  else if ('id' in key) response.json(await community.getPost(key.id, viewerId(response)));
  else throw service.postNotFound();
};

// ---------- Quản trị ----------

export const listForAdmin: RequestHandler = async (request, response) => {
  const { page, limit } = pageSchema.parse(request.query);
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
  await service.deleteArticle(idParamsSchema.parse(request.params).id);
  response.status(204).end();
};
export const setArticleImage: RequestHandler = async (request, response) => {
  await service.setImage(idParamsSchema.parse(request.params).id, request.body);
  response.status(204).end();
};
export const removeArticleImage: RequestHandler = async (request, response) => {
  await service.removeImage(idParamsSchema.parse(request.params).id);
  response.status(204).end();
};
