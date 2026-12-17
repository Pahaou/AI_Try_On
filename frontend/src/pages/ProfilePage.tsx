import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { FormError } from '../components/Field';
import { LoadError } from '../components/LoadError';
import { ProductGrid, ProductGridSkeleton } from '../components/ProductGrid';
import { AccountSettings } from '../features/profile/AccountSettings';
import { RatingStars, STATUS_LABELS } from '../features/reviews/RatingStars';
import { useApi } from '../hooks/useApi';
import { usePageTitle } from '../hooks/usePageTitle';
import { useSubmit } from '../hooks/useSubmit';
import { api } from '../services/api';
import { clearSession, useAuth } from '../stores/auth';
import { useFavorites } from '../stores/favorites';
import type { OwnReview } from '../types/account';
import type { Page } from '../types/admin';
import type { ProductList } from '../types/catalog';
import type { CommunityPost } from '../types/community';
import { formatDate } from '../utils/format';

export function ProfilePage() {
  usePageTitle('Tài khoản');
  const user = useAuth((state) => state.user)!;
  const form = useSubmit(async () => {
    await api.post('/auth/logout');
    clearSession();
  });

  return (
    <div className="container-page pt-8 lg:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words font-display text-3xl lg:text-4xl">{user.name}</h1>
          <p className="mt-1 break-all text-muted">{user.email}</p>
        </div>
        <form onSubmit={form.onSubmit} className="flex flex-col gap-3">
          <button type="submit" className="button secondary" disabled={form.submitting}>Đăng xuất</button>
          <FormError message={form.error} />
        </form>
      </div>
      <Section title="Thử màu"><Link to="/profile/try-on" className="text-link">Xem ảnh đã lưu và lịch sử thử</Link></Section>
      <Section title="Yêu thích"><Favorites /></Section>
      <Section title="Đánh giá của tôi"><OwnReviews /></Section>
      <Section title="Bài viết của tôi"><OwnPosts /></Section>
      <Section title="Cài đặt tài khoản"><AccountSettings user={user} /></Section>
    </div>
  );
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section aria-label={title} className="mt-14 border-t border-line pt-8">
    <h2 className="mb-6 font-display text-2xl">{title}</h2>
    {children}
  </section>
);

function Favorites() {
  // shortcut: chỉ hiện 48 sản phẩm mới nhất (giới hạn một trang của API), thêm phân trang khi có người dùng vượt số này
  const { data, error, retry } = useApi<ProductList>('/favorites?limit=48');
  const ids = useFavorites((state) => state.ids);
  if (error) return <LoadError message="Chưa tải được danh sách yêu thích." onRetry={retry} />;
  if (!data) return <ProductGridSkeleton count={4} />;
  const products = data.items.filter(({ id }) => ids.has(id));
  if (products.length > 0) return <ProductGrid products={products} />;
  return (
    <p>Bạn chưa lưu sản phẩm nào. <Link to="/products" className="text-link">Xem sản phẩm</Link></p>
  );
}

function OwnReviews() {
  const { data, error, retry } = useApi<OwnReview[]>('/reviews/mine');
  if (error) return <LoadError message="Chưa tải được đánh giá." onRetry={retry} />;
  if (!data) return <div role="status" aria-label="Đang tải đánh giá" className="skeleton h-24" />;
  if (data.length === 0) return <p>Bạn chưa đánh giá sản phẩm nào.</p>;
  return (
    <ul className="divide-y divide-line">
      {data.map(({ id, rating, body, status, product }) => (
        <li key={id} className="py-4">
          <div className="flex flex-wrap items-center gap-x-4">
            <Link to={`/products/${product.slug}#reviews`} className="text-link">{product.name}</Link>
            <RatingStars rating={rating} />
            <span className="text-sm text-muted">{STATUS_LABELS[status]}</span>
          </div>
          {body && <p className="max-w-prose whitespace-pre-line break-words">{body}</p>}
        </li>
      ))}
    </ul>
  );
}

function OwnPosts() {
  // shortcut: chỉ hiện 48 bài mới nhất (giới hạn một trang của API), thêm phân trang khi có người dùng vượt số này
  const { data, error, retry } = useApi<Page<CommunityPost>>('/posts/mine?limit=48');
  if (error) return <LoadError message="Chưa tải được bài viết." onRetry={retry} />;
  if (!data) return <div role="status" aria-label="Đang tải bài viết" className="skeleton h-24" />;
  if (data.total === 0) return <p>Bạn chưa viết bài nào. <Link to="/community" className="text-link">Đến Cộng đồng</Link></p>;
  return (
    <ul className="divide-y divide-line">
      {data.items.map(({ id, title, body, status, createdAt }) => (
        <li key={id} className="py-3">
          <Link to={`/community/${id}`} className="text-link max-w-prose"><span className="line-clamp-2 [overflow-wrap:anywhere]">{title ?? body}</span></Link>
          <p className="text-sm text-muted">{STATUS_LABELS[status]}, {formatDate(createdAt)}</p>
        </li>
      ))}
    </ul>
  );
}
