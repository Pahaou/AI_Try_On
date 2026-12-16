import { Router } from 'express';
import * as controller from './controller.js';

export const postsRouter = Router();

postsRouter.get('/', controller.listPublished);
postsRouter.get('/:id', controller.getPublished);
