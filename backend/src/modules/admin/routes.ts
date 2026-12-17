import { Router } from 'express';
import { requireAdmin, requireUser } from '../../middleware/auth.js';
import { imageBody } from '../../middleware/image.js';
import * as community from '../community/controller.js';
import * as posts from '../posts/controller.js';
import * as reports from '../reports/controller.js';
import * as reviews from '../reviews/controller.js';
import * as catalog from './catalog/controller.js';
import { getDashboard } from './dashboard/controller.js';
import * as users from './users/controller.js';

export const adminRouter = Router();

// Mọi đường dẫn bên dưới đều qua đây, nên không thể quên kiểm tra quyền ở từng endpoint
adminRouter.use(requireUser, requireAdmin);

adminRouter.get('/dashboard', getDashboard);

adminRouter.route('/products').get(catalog.listProducts).post(catalog.createProduct);
adminRouter.route('/products/:id').get(catalog.getProduct).patch(catalog.updateProduct);
adminRouter.post('/products/:id/shades', catalog.createShade);
adminRouter.patch('/shades/:id', catalog.updateShade);
adminRouter.post('/products/:id/variants', catalog.createVariant);
adminRouter.patch('/variants/:id', catalog.updateVariant);
adminRouter.post('/products/:id/images', imageBody, catalog.createImage);
adminRouter.route('/images/:id').put(imageBody, catalog.setImageFile).patch(catalog.updateImage).delete(catalog.deleteImage);

adminRouter.route('/categories').get(catalog.listCategories).post(catalog.createCategory);
adminRouter.route('/categories/:id').patch(catalog.updateCategory).delete(catalog.deleteCategory);
adminRouter.route('/categories/:id/image').put(imageBody, catalog.setCategoryImage).delete(catalog.removeCategoryImage);
adminRouter.route('/brands').get(catalog.listBrands).post(catalog.createBrand);
adminRouter.route('/brands/:id').patch(catalog.updateBrand).delete(catalog.deleteBrand);

adminRouter.get('/users', users.listUsers);
adminRouter.patch('/users/:id', users.updateUser);

adminRouter.get('/reviews', reviews.listForModeration);
adminRouter.patch('/reviews/:id', reviews.moderate);

adminRouter.get('/community-posts', community.listForModeration);
adminRouter.patch('/community-posts/:id', community.moderatePost);
adminRouter.patch('/comments/:id', community.moderateComment);
adminRouter.get('/reports', reports.listReports);
adminRouter.patch('/reports/:id', reports.closeReport);

adminRouter.route('/posts').get(posts.listForAdmin).post(posts.createArticle);
adminRouter.route('/posts/:id').get(posts.getForAdmin).patch(posts.updateArticle).delete(posts.deleteArticle);
adminRouter.put('/posts/:id/image', imageBody, posts.setArticleImage);
adminRouter.delete('/posts/:id/image', posts.removeArticleImage);
