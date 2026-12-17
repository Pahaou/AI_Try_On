import { waitUntil } from '@vercel/functions';
import type { CookieOptions, Request, RequestHandler, Response } from 'express';
import { env } from '../../config/env.js';
import { currentUser } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/error.js';
import * as service from './service.js';
import {
  changePasswordSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema
} from './validators.js';

const COOKIE = 'refresh_token';
const cookieOptions: CookieOptions = {
  httpOnly: true,
  // Chỉ tắt khi chạy thử qua http, vì Safari không lưu cookie Secure ở localhost
  secure: env.APP_URL.startsWith('https:'),
  sameSite: 'strict',
  path: '/api/v1/auth'
};

const readCookie = (request: Request) => request.headers.cookie?.match(/(?:^|;\s*)refresh_token=([^;]+)/)?.[1];
const clearCookie = (response: Response) => response.clearCookie(COOKIE, cookieOptions);

type Session = Awaited<ReturnType<typeof service.login>>;

const sendSession = (response: Response, { refreshToken, ...body }: Session) =>
  response.cookie(COOKIE, refreshToken, { ...cookieOptions, maxAge: service.SESSION_MS }).json(body);

export const register: RequestHandler = async (request, response) => {
  sendSession(response.status(201), await service.register(registerSchema.parse(request.body)));
};

export const login: RequestHandler = async (request, response) => {
  const { email, password } = loginSchema.parse(request.body);
  sendSession(response, await service.login(email, password));
};

export const refresh: RequestHandler = async (request, response) => {
  const token = readCookie(request);
  // Khách chưa từng đăng nhập không phải là lỗi
  if (!token) return void response.status(204).end();
  try {
    sendSession(response, await service.refresh(token));
  } catch (error) {
    clearCookie(response);
    throw error;
  }
};

export const logout: RequestHandler = async (request, response) => {
  const token = readCookie(request);
  if (token) await service.logout(token);
  clearCookie(response).status(204).end();
};

export const forgotPassword: RequestHandler = (request, response) => {
  if (!env.SMTP_URL) throw new HttpError(503, 'EMAIL_UNAVAILABLE', 'Cửa hàng chưa bật gửi email. Hãy liên hệ cửa hàng để được hỗ trợ');
  const { email } = forgotPasswordSchema.parse(request.body);
  // Không chờ kết quả, để thời gian trả lời không tiết lộ email có tồn tại hay không
  waitUntil(service.requestPasswordReset(email).catch((error) => console.error('Password reset failed', error)));
  response.status(202).end();
};

export const resetPassword: RequestHandler = async (request, response) => {
  const { token, password } = resetPasswordSchema.parse(request.body);
  await service.resetPassword(token, password);
  response.status(204).end();
};

export const getProfile: RequestHandler = (_request, response) => {
  response.json(currentUser(response));
};

export const updateProfile: RequestHandler = async (request, response) => {
  response.json(await service.updateName(currentUser(response).id, updateProfileSchema.parse(request.body).name));
};

export const changePassword: RequestHandler = async (request, response) => {
  const { currentPassword, newPassword } = changePasswordSchema.parse(request.body);
  sendSession(response, await service.changePassword(currentUser(response), currentPassword, newPassword));
};

export const deleteAccount: RequestHandler = async (request, response) => {
  await service.deleteAccount(currentUser(response).id, deleteAccountSchema.parse(request.body).password);
  clearCookie(response).status(204).end();
};
