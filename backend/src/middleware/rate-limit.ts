import { rateLimit as createLimiter, type Options } from 'express-rate-limit';
import { HttpError } from './error.js';

/**
 * Giới hạn số yêu cầu theo IP.
 * shortcut: đếm trong bộ nhớ của từng tiến trình, chuyển sang kho đếm chung khi chạy nhiều bản backend (Vercel có thể tự tăng số bản)
 */
export const rateLimit = (windowMs: number, limit: number, options: Partial<Options> = {}) =>
  createLimiter({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: () => {
      throw new HttpError(429, 'RATE_LIMITED', 'Bạn thao tác quá nhanh, hãy thử lại sau ít phút');
    },
    ...options
  });
