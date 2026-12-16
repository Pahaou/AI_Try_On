import type { PostStatus, ProductStatus } from '../../types/admin';
import type { Shade } from '../../types/catalog';

export const PRODUCT_STATUS: Record<ProductStatus, string> = { DRAFT: 'Bản nháp', ACTIVE: 'Đang bán', ARCHIVED: 'Đã lưu trữ' };
export const POST_STATUS: Record<PostStatus, string> = { PENDING: 'Bản nháp', PUBLISHED: 'Đã đăng' };
export const FINISH: Record<Shade['finish'], string> = { MATTE: 'Lì', SATIN: 'Satin', GLOSS: 'Bóng', SHIMMER: 'Nhũ' };

export const toOptions = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>);
