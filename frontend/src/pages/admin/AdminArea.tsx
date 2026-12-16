import { NavLink, Route, Routes } from 'react-router-dom';
import { NotFoundPage } from '../NotFoundPage';
import { CommunityPostListPage } from './CommunityPostListPage';
import { DashboardPage } from './DashboardPage';
import { PostEditPage } from './PostEditPage';
import { PostListPage } from './PostListPage';
import { ProductEditPage } from './ProductEditPage';
import { ProductListPage } from './ProductListPage';
import { ReportListPage } from './ReportListPage';
import { ReviewListPage } from './ReviewListPage';
import { TaxonomyPage } from './TaxonomyPage';
import { UserListPage } from './UserListPage';

const LINKS = [
  { to: '/admin', label: 'Tổng quan' },
  { to: '/admin/products', label: 'Sản phẩm' },
  { to: '/admin/categories', label: 'Danh mục' },
  { to: '/admin/brands', label: 'Thương hiệu' },
  { to: '/admin/reviews', label: 'Đánh giá' },
  { to: '/admin/community', label: 'Cộng đồng' },
  { to: '/admin/reports', label: 'Báo cáo' },
  { to: '/admin/posts', label: 'Beauty Tips' },
  { to: '/admin/users', label: 'Người dùng' }
];

/** Khung và các trang quản trị, tải riêng khi cần. */
export default function AdminArea() {
  return (
    <div className="container-page">
      <nav aria-label="Quản trị" className="flex flex-wrap gap-x-6 border-b border-line py-2">
        {LINKS.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/admin'}
            className="flex min-h-11 items-center text-sm underline-offset-8 hover:underline aria-[current]:font-semibold aria-[current]:underline"
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="pt-8">
        <Routes>
          <Route index element={<DashboardPage />} />
          <Route path="products" element={<ProductListPage />} />
          <Route path="products/:id" element={<ProductEditPage />} />
          <Route path="categories" element={<TaxonomyPage key="categories" kind="categories" />} />
          <Route path="brands" element={<TaxonomyPage key="brands" kind="brands" />} />
          <Route path="reviews" element={<ReviewListPage />} />
          <Route path="community" element={<CommunityPostListPage />} />
          <Route path="reports" element={<ReportListPage />} />
          <Route path="posts" element={<PostListPage />} />
          <Route path="posts/:id" element={<PostEditPage />} />
          <Route path="users" element={<UserListPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
    </div>
  );
}
