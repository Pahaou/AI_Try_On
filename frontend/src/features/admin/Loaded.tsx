import type { ReactNode } from 'react';
import { LoadError } from '../../components/LoadError';
import type { useApi } from '../../hooks/useApi';
import { NotFoundPage } from '../../pages/NotFoundPage';

type Props<T> = { api: ReturnType<typeof useApi<T>>; children: (data: T) => ReactNode };

/** Khung đang tải, lỗi và có dữ liệu cho mọi trang quản trị. */
export function Loaded<T>({ api: { data, error, retry }, children }: Props<T>) {
  if (error === 'NOT_FOUND') return <NotFoundPage title="Không tìm thấy dữ liệu" />;
  if (error) return <LoadError message="Chưa tải được dữ liệu. Kiểm tra kết nối rồi thử lại." onRetry={retry} />;
  if (data === undefined) return <div role="status" aria-label="Đang tải" className="skeleton h-64" />;
  return children(data);
}
