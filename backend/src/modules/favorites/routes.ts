import { Router } from 'express';
import { requireUser } from '../../middleware/auth.js';
import * as controller from './controller.js';

export const favoritesRouter = Router();

favoritesRouter.use(requireUser);
favoritesRouter.get('/', controller.listFavorites);
favoritesRouter.get('/ids', controller.listFavoriteIds);
favoritesRouter.put('/:productId', controller.addFavorite);
favoritesRouter.delete('/:productId', controller.removeFavorite);
