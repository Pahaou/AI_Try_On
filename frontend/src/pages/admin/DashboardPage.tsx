import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { SelectField } from '../../components/Field';
import { Loaded } from '../../features/admin/Loaded';
import { useApi } from '../../hooks/useApi';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import type { Dashboard } from '../../types/admin';

const DEFAULT_DAYS = '30';

/** Đầu ngày, để địa chỉ API không đổi ở mỗi lần vẽ lại. */
function startOf(days: number) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - days + 1);
  return date.toISOString();
}

const formatCount = (value: number) => value.toLocaleString('vi-VN');

export function DashboardPage() {
  usePageTitle('Quản trị');
  const { query, setFilter } = useUrlFilters(['days']);
  const days = query.get('days') ?? DEFAULT_DAYS;
  const request = useApi<Dashboard>(`/admin/dashboard?from=${startOf(days === '7' || days === '90' ? Number(days) : 30)}`);
  return (
    <>
      <h1 className="mb-6 font-display text-3xl">Tổng quan</h1>
      <Loaded api={request}>
        {({ users, products, pendingReviews, pendingPosts, openReports, tryOns, topProducts, topShades }) => (
          <>
            <dl className="grid grid-cols-2 gap-x-8 gap-y-6 lg:grid-cols-3">
              <Stat label="Người dùng" value={formatCount(users)} />
              <Stat label="Sản phẩm đang bán" value={formatCount(products)} />
              <Stat label="Đánh giá chờ duyệt" value={formatCount(pendingReviews)}>
                {pendingReviews > 0 && <Link to="/admin/reviews" className="text-link">Duyệt ngay</Link>}
              </Stat>
              <Stat label="Bài cộng đồng chờ duyệt" value={formatCount(pendingPosts)}>
                {pendingPosts > 0 && <Link to="/admin/community" className="text-link">Duyệt bài</Link>}
              </Stat>
              <Stat label="Báo cáo chưa xử lý" value={formatCount(openReports)}>
                {openReports > 0 && <Link to="/admin/reports" className="text-link">Xem báo cáo</Link>}
              </Stat>
            </dl>

            <section aria-labelledby="try-ons" className={`mt-12 transition-opacity ${request.loading ? 'opacity-50' : ''}`}>
              <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <h2 id="try-ons" className="font-display text-2xl">Lượt thử ảo</h2>
                <div className="w-48">
                  <SelectField label="Khoảng thời gian" value={days} onChange={({ target }) => setFilter('days', target.value)}>
                    {['7', '30', '90'].map((value) => <option key={value} value={value}>{value} ngày gần nhất</option>)}
                  </SelectField>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-x-8 gap-y-6 lg:grid-cols-3">
                <Stat label="Tổng lượt thử" value={formatCount(tryOns.total)} />
                <Stat
                  label="Tỷ lệ thành công"
                  value={tryOns.successRate === null ? 'Chưa có' : tryOns.successRate.toLocaleString('vi-VN', { style: 'percent', maximumFractionDigits: 1 })}
                />
                <Stat label="Lượt thất bại" value={formatCount(tryOns.failed)} />
              </dl>
              <div className="mt-10 grid gap-10 lg:grid-cols-2 lg:gap-16">
                <Ranking title="Sản phẩm được thử nhiều nhất" rows={topProducts.map((row) => ({ ...row, label: row.name }))} />
                <Ranking
                  title="Màu được thử nhiều nhất"
                  rows={topShades.map(({ name, productName, hexColor, ...row }) => ({
                    ...row,
                    label: (
                      <>
                        <span className="mr-2 inline-block h-4 w-4 border border-line align-[-2px]" style={{ backgroundColor: hexColor }} />
                        {name}, {productName}
                      </>
                    )
                  }))}
                />
              </div>
            </section>
          </>
        )}
      </Loaded>
    </>
  );
}

const Stat = ({ label, value, children }: { label: string; value: string; children?: ReactNode }) => (
  <div className="border-t border-brown pt-3">
    <dt className="text-sm text-muted">{label}</dt>
    <dd className="mt-1 text-3xl font-semibold">{value}</dd>
    {children && <dd>{children}</dd>}
  </div>
);

type RankingProps = { title: string; rows: { id: string; label: ReactNode; count: number }[] };

/** Mỗi thanh có sẵn số bên cạnh, nên không cần trục hay chú giải. */
const Ranking = ({ title, rows }: RankingProps) => (
  <div className="min-w-0">
    <h3 className="mb-4 font-semibold">{title}</h3>
    {rows.length === 0 && <p className="text-sm">Chưa có lượt thử nào trong khoảng này.</p>}
    <ol className="flex flex-col gap-4">
      {rows.map(({ id, label, count }) => (
        <li key={id} className="text-sm">
          <div className="flex justify-between gap-4">
            <span className="min-w-0 break-words">{label}</span>
            <span className="font-semibold tabular-nums">{formatCount(count)}</span>
          </div>
          <div aria-hidden="true" className="mt-1 h-2 rounded-r bg-rose" style={{ width: `${(count / rows[0].count) * 100}%` }} />
        </li>
      ))}
    </ol>
  </div>
);
