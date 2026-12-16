import { Link } from 'react-router-dom';
import { Pagination } from '../../components/Pagination';
import { ActionButton } from '../../features/admin/ActionButton';
import { Loaded } from '../../features/admin/Loaded';
import { RatingStars } from '../../features/reviews/RatingStars';
import { useApi } from '../../hooks/useApi';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { api } from '../../services/api';
import type { ReviewStatus } from '../../types/account';
import type { Page, ReviewRow } from '../../types/admin';
import { formatDate } from '../../utils/format';

const TABS: { status: ReviewStatus; label: string }[] = [
  { status: 'PENDING', label: 'Chờ duyệt' },
  { status: 'PUBLISHED', label: 'Đã đăng' },
  { status: 'HIDDEN', label: 'Đã ẩn' }
];

export function ReviewListPage() {
  usePageTitle('Duyệt đánh giá');
  const { query, withParam } = useUrlFilters(['status', 'page']);
  const status = query.get('status') ?? 'PENDING';
  const request = useApi<Page<ReviewRow>>(`/admin/reviews?${query}`);
  const moderate = (id: string, next: ReviewStatus) => async () => {
    await api.patch(`/admin/reviews/${id}`, { status: next });
    request.reload();
  };
  return (
    <>
      <h1 className="font-display text-3xl">Đánh giá</h1>
      <nav aria-label="Trạng thái đánh giá" className="my-4 flex flex-wrap gap-x-6">
        {TABS.map((tab) => (
          <Link
            key={tab.status}
            to={`?${withParam('status', tab.status)}`}
            aria-current={tab.status === status ? 'page' : undefined}
            className="flex min-h-11 items-center text-sm underline-offset-8 hover:underline aria-[current]:font-semibold aria-[current]:underline"
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      <Loaded api={request}>
        {(data) => (
          <>
            <p role="status" className="mb-2 text-sm text-muted">{data.total} đánh giá</p>
            <ul className={`divide-y divide-line border-y border-line empty:hidden ${request.loading ? 'opacity-50' : ''}`}>
              {data.items.map(({ id, rating, body, createdAt, product, user }) => (
                <li key={id} className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3 py-4">
                  <div className="min-w-0 max-w-prose">
                    <div className="flex flex-wrap items-center gap-x-4">
                      <Link to={`/products/${product.slug}`} className="text-link">{product.name}</Link>
                      <RatingStars rating={rating} />
                    </div>
                    <p className="text-sm text-muted">{user.name}, {formatDate(createdAt)}</p>
                    <p className="mt-2 whitespace-pre-line break-words">{body ?? 'Chỉ chấm sao, không có nhận xét.'}</p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {status !== 'PUBLISHED' && (
                      <ActionButton primary label="Duyệt" ariaLabel={`Duyệt đánh giá của ${user.name}`} action={moderate(id, 'PUBLISHED')} />
                    )}
                    {status !== 'HIDDEN' && (
                      <ActionButton label="Ẩn" ariaLabel={`Ẩn đánh giá của ${user.name}`} action={moderate(id, 'HIDDEN')} />
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {data.items.length === 0 && <p className="py-6">Không có đánh giá nào ở mục này.</p>}
            <Pagination {...data} withParam={withParam} />
          </>
        )}
      </Loaded>
    </>
  );
}
