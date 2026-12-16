import { Link } from 'react-router-dom';
import type { ReviewStatus } from '../../types/account';
import type { UrlFilters } from '../../hooks/useUrlFilters';

/** Các mục của nội dung cần duyệt, mục đầu là mặc định. */
export const MODERATION_TABS: Record<ReviewStatus, string> = { PENDING: 'Chờ duyệt', PUBLISHED: 'Đã đăng', HIDDEN: 'Đã ẩn' };

type Props = { label: string; tabs: Record<string, string>; current: string; withParam: UrlFilters['withParam'] };

export const StatusTabs = ({ label, tabs, current, withParam }: Props) => (
  <nav aria-label={label} className="my-4 flex flex-wrap gap-x-6">
    {Object.entries(tabs).map(([status, name]) => (
      <Link
        key={status}
        to={`?${withParam('status', status)}`}
        aria-current={status === current ? 'page' : undefined}
        className="flex min-h-11 items-center text-sm underline-offset-8 hover:underline aria-[current]:font-semibold aria-[current]:underline"
      >
        {name}
      </Link>
    ))}
  </nav>
);
