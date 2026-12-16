import type { MakeupType } from '@beauty-tryon/ai-engine';
import type { Product } from '../types/catalog';

/** Theo thứ tự hiển thị. */
export const TRY_ON_TYPE: Record<MakeupType, string> = {
  LIPSTICK: 'Son',
  BLUSH: 'Má hồng',
  EYESHADOW: 'Phấn mắt',
  FOUNDATION: 'Kem nền'
};

export type TryOnProduct = Product & { tryOnType: MakeupType };

export const canTryOn = (product: Product): product is TryOnProduct =>
  product.tryOnType !== null && product.shades.length > 0;

export const tryOnPath = (shadeId: string) => `/try-on?shade=${shadeId}`;
