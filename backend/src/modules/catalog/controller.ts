import type { RequestHandler } from 'express';
import { keyParamsSchema } from '../../validators.js';
import * as service from './service.js';
import { productQuerySchema } from './validators.js';

export const listCategories: RequestHandler = async (_request, response) => {
  response.json(await service.listCategories());
};

export const listBrands: RequestHandler = async (_request, response) => {
  response.json(await service.listBrands());
};

export const listProducts: RequestHandler = async (request, response) => {
  response.json(await service.listProducts(productQuerySchema.parse(request.query)));
};

export const getProduct: RequestHandler = async (request, response) => {
  response.json(await service.getProduct(keyParamsSchema.parse(request.params).id));
};
