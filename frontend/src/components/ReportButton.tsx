import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSubmit } from '../hooks/useSubmit';
import { api } from '../services/api';
import { useAuth } from '../stores/auth';
import { FormError, TextAreaField } from './Field';

type Target = { postId: string } | { commentId: string } | { reviewId: string };

/** label mô tả nội dung bị báo cáo, ví dụ "bình luận của Lan". */
export function ReportButton({ target, label }: { target: Target; label: string }) {
  const user = useAuth((state) => state.user);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  return (
    <>
      <button
        type="button"
        className="text-link font-normal text-muted"
        aria-label={`Báo cáo ${label}`}
        onClick={() => (user ? setOpen(true) : navigate('/login', { state: { from: pathname + search } }))}
      >
        Báo cáo
      </button>
      {open && <ReportDialog target={target} label={label} onClose={() => setOpen(false)} />}
    </>
  );
}

function ReportDialog({ target, label, onClose }: { target: Target; label: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [sent, setSent] = useState(false);
  const form = useSubmit(async ({ reason }) => {
    await api.post('/reports', { ...target, reason });
    setSent(true);
  });
  // showModal giữ tiêu điểm trong hộp, nhận phím Esc và trả tiêu điểm về nút khi đóng
  useEffect(() => dialog.current!.showModal(), []);
  const close = () => dialog.current!.close();

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="report-title"
      className="m-auto w-[calc(100%-2.5rem)] max-w-md bg-cream p-6 text-brown backdrop:bg-brown/60"
    >
      <h2 id="report-title" className="break-words font-display text-2xl">Báo cáo {label}</h2>
      {sent ? (
        <>
          <p role="status" className="my-5">Đã gửi báo cáo. Quản trị viên sẽ xem xét.</p>
          <button type="button" className="button primary" autoFocus onClick={close}>Đóng</button>
        </>
      ) : (
        <form onSubmit={form.onSubmit} className="mt-5 flex flex-col gap-4">
          <TextAreaField label="Lý do" name="reason" required rows={4} maxLength={500} autoFocus />
          <FormError message={form.error} />
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="button primary" disabled={form.submitting}>Gửi báo cáo</button>
            <button type="button" className="button secondary" onClick={close}>Hủy</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
