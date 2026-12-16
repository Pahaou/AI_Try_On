import type { Product } from '../types/catalog';

// AI Engine mới hỗ trợ son; thêm loại khác ở Giai đoạn 7
export const canTryOn = ({ tryOnType, shades }: Product) => tryOnType === 'LIPSTICK' && shades.length > 0;

export const tryOnPath = (shadeId: string) => `/try-on?shade=${shadeId}`;
