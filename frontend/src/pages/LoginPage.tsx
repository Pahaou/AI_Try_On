import { Link, useLocation } from 'react-router-dom';
import { Field } from '../components/Field';
import { AuthPage, GuestOnly } from '../features/auth/AuthPage';
import { useSubmit } from '../hooks/useSubmit';
import { api } from '../services/api';
import { setSession } from '../stores/auth';

export function LoginPage() {
  const { state } = useLocation();
  const form = useSubmit(async ({ email, password }) => {
    setSession((await api.post('/auth/login', { email, password })).data);
  });
  return (
    <GuestOnly>
      <AuthPage
        title="Đăng nhập"
        submitLabel="Đăng nhập"
        form={form}
        footer={
          <div className="flex flex-wrap justify-between gap-x-6">
            <Link to="/register" state={state} className="text-link">Tạo tài khoản</Link>
            <Link to="/forgot-password" className="text-link">Quên mật khẩu</Link>
          </div>
        }
      >
        <Field label="Email" name="email" type="email" autoComplete="username" maxLength={320} />
        <Field label="Mật khẩu" name="password" type="password" autoComplete="current-password" maxLength={128} />
      </AuthPage>
    </GuestOnly>
  );
}
