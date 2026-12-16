import { Router } from 'express';
import { optionalUser, requireUser } from '../../middleware/auth.js';
import { rateLimit } from '../../middleware/rate-limit.js';
import * as community from '../community/controller.js';
import * as controller from './controller.js';

const HOUR = 60 * 60_000;

export const postsRouter = Router();

postsRouter.get('/', optionalUser, controller.listPublished);
postsRouter.get('/mine', requireUser, community.listOwnPosts);
postsRouter.get('/:id', optionalUser, controller.getPublished);

// Beauty Tips được soạn ở /admin/posts; phần dưới chỉ dành cho bài cộng đồng
postsRouter.post('/', rateLimit(HOUR, 30), requireUser, community.createPost);
postsRouter.route('/:id').patch(requireUser, community.updatePost).delete(requireUser, community.deletePost);
postsRouter.route('/:id/like').put(requireUser, community.like).delete(requireUser, community.unlike);
postsRouter.get('/:id/comments', optionalUser, community.listComments);
postsRouter.post('/:id/comments', rateLimit(HOUR, 60), requireUser, community.createComment);
