import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSubmit } from '../hooks/useSubmit';
import { api } from '../services/api';
import { useAuth } from '../stores/auth';
import { Dialog } from './Dialog';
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
  const [sent, setSent] = useState(false);
  const form = useSubmit(async ({ reason }) => {
    await api.post('/reports', { ...target, reason });
    setSent(true);
  });
  return (
    <Dialog title={`Báo cáo ${label}`} onClose={onClose}>
      {(close) =>
        sent ? (
          <>
            <p role="status" className="mb-5">Đã gửi báo cáo. Quản trị viên sẽ xem xét.</p>
            <button type="button" className="button primary" autoFocus onClick={close}>Đóng</button>
          </>
        ) : (
          <form onSubmit={form.onSubmit} className="flex flex-col gap-4">
            <TextAreaField label="Lý do" name="reason" required rows={4} maxLength={500} autoFocus />
            <FormError message={form.error} />
            <div className="flex flex-wrap gap-3">
              <button type="submit" className="button primary" disabled={form.submitting}>Gửi báo cáo</button>
              <button type="button" className="button secondary" onClick={close}>Hủy</button>
            </div>
          </form>
        )
      }
    </Dialog>
  );
}
