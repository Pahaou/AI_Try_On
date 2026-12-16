import { isAxiosError } from 'axios';
import { useEffect, useState } from 'react';
import { api } from '../services/api';

type Settled<T> = { url?: string; data?: T; error?: 'NOT_FOUND' | 'FAILED' };

/** Đọc dữ liệu từ API. Khi url đổi, dữ liệu cũ được giữ tới lúc có dữ liệu mới để trang không bị giật. */
export function useApi<T>(url: string) {
  const [settled, setSettled] = useState<Settled<T>>({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api
      .get<T>(url, { signal: controller.signal })
      .then(({ data }) => setSettled({ url, data }))
      .catch((error) => {
        if (controller.signal.aborted) return;
        const notFound = isAxiosError(error) && error.response?.status === 404;
        setSettled({ url, error: notFound ? 'NOT_FOUND' : 'FAILED' });
      });
    return () => controller.abort();
  }, [url, attempt]);

  return {
    data: settled.data,
    error: settled.error,
    loading: settled.url !== url,
    /** Đọc lại sau khi sửa, vẫn giữ dữ liệu đang hiện. */
    reload: () => setAttempt((count) => count + 1),
    retry() {
      setSettled({});
      setAttempt((count) => count + 1);
    }
  };
}
