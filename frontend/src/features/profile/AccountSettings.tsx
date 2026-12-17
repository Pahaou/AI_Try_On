import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Field, FormError, NewPasswordField } from '../../components/Field';
import { useSubmit } from '../../hooks/useSubmit';
import { api } from '../../services/api';
import { clearSession, setSession, useAuth } from '../../stores/auth';
import type { User } from '../../types/account';

export function AccountSettings({ user }: { user: User }) {
  return (
    <div className="grid gap-12 lg:grid-cols-3">
      <NameForm user={user} />
      <PasswordForm />
      <DeleteForm />
    </div>
  );
}

function NameForm({ user }: { user: User }) {
  const [saved, setSaved] = useState(false);
  const form = useSubmit(async ({ name }) => {
    setSaved(false);
    useAuth.setState({ user: (await api.patch<User>('/auth/profile', { name })).data });
    setSaved(true);
  });
  return (
    <form onSubmit={form.onSubmit} className="flex flex-col gap-4">
      <h3 className="font-semibold">Thông tin</h3>
      <Field label="Tên hiển thị" name="name" defaultValue={user.name} autoComplete="name" maxLength={120} />
      <FormError message={form.error} />
      <button type="submit" className="button secondary self-start" disabled={form.submitting}>Lưu tên</button>
      <p role="status" className="text-sm">{saved && 'Đã lưu tên.'}</p>
    </form>
  );
}

function PasswordForm() {
  const [saved, setSaved] = useState(false);
  const form = useSubmit(async ({ currentPassword, newPassword }, element) => {
    setSaved(false);
    setSession((await api.put('/auth/password', { currentPassword, newPassword })).data);
    element.reset();
    setSaved(true);
  });
  return (
    <form onSubmit={form.onSubmit} className="flex flex-col gap-4">
      <h3 className="font-semibold">Đổi mật khẩu</h3>
      <Field label="Mật khẩu hiện tại" name="currentPassword" type="password" autoComplete="current-password" maxLength={128} />
      <NewPasswordField name="newPassword" label="Mật khẩu mới" />
      <FormError message={form.error} />
      <button type="submit" className="button secondary self-start" disabled={form.submitting}>Đổi mật khẩu</button>
      <p role="status" className="text-sm">{saved && 'Đã đổi mật khẩu và đăng xuất các thiết bị khác.'}</p>
    </form>
  );
}

function DeleteForm() {
  const navigate = useNavigate();
  const form = useSubmit(async ({ confirmPassword }) => {
    await api.delete('/auth/profile', { data: { password: confirmPassword } });
    // Phải rời trang này xong trước khi xóa phiên, nếu không RequireUser sẽ chuyển sang trang đăng nhập
    flushSync(() => navigate('/'));
    clearSession();
  });
  return (
    <form onSubmit={form.onSubmit} className="flex flex-col gap-4">
      <h3 className="font-semibold">Xóa tài khoản</h3>
      <p className="text-sm leading-relaxed">
        Tên, email, ảnh đã lưu, lịch sử thử, danh sách yêu thích, đánh giá, bài viết và bình luận của bạn sẽ bị xóa. Không thể hoàn tác. Nhập mật khẩu để xác nhận.
      </p>
      <Field label="Mật khẩu" name="confirmPassword" type="password" autoComplete="current-password" maxLength={128} />
      <FormError message={form.error} />
      <button type="submit" className="button secondary self-start" disabled={form.submitting}>Xóa vĩnh viễn</button>
    </form>
  );
}
