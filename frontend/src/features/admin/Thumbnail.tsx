/** Ảnh nhỏ đầu dòng; chưa có ảnh thì giữ ô trống để các dòng thẳng hàng. */
export const Thumbnail = ({ url }: { url?: string | null }) =>
  url ? <img src={url} alt="" loading="lazy" className="h-14 w-14 shrink-0 bg-nude object-cover" /> : <span className="h-14 w-14 shrink-0 bg-nude" />;
