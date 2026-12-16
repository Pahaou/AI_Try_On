import type { Product } from '../types/catalog';
import { api } from './api';

export type PhotoSource = 'UPLOAD' | 'CAMERA';

type Outcome =
  | { status: 'SUCCEEDED'; durationMs?: number; metadata: { source: PhotoSource } }
  | { status: 'FAILED'; errorCode: string; metadata: { source: PhotoSource } };

// shortcut: chỉ hiện 48 sản phẩm đầu (giới hạn một trang của API), thêm ô tìm kiếm khi catalog vượt số này
export async function fetchLipsticks(signal: AbortSignal) {
  const { data } = await api.get<{ items: Product[] }>('/products', {
    params: { tryOnType: 'LIPSTICK', limit: 48 },
    signal
  });
  return data.items.filter((product) => product.shades.length > 0);
}

/**
 * Ghi nhận một lượt thử: chỉ gồm mã màu và kết quả, không có ảnh.
 * Dữ liệu này chỉ để thống kê nên lỗi mạng ở đây không được làm hỏng việc thử son.
 */
export function startSession(shadeId: string) {
  const session = api.post<{ id: string }>('/tryon/sessions', { shadeId });
  session.catch(() => {});
  return (outcome: Outcome) => {
    session.then(({ data }) => api.patch(`/tryon/sessions/${data.id}`, outcome)).catch(() => {});
  };
}
