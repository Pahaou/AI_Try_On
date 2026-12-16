import type { RequestHandler } from 'express';
import { z } from 'zod';
import { currentUser } from '../../middleware/auth.js';
import { pageSchema } from '../../validators.js';
import { requireProduct, toPublicProduct } from '../catalog/service.js';
import * as repository from './repository.js';

const paramsSchema = z.object({ productId: z.uuid() });

export const listFavorites: RequestHandler = async (request, response) => {
  const { page, limit } = pageSchema.parse(request.query);
  const [rows, total] = await repository.findFavorites(currentUser(response).id, page, limit);
  response.json({ items: rows.map(({ product }) => toPublicProduct(product)), page, limit, total });
};

export const listFavoriteIds: RequestHandler = async (_request, response) => {
  response.json((await repository.findFavoriteIds(currentUser(response).id)).map(({ productId }) => productId));
};

export const addFavorite: RequestHandler = async (request, response) => {
  const { productId } = paramsSchema.parse(request.params);
  await requireProduct({ id: productId });
  await repository.addFavorite(currentUser(response).id, productId);
  response.status(204).end();
};

export const removeFavorite: RequestHandler = async (request, response) => {
  await repository.removeFavorite(currentUser(response).id, paramsSchema.parse(request.params).productId);
  response.status(204).end();
};
