import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string
  ) {
    super(message);
  }
}

export const notFoundHandler: RequestHandler = () => {
  throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy endpoint');
};

export const errorHandler: ErrorRequestHandler = (error, _request, response, next) => {
  if (response.headersSent) return next(error);

  if (error instanceof HttpError) {
    response.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
    response.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Dữ liệu không hợp lệ', details } });
    return;
  }
  // Lỗi đọc body do Express ném ra, ví dụ JSON sai cú pháp.
  if (error?.status === 413) {
    response.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Dữ liệu gửi lên quá lớn' } });
    return;
  }
  if (error?.status >= 400 && error?.status < 500) {
    response.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Yêu cầu không hợp lệ' } });
    return;
  }

  console.error('Request failed', error);
  response.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Đã xảy ra lỗi máy chủ' } });
};
