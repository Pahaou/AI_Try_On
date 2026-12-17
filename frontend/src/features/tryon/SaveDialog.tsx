import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Dialog } from '../../components/Dialog';
import { CheckField, FormError } from '../../components/Field';
import { useSubmit } from '../../hooks/useSubmit';

type Props = {
  onClose: () => void;
  saveResult: () => Promise<void>;
  saveInput: () => Promise<void>;
};

/** Chỉ ở đây ảnh mới rời khỏi trình duyệt. Đổi lời đồng ý thì đổi consentVersion. */
export function SaveDialog({ onClose, saveResult, saveInput }: Props) {
  const [saved, setSaved] = useState<'all' | 'result-only' | null>(null);
  const form = useSubmit(async ({ withInput }) => {
    await saveResult();
    if (!withInput) return setSaved('all');
    // Kết quả đã lưu rồi, nên không báo lỗi chung để người dùng khỏi lưu trùng
    setSaved(await saveInput().then(() => 'all' as const, (error) => (console.error(error), 'result-only' as const)));
  });

  return (
    <Dialog title="Lưu ảnh vào tài khoản" onClose={onClose}>
      {(close) =>
        saved ? (
          <>
            <p role="status">
              {saved === 'all' ? 'Đã lưu ảnh.' : 'Đã lưu ảnh thử màu, nhưng chưa lưu được ảnh gốc.'}{' '}
              <Link to="/profile/try-on" className="text-link">Xem ảnh đã lưu</Link>
            </p>
            <button type="button" className="button primary mt-5" autoFocus onClick={close}>Tiếp tục thử</button>
          </>
        ) : (
          <form onSubmit={form.onSubmit} className="flex flex-col gap-4">
            <p className="leading-relaxed">
              Ảnh có khuôn mặt của bạn sẽ được gửi tới máy chủ của cửa hàng và lưu riêng tư trên dịch vụ Cloudinary. Trên website, chỉ
              bạn xem được sau khi đăng nhập. Ảnh được giữ tới khi bạn xóa ảnh hoặc xóa tài khoản.
            </p>
            <CheckField label="Tôi đồng ý lưu ảnh đã thử màu" name="consent" required />
            <CheckField label="Lưu thêm ảnh gốc để so sánh. Ảnh gốc tự xóa sau 30 ngày" name="withInput" />
            <FormError message={form.error} />
            <div className="flex flex-wrap gap-3">
              <button type="submit" className="button primary" disabled={form.submitting}>{form.submitting ? 'Đang lưu' : 'Lưu ảnh'}</button>
              <button type="button" className="button secondary" onClick={close}>Hủy</button>
            </div>
          </form>
        )
      }
    </Dialog>
  );
}
