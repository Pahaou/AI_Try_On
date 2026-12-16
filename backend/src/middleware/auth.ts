import type { RequestHandler, Response } from 'express';
import { getActiveUser, type CurrentUser } from '../modules/auth/service.js';
import { readAccessToken } from '../modules/auth/tokens.js';
import { HttpError } from './error.js';

/** Đọc người dùng từ database ở mỗi yêu cầu, nên khóa tài khoản hay đổi quyền có hiệu lực ngay. */
export const requireUser: RequestHandler = async (request, response, next) => {
  const token = request.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  const id = token && (await readAccessToken(token));
  const user = id && (await getActiveUser(id));
  if (!user) throw new HttpError(401, 'UNAUTHENTICATED', 'Bạn cần đăng nhập');
  response.locals.user = user;
  next();
};

/** Dùng sau requireUser. */
export const requireAdmin: RequestHandler = (_request, response, next) => {
  if (!currentUser(response).roles.includes('ADMIN')) {
    throw new HttpError(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện việc này');
  }
  next();
};

export const currentUser = (response: Response) => response.locals.user as CurrentUser;
