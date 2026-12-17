import axios, { isAxiosError } from 'axios';
import { refreshSession, useAuth } from '../stores/auth';

export const api = axios.create({ baseURL: '/api/v1' });

api.interceptors.request.use((config) => {
  const { token } = useAuth.getState();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Access token hết hạn sau 15 phút: làm mới rồi gửi lại đúng một lần
api.interceptors.response.use(undefined, async (error) => {
  const { config, response } = isAxiosError(error) ? error : {};
  const sent = config?.headers.Authorization;
  if (!config || response?.status !== 401 || !sent) throw error;
  // Yêu cầu khác có thể đã làm mới xong trong lúc chờ
  if (sent === `Bearer ${useAuth.getState().token}`) await refreshSession();
  const { token } = useAuth.getState();
  if (!token || sent === `Bearer ${token}`) throw error;
  config.headers.Authorization = `Bearer ${token}`;
  // axios gốc không có interceptor này, nên không thể lặp vô hạn
  return axios.request(config);
});

/** Gửi chính tệp ảnh làm body. */
export const imageConfig = (image: Blob) => ({ headers: { 'Content-Type': image.type } });

/** Thông báo lỗi để hiện cho người dùng. */
export function errorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    // Nginx và Vercel tự chặn tệp quá lớn trước khi tới API, nên không có thông báo kèm theo
    if (error.response?.status === 413) return 'Tệp quá lớn. Hãy chọn ảnh dưới 5 MB.';
    return error.response?.data?.error?.message ?? 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.';
  }
  console.error(error);
  return 'Đã xảy ra lỗi. Hãy thử lại.';
}
