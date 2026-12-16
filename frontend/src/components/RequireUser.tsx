import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { NotFoundPage } from '../pages/NotFoundPage';
import { useAuth } from '../stores/auth';

export const PageSkeleton = () => (
  <div role="status" aria-label="Đang tải" className="container-page pt-12">
    <div className="skeleton h-96" />
  </div>
);

/** Chỉ để điều hướng; quyền thật được kiểm tra ở API. */
export function RequireUser({ role }: { role?: string }) {
  const { user, ready } = useAuth();
  const { pathname, search } = useLocation();
  if (!ready) return <PageSkeleton />;
  if (!user) return <Navigate to="/login" replace state={{ from: pathname + search }} />;
  if (role && !user.roles.includes(role)) return <NotFoundPage />;
  return <Outlet />;
}
