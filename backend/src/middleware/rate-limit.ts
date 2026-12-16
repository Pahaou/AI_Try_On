import { rateLimit as createLimiter, type Options } from 'express-rate-limit';
import { HttpError } from './error.js';

/** Giới hạn số yêu cầu theo IP. */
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
