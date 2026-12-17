import type { RequestHandler } from 'express';
import { idParamsSchema } from '../../../validators.js';
import * as repository from './repository.js';
import * as service from './service.js';
import * as schemas from './validators.js';

const idOf = (params: unknown) => idParamsSchema.parse(params).id;

export const listProducts: RequestHandler = async (request, response) => {
  response.json(await service.listProducts(schemas.productListSchema.parse(request.query)));
};
export const getProduct: RequestHandler = async (request, response) => {
  response.json(await service.getProduct(idOf(request.params)));
};
export const createProduct: RequestHandler = async (request, response) => {
  response.status(201).json(await repository.createProduct(schemas.createProductSchema.parse(request.body)));
};
export const updateProduct: RequestHandler = async (request, response) => {
  await repository.updateProduct(idOf(request.params), schemas.updateProductSchema.parse(request.body));
  response.status(204).end();
};

export const createShade: RequestHandler = async (request, response) => {
  response.status(201).json(await repository.createShade(idOf(request.params), schemas.createShadeSchema.parse(request.body)));
};
export const updateShade: RequestHandler = async (request, response) => {
  await repository.updateShade(idOf(request.params), schemas.updateShadeSchema.parse(request.body));
  response.status(204).end();
};

export const createVariant: RequestHandler = async (request, response) => {
  response.status(201).json(await repository.createVariant(idOf(request.params), schemas.createVariantSchema.parse(request.body)));
};
export const updateVariant: RequestHandler = async (request, response) => {
  await repository.updateVariant(idOf(request.params), schemas.updateVariantSchema.parse(request.body));
  response.status(204).end();
};

export const createImage: RequestHandler = async (request, response) => {
  const { shadeId } = schemas.createImageSchema.parse(request.query);
  response.status(201).json(await service.createImage(idOf(request.params), request.body, shadeId));
};
export const updateImage: RequestHandler = async (request, response) => {
  await service.updateImage(idOf(request.params), schemas.updateImageSchema.parse(request.body));
  response.status(204).end();
};
export const setImageFile: RequestHandler = async (request, response) => {
  await service.setImageFile(idOf(request.params), request.body);
  response.status(204).end();
};
export const deleteImage: RequestHandler = async (request, response) => {
  await service.deleteImage(idOf(request.params));
  response.status(204).end();
};

export const listCategories: RequestHandler = async (_request, response) => {
  response.json(await service.listCategories());
};
export const createCategory: RequestHandler = async (request, response) => {
  response.status(201).json(await service.createCategory(schemas.createCategorySchema.parse(request.body)));
};
export const updateCategory: RequestHandler = async (request, response) => {
  await service.updateCategory(idOf(request.params), schemas.updateCategorySchema.parse(request.body));
  response.status(204).end();
};
export const deleteCategory: RequestHandler = async (request, response) => {
  await service.deleteCategory(idOf(request.params));
  response.status(204).end();
};
export const setCategoryImage: RequestHandler = async (request, response) => {
  await service.setCategoryImage(idOf(request.params), request.body);
  response.status(204).end();
};
export const removeCategoryImage: RequestHandler = async (request, response) => {
  await service.removeCategoryImage(idOf(request.params));
  response.status(204).end();
};

export const listBrands: RequestHandler = async (_request, response) => {
  response.json(await service.listBrands());
};
export const createBrand: RequestHandler = async (request, response) => {
  response.status(201).json(await repository.createBrand(schemas.createBrandSchema.parse(request.body)));
};
export const updateBrand: RequestHandler = async (request, response) => {
  await repository.updateBrand(idOf(request.params), schemas.updateBrandSchema.parse(request.body));
  response.status(204).end();
};
export const deleteBrand: RequestHandler = async (request, response) => {
  await repository.deleteBrand(idOf(request.params));
  response.status(204).end();
};
