import { useEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigationType, useOutletContext } from 'react-router-dom';
import { Assistant } from '../features/assistant/Assistant';
import { useApi } from '../hooks/useApi';
import { refreshSession, useAuth } from '../stores/auth';
import { clearFavorites, loadFavorites } from '../stores/favorites';
import { clearUnread, loadUnread } from '../stores/notifications';
import type { Category } from '../types/catalog';
import { Footer } from './Footer';
import { Header } from './Header';

/** Danh mục đã tải cho menu, dùng lại ở các trang con. undefined khi chưa có. */
export const useCategories = () => useOutletContext<Category[] | undefined>();

export function Layout() {
  const { data: categories } = useApi<Category[]>('/categories');
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const main = useRef<HTMLElement>(null);
  const lastPath = useRef(pathname);

  const userId = useAuth((state) => state.user?.id);
  useEffect(() => void refreshSession(), []);
  useEffect(() => {
    if (!userId) return;
    // Không có danh sách này thì trang vẫn dùng được, chỉ là biểu tượng tim chưa đúng
    loadFavorites().catch(console.error);
    return clearFavorites;
  }, [userId]);

  useEffect(() => {
    if (userId) loadUnread().catch(console.error);
    else clearUnread();
  }, [userId, pathname]);

  // Sang trang mới thì về đầu trang và chuyển tiêu điểm; nút quay lại của trình duyệt tự khôi phục vị trí cũ
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    main.current!.focus({ preventScroll: true });
    if (navigationType !== 'POP') window.scrollTo(0, 0);
  }, [pathname, navigationType]);

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only bg-white px-4 py-3 focus:not-sr-only focus:absolute focus:z-10">
        Đến nội dung chính
      </a>
      <Header categories={categories} />
      <main ref={main} id="main" tabIndex={-1} className="flex-1 outline-none">
        <Outlet context={categories} />
      </main>
      <Footer categories={categories} />
      {!pathname.startsWith('/admin') && <Assistant />}
    </div>
  );
}
