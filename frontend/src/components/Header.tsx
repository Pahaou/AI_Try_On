import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../stores/auth';
import type { Named } from '../types/catalog';

export function Header({ categories = [] }: { categories?: Named[] }) {
  const [open, setOpen] = useState(false);
  const { pathname, key } = useLocation();
  const [params] = useSearchParams();
  const { user, ready } = useAuth();
  const activeCategory = params.get('categoryId');

  useEffect(() => setOpen(false), [key]);

  const link = (to: string, label: string, active: boolean) => (
    <Link
      key={to}
      to={to}
      aria-current={active ? 'page' : undefined}
      className="flex min-h-11 items-center text-sm underline-offset-8 hover:underline aria-[current]:font-semibold aria-[current]:underline"
    >
      {label}
    </Link>
  );

  return (
    <header className="border-b border-line">
      <div className="container-page flex min-h-[4.5rem] flex-wrap items-center justify-between gap-x-8">
        <Link to="/" className="flex min-h-11 items-center font-semibold tracking-[0.12em]">MAI BEAUTY</Link>
        <button
          type="button"
          className="flex h-11 w-11 items-center justify-center lg:hidden"
          aria-expanded={open}
          aria-controls="main-menu"
          aria-label={open ? 'Đóng menu' : 'Mở menu'}
          onClick={() => setOpen(!open)}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
        <nav
          id="main-menu"
          aria-label="Menu chính"
          className={`${open ? 'flex' : 'hidden'} w-full flex-col pb-5 lg:flex lg:w-auto lg:flex-row lg:items-center lg:gap-8 lg:pb-0`}
        >
          {link('/products', 'Tất cả sản phẩm', pathname === '/products' && !activeCategory)}
          {categories.map(({ id, name }) =>
            link(`/products?categoryId=${id}`, name, pathname === '/products' && activeCategory === id)
          )}
          {user?.roles.includes('ADMIN') && link('/admin', 'Quản trị', pathname.startsWith('/admin'))}
          {ready && (user ? link('/profile', 'Tài khoản', pathname === '/profile') : link('/login', 'Đăng nhập', pathname === '/login'))}
          <Link to="/try-on" className="button primary mt-3 lg:mt-0">Thử màu ảo</Link>
        </nav>
      </div>
    </header>
  );
}
