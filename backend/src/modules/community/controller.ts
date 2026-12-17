import type { RequestHandler } from 'express';
import { currentUser, viewerId } from '../../middleware/auth.js';
import { idParamsSchema, moderationQuerySchema, moderationSchema, pageSchema } from '../../validators.js';
import * as service from './service.js';
import { commentSchema, communityPostSchema, createPostSchema, moderatePostSchema } from './validators.js';

export const listOwnPosts: RequestHandler = async (request, response) => {
  const { page, limit } = pageSchema.parse(request.query);
  response.json(await service.listOwnPosts(currentUser(response).id, page, limit));
};
export const createPost: RequestHandler = async (request, response) => {
  response.status(201).json(await service.createPost(currentUser(response).id, createPostSchema.parse(request.body)));
};
export const updatePost: RequestHandler = async (request, response) => {
  const { id } = idParamsSchema.parse(request.params);
  await service.updatePost(id, currentUser(response).id, communityPostSchema.parse(request.body));
  response.status(204).end();
};
export const deletePost: RequestHandler = async (request, response) => {
  await service.deletePost(idParamsSchema.parse(request.params).id, currentUser(response).id);
  response.status(204).end();
};

export const like: RequestHandler = async (request, response) => {
  await service.like(idParamsSchema.parse(request.params).id, currentUser(response).id);
  response.status(204).end();
};
export const unlike: RequestHandler = async (request, response) => {
  await service.unlike(idParamsSchema.parse(request.params).id, currentUser(response).id);
  response.status(204).end();
};

export const listComments: RequestHandler = async (request, response) => {
  const { page, limit } = pageSchema.parse(request.query);
  response.json(await service.listComments(idParamsSchema.parse(request.params).id, viewerId(response), page, limit));
};
export const createComment: RequestHandler = async (request, response) => {
  const { id } = idParamsSchema.parse(request.params);
  const { body } = commentSchema.parse(request.body);
  response.status(201).json(await service.createComment(id, currentUser(response).id, body));
};
export const deleteComment: RequestHandler = async (request, response) => {
  await service.deleteComment(idParamsSchema.parse(request.params).id, currentUser(response).id);
  response.status(204).end();
};

// ---------- Quản trị ----------

export const listForModeration: RequestHandler = async (request, response) => {
  const { status, page, limit } = moderationQuerySchema.parse(request.query);
  response.json(await service.listForModeration(status, page, limit));
};
export const moderatePost: RequestHandler = async (request, response) => {
  const { id } = idParamsSchema.parse(request.params);
  const { status, updatedAt } = moderatePostSchema.parse(request.body);
  await service.moderatePost(id, status, updatedAt);
  response.status(204).end();
};
export const moderateComment: RequestHandler = async (request, response) => {
  await service.moderateComment(idParamsSchema.parse(request.params).id, moderationSchema.parse(request.body).status);
  response.status(204).end();
};
