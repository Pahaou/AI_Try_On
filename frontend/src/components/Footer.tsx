import { Link } from 'react-router-dom';
import type { Named } from '../types/catalog';

export function Footer({ categories = [] }: { categories?: Named[] }) {
  return (
    <footer className="mt-20 bg-brown text-cream [&_:focus-visible]:outline-cream">
      <div className="container-page flex flex-col gap-8 pb-24 pt-12 md:flex-row md:justify-between">
        <div className="max-w-sm">
          <p className="font-semibold tracking-[0.12em]">MAI BEAUTY</p>
          <p className="mt-3 text-sm leading-relaxed">
            Chọn màu, thử ngay trên ảnh của bạn. Ảnh được xử lý trên thiết bị, chỉ gửi đi khi bạn đồng ý lưu.
          </p>
        </div>
        <nav aria-label="Liên kết cuối trang" className="grid grid-cols-2 gap-x-10 text-sm">
          {[
            { to: '/products', label: 'Tất cả sản phẩm' },
            { to: '/try-on', label: 'Thử màu ảo' },
            { to: '/tips', label: 'Beauty Tips' },
            { to: '/community', label: 'Cộng đồng' },
            ...categories.map(({ id, name }) => ({ to: `/products?categoryId=${id}`, label: name }))
          ].map(({ to, label }) => (
            <Link key={to} to={to} className="flex min-h-11 items-center underline-offset-4 hover:underline">{label}</Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
