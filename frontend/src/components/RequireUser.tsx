import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../stores/auth';

export function RequireUser() {
  const { user, ready } = useAuth();
  const { pathname, search } = useLocation();
  if (!ready) {
    return (
      <div role="status" aria-label="Đang tải" className="container-page pt-12">
        <div className="skeleton h-96" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: pathname + search }} />;
  return <Outlet />;
}
