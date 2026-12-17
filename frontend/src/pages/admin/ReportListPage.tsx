import { Link } from 'react-router-dom';
import { Pagination } from '../../components/Pagination';
import { ActionButton } from '../../features/admin/ActionButton';
import { Loaded } from '../../features/admin/Loaded';
import { MODERATION_TABS, StatusTabs } from '../../features/admin/StatusTabs';
import { PostImage } from '../../features/community/PostImage';
import { useApi } from '../../hooks/useApi';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { api } from '../../services/api';
import type { Page, ReportRow } from '../../types/admin';
import { formatDate } from '../../utils/format';

const TABS = { OPEN: 'Chưa xử lý', RESOLVED: 'Đã ẩn nội dung', DISMISSED: 'Đã bỏ qua' };
const TYPES: Record<ReportRow['target']['type'], string> = { POST: 'Bài viết', COMMENT: 'Bình luận', REVIEW: 'Đánh giá' };

/** Nơi nội dung đang hiện công khai. */
function publicPath({ target }: ReportRow) {
  if (target.type === 'REVIEW') return `/products/${target.productSlug}#reviews`;
  return `/community/${target.type === 'POST' ? target.id : target.postId}`;
}

export function ReportListPage() {
  usePageTitle('Báo cáo');
  const { query, withParam } = useUrlFilters(['status', 'page']);
  const status = query.get('status') ?? 'OPEN';
  const request = useApi<Page<ReportRow>>(`/admin/reports?${query}`);
  const patch = (path: string, next: string) => async () => {
    await api.patch(`/admin/${path}`, { status: next });
    request.reload();
  };
  return (
    <>
      <h1 className="font-display text-3xl">Báo cáo</h1>
      <StatusTabs label="Trạng thái báo cáo" tabs={TABS} current={status} withParam={withParam} />
      <Loaded api={request}>
        {(data) => (
          <>
            <p role="status" className="mb-2 text-sm text-muted">{data.total} báo cáo</p>
            <ul className={`divide-y divide-line border-y border-line empty:hidden ${request.loading ? 'opacity-50' : ''}`}>
              {data.items.map((report) => {
                const { id, reason, reporterName, createdAt, target } = report;
                const name = `${TYPES[target.type].toLowerCase()} của ${target.authorName}`;
                return (
                  <li key={id} className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3 py-4">
                    <div className="min-w-0 max-w-prose">
                      <p className="break-words"><strong className="font-semibold">Lý do:</strong> {reason}</p>
                      <p className="break-words text-sm text-muted">{reporterName} báo cáo, {formatDate(createdAt)}</p>
                      <div className="mt-3 border-l-4 border-line pl-4">
                        <p className="break-words text-sm text-muted">
                          {TYPES[target.type]} của {target.authorName}, {MODERATION_TABS[target.status].toLowerCase()}
                          {target.rating && `, ${target.rating} sao`}
                        </p>
                        {target.title && <p className="break-words font-semibold">{target.title}</p>}
                        <p className="line-clamp-6 whitespace-pre-line break-words">{target.body ?? 'Chỉ chấm sao, không có nhận xét.'}</p>
                        <PostImage post={target} />
                        {target.status === 'PUBLISHED' && (
                          <Link to={publicPath(report)} aria-label={`Xem ${name}`} className="text-link">Xem trên trang</Link>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      {status === 'OPEN' && (
                        <>
                          <ActionButton primary label="Ẩn nội dung" ariaLabel={`Ẩn ${name}`} action={patch(`reports/${id}`, 'RESOLVED')} />
                          <ActionButton label="Bỏ qua" ariaLabel={`Bỏ qua báo cáo về ${name}`} action={patch(`reports/${id}`, 'DISMISSED')} />
                        </>
                      )}
                      {/* Bài viết và đánh giá hiện lại được ở trang duyệt riêng; bình luận chỉ có ở đây */}
                      {target.type === 'COMMENT' && target.status === 'HIDDEN' && (
                        <ActionButton label="Hiện lại" ariaLabel={`Hiện lại ${name}`} action={patch(`comments/${target.id}`, 'PUBLISHED')} />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            {data.items.length === 0 && <p className="py-6">Không có báo cáo nào ở mục này.</p>}
            <Pagination {...data} withParam={withParam} />
          </>
        )}
      </Loaded>
    </>
  );
}
