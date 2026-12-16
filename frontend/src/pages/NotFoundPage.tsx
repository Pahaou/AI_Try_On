import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';

export function NotFoundPage({ title = 'Không tìm thấy trang' }: { title?: string }) {
  usePageTitle(title);
  return (
    <div className="container-page py-20 text-center">
      <h1 className="font-display text-3xl">{title}</h1>
      <p className="mb-6 mt-3">Đường dẫn có thể đã đổi, hoặc nội dung không còn nữa.</p>
      <Link to="/products" className="button primary">Xem tất cả sản phẩm</Link>
    </div>
  );
}
