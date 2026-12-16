import type { RequestHandler } from 'express';
import { currentUser } from '../../middleware/auth.js';
import { pageSchema } from '../../validators.js';
import { productParamsSchema } from '../catalog/validators.js';
import * as service from './service.js';
import {
  createReviewSchema,
  moderateReviewSchema,
  moderationQuerySchema,
  reviewParamsSchema,
  updateReviewSchema
} from './validators.js';

export const listPublished: RequestHandler = async (request, response) => {
  const { page, limit } = pageSchema.parse(request.query);
  response.json(await service.listPublished(productParamsSchema.parse(request.params).id, page, limit));
};

export const listOwn: RequestHandler = async (_request, response) => {
  response.json(await service.listOwn(currentUser(response).id));
};

export const createReview: RequestHandler = async (request, response) => {
  const { productId, ...content } = createReviewSchema.parse(request.body);
  response.status(201).json(await service.createReview(currentUser(response).id, productId, content));
};

export const updateReview: RequestHandler = async (request, response) => {
  const { id } = reviewParamsSchema.parse(request.params);
  await service.updateReview(id, currentUser(response).id, updateReviewSchema.parse(request.body));
  response.status(204).end();
};

export const deleteReview: RequestHandler = async (request, response) => {
  await service.deleteReview(reviewParamsSchema.parse(request.params).id, currentUser(response).id);
  response.status(204).end();
};

export const listForModeration: RequestHandler = async (request, response) => {
  const { status, page, limit } = moderationQuerySchema.parse(request.query);
  response.json(await service.listForModeration(status, page, limit));
};

export const moderate: RequestHandler = async (request, response) => {
  const { id } = reviewParamsSchema.parse(request.params);
  await service.moderate(id, moderateReviewSchema.parse(request.body).status);
  response.status(204).end();
};
