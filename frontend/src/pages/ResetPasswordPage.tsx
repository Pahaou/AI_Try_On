import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { NewPasswordField } from '../components/Field';
import { AuthPage } from '../features/auth/AuthPage';
import { useSubmit } from '../hooks/useSubmit';
import { api } from '../services/api';
import { clearSession } from '../stores/auth';

export function ResetPasswordPage() {
  const token = new URLSearchParams(useLocation().hash.slice(1)).get('token') ?? '';
  const [done, setDone] = useState(false);
  const form = useSubmit(async ({ password }) => {
    await api.post('/auth/password/reset', { token, password });
    // Máy chủ đã đóng mọi phiên đăng nhập
    clearSession();
    setDone(true);
  });

  if (done) {
    return (
      <div role="status" className="mx-auto max-w-md px-5 pt-12">
        <h1 className="font-display text-3xl">Đã đổi mật khẩu</h1>
        <p className="my-5">Mọi thiết bị đã được đăng xuất. Hãy đăng nhập lại bằng mật khẩu mới.</p>
        <Link to="/login" className="button primary">Đăng nhập</Link>
      </div>
    );
  }
  return (
    <AuthPage
      title="Đặt mật khẩu mới"
      submitLabel="Đổi mật khẩu"
      form={form}
      footer={<Link to="/forgot-password" className="text-link">Gửi lại liên kết mới</Link>}
    >
      <NewPasswordField label="Mật khẩu mới" />
    </AuthPage>
  );
}
