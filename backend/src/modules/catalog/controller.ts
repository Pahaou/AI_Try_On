import type { RequestHandler } from 'express';
import * as service from './service.js';
import { productParamsSchema, productQuerySchema } from './validators.js';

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
  response.json(await service.getProduct(productParamsSchema.parse(request.params).id));
};
