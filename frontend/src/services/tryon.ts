import { api } from './api';

export type PhotoSource = 'UPLOAD' | 'CAMERA';

type Outcome =
  | { status: 'SUCCEEDED'; durationMs?: number; metadata: { source: PhotoSource } }
  | { status: 'FAILED'; errorCode: string; metadata: { source: PhotoSource } };

/**
 * Ghi nhận một lượt thử: chỉ gồm mã màu và kết quả, không có ảnh.
 * Dữ liệu này chỉ để thống kê nên lỗi mạng ở đây không được làm hỏng việc thử màu.
 */
export function startSession(shadeId: string) {
  const session = api.post<{ id: string }>('/tryon/sessions', { shadeId });
  session.catch(() => {});
  return (outcome: Outcome) => {
    session.then(({ data }) => api.patch(`/tryon/sessions/${data.id}`, outcome)).catch(() => {});
  };
}
