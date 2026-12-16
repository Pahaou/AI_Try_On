import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LoadError } from '../../components/LoadError';
import { ReportButton } from '../../components/ReportButton';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../stores/auth';
import type { OwnReview, ReviewList } from '../../types/account';
import { formatDate } from '../../utils/format';
import { RatingStars } from './RatingStars';
import { ReviewForm } from './ReviewForm';

export function ReviewSection({ productId }: { productId: string }) {
  const user = useAuth((state) => state.user);
  const { pathname, search, hash } = useLocation();
  const section = useRef<HTMLElement>(null);
  // shortcut: hiện tối đa 48 đánh giá mới nhất (giới hạn một trang của API), thêm phân trang khi có sản phẩm vượt số này
  const [limit, setLimit] = useState(12);
  const { data, error, retry } = useApi<ReviewList>(`/products/${productId}/reviews?limit=${limit}`);

  // Trình duyệt không tự cuộn được vì phần này xuất hiện sau khi tải dữ liệu
  useEffect(() => {
    if (hash === '#reviews') section.current!.scrollIntoView();
  }, [hash]);

  return (
    <section ref={section} id="reviews" aria-labelledby="reviews-title" className="mt-16 border-t border-line pt-8">
      <h2 id="reviews-title" className="font-display text-2xl">Đánh giá</h2>
      <div className="mt-6 grid gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          {error ? (
            <LoadError message="Chưa tải được đánh giá." onRetry={retry} />
          ) : !data ? (
            <div role="status" aria-label="Đang tải đánh giá" className="skeleton h-32" />
          ) : data.averageRating === null ? (
            <p>Chưa có đánh giá nào.</p>
          ) : (
            <>
              <p className="font-semibold">
                {data.averageRating.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} / 5 từ {data.total} đánh giá
              </p>
              <ul className="mt-4 divide-y divide-line">
                {data.items.map(({ id, rating, body, createdAt, authorName }) => (
                  <li key={id} className="py-4">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <RatingStars rating={rating} />
                      <span className="min-w-0 break-words text-sm text-muted">{authorName}, {formatDate(createdAt)}</span>
                    </div>
                    {body && <p className="mt-2 max-w-prose whitespace-pre-line break-words leading-relaxed">{body}</p>}
                    <ReportButton target={{ reviewId: id }} label={`đánh giá của ${authorName}`} />
                  </li>
                ))}
              </ul>
              {data.total > limit && limit < 48 && (
                <button type="button" className="button secondary mt-4" onClick={() => setLimit(limit + 12)}>Xem thêm</button>
              )}
            </>
          )}
        </div>
        {user ? (
          <OwnReviewForm productId={productId} onChange={retry} />
        ) : (
          <p>
            <Link to="/login" state={{ from: `${pathname}${search}#reviews` }} className="text-link">Đăng nhập</Link> để viết đánh giá.
          </p>
        )}
      </div>
    </section>
  );
}

function OwnReviewForm({ productId, onChange }: { productId: string; onChange: () => void }) {
  const { data, error, retry } = useApi<OwnReview[]>('/reviews/mine');
  if (error) return <LoadError message="Chưa tải được đánh giá của bạn." onRetry={retry} />;
  if (!data) return <div className="skeleton h-64" />;
  return (
    <ReviewForm
      productId={productId}
      review={data.find(({ product }) => product.id === productId)}
      onChange={() => {
        retry();
        onChange();
      }}
    />
  );
}
