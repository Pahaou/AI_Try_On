import { Router } from 'express';
import { requireUser } from '../../middleware/auth.js';
import { rateLimit } from '../../middleware/rate-limit.js';
import * as controller from './controller.js';

const MINUTE = 60_000;
// Chỉ đếm lần sai, để nhiều người dùng chung một IP vẫn đăng nhập được
const passwordLimit = rateLimit(15 * MINUTE, 10, { skipSuccessfulRequests: true });

export const authRouter = Router();

authRouter.post('/register', rateLimit(60 * MINUTE, 20), controller.register);
authRouter.post('/login', passwordLimit, controller.login);
// Mỗi lần mở trang gọi một lần, kể cả khách, nên cũng chỉ đếm lần sai
authRouter.post('/refresh', rateLimit(MINUTE, 60, { skipSuccessfulRequests: true }), controller.refresh);
authRouter.post('/logout', controller.logout);
authRouter.post('/password/forgot', rateLimit(15 * MINUTE, 5), controller.forgotPassword);
authRouter.post('/password/reset', passwordLimit, controller.resetPassword);

authRouter.get('/profile', requireUser, controller.getProfile);
authRouter.patch('/profile', requireUser, controller.updateProfile);
authRouter.delete('/profile', passwordLimit, requireUser, controller.deleteAccount);
authRouter.put('/password', passwordLimit, requireUser, controller.changePassword);
