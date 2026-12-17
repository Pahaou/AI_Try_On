import { api, imageConfig } from './api';

export type PhotoSource = 'UPLOAD' | 'CAMERA';

type Outcome =
  | { status: 'SUCCEEDED'; durationMs?: number; metadata: { source: PhotoSource } }
  | { status: 'FAILED'; errorCode: string; metadata: { source: PhotoSource } };

/**
 * Ghi nhận một lượt thử: chỉ gồm mã màu và kết quả, không có ảnh.
 * Lỗi mạng ở đây không được làm hỏng việc thử màu, nên chỉ ai chờ id phiên mới nhận lỗi.
 */
export function startSession(shadeId: string) {
  const session = api.post<{ id: string }>('/tryon/sessions', { shadeId });
  session.catch(() => {});
  return (outcome: Outcome) => {
    const finished = session.then(async ({ data: { id } }) => {
      await api.patch(`/tryon/sessions/${id}`, outcome);
      return id;
    });
    finished.catch(() => {});
    return finished;
  };
}

/** Bản của lời trong hộp đồng ý (SaveDialog). Đổi lời thì đổi cả số này ở backend. */
const CONSENT = { consentVersion: '2026-12' };

export const saveResult = (sessionId: string, image: Blob, intensity: number) =>
  api.post(`/tryon/sessions/${sessionId}/results`, image, { ...imageConfig(image), params: { ...CONSENT, intensity } });

export const saveInput = (sessionId: string, image: Blob) =>
  api.put(`/tryon/sessions/${sessionId}/input`, image, { ...imageConfig(image), params: CONSENT });
