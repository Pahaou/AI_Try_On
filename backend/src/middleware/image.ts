import express, { type RequestHandler } from 'express';
import { HttpError } from './error.js';

/** Đọc loại ảnh từ nội dung, vì header do người gửi tự khai. */
const isImage = (file: Buffer) =>
  file.subarray(0, 3).toString('hex') === 'ffd8ff' ||
  file.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' ||
  (file.subarray(0, 4).toString() === 'RIFF' && file.subarray(8, 12).toString() === 'WEBP');

const requireImage: RequestHandler = (request, _response, next) => {
  if (!Buffer.isBuffer(request.body) || !isImage(request.body)) {
    throw new HttpError(415, 'UNSUPPORTED_MEDIA', 'Chỉ nhận ảnh JPEG, PNG hoặc WebP');
  }
  next();
};

/** Body là chính tệp ảnh, tối đa 5 MB. Nginx có giới hạn riêng, phải lớn hơn số này. */
export const imageBody = [express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb' }), requireImage];
