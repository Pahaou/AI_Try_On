import { Router } from 'express';
import * as controller from './controller.js';

export const catalogRouter = Router();

catalogRouter.get('/categories', controller.listCategories);
catalogRouter.get('/brands', controller.listBrands);
catalogRouter.get('/products', controller.listProducts);
catalogRouter.get('/products/:id', controller.getProduct);
