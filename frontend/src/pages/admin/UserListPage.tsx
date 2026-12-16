import { Pagination } from '../../components/Pagination';
import { SearchBox } from '../../components/SearchBox';
import { ActionButton } from '../../features/admin/ActionButton';
import { Loaded } from '../../features/admin/Loaded';
import { useApi } from '../../hooks/useApi';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { api } from '../../services/api';
import { useAuth } from '../../stores/auth';
import type { Page, UserRow } from '../../types/admin';
import { formatDate } from '../../utils/format';

export function UserListPage() {
  usePageTitle('Quản lý người dùng');
  const filters = useUrlFilters(['q', 'page']);
  const ownId = useAuth((state) => state.user?.id);
  const request = useApi<Page<UserRow>>(`/admin/users?${filters.query}`);
  const update = (id: string, changes: Partial<Pick<UserRow, 'status' | 'roles'>>) => async () => {
    await api.patch(`/admin/users/${id}`, changes);
    request.reload();
  };
  return (
    <>
      <h1 className="font-display text-3xl">Người dùng</h1>
      <SearchBox filters={filters} placeholder="Tên hoặc email" className="my-6 max-w-xl" />
      <Loaded api={request}>
        {(data) => (
          <>
            <p role="status" className="mb-2 text-sm text-muted">{data.total} người dùng</p>
            <ul className="divide-y divide-line border-y border-line empty:hidden">
              {data.items.map(({ id, name, email, status, roles, createdAt }) => {
                const active = status === 'ACTIVE';
                const admin = roles.includes('ADMIN');
                return (
                  <li key={id} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-4">
                    <div className="min-w-0">
                      <p className="break-words font-medium">{name}</p>
                      <p className="break-all text-sm">{email}</p>
                      <p className="text-sm text-muted">
                        {admin ? 'Quản trị viên' : 'Khách hàng'}, {active ? 'đang hoạt động' : 'đã khóa'}, tham gia {formatDate(createdAt)}
                      </p>
                    </div>
                    {id === ownId ? (
                      <p className="text-sm text-muted">Tài khoản của bạn</p>
                    ) : (
                      <div className="flex flex-wrap gap-3">
                        <ActionButton
                          label={admin ? 'Thu quyền quản trị' : 'Cấp quyền quản trị'}
                          ariaLabel={`${admin ? 'Thu quyền quản trị' : 'Cấp quyền quản trị'}: ${email}`}
                          confirm={
                            admin
                              ? `Thu quyền quản trị của ${email}?`
                              : `Cho ${email} toàn quyền quản trị, gồm cả khóa tài khoản và cấp quyền cho người khác?`
                          }
                          action={update(id, { roles: admin ? ['USER'] : ['USER', 'ADMIN'] })}
                        />
                        <ActionButton
                          label={active ? 'Khóa' : 'Mở khóa'}
                          ariaLabel={`${active ? 'Khóa' : 'Mở khóa'}: ${email}`}
                          confirm={active ? `Khóa ${email}? Người này sẽ bị đăng xuất ngay.` : undefined}
                          action={update(id, { status: active ? 'DISABLED' : 'ACTIVE' })}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {data.items.length === 0 && <p className="py-6">Không có người dùng nào khớp.</p>}
            <Pagination {...data} withParam={filters.withParam} />
          </>
        )}
      </Loaded>
    </>
  );
}
