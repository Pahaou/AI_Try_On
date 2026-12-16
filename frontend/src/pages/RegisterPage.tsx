import { Link, useLocation } from 'react-router-dom';
import { Field, NewPasswordField } from '../components/Field';
import { AuthPage, GuestOnly } from '../features/auth/AuthPage';
import { useSubmit } from '../hooks/useSubmit';
import { api } from '../services/api';
import { setSession } from '../stores/auth';

export function RegisterPage() {
  const { state } = useLocation();
  const form = useSubmit(async ({ name, email, password }) => {
    setSession((await api.post('/auth/register', { name, email, password })).data);
  });
  return (
    <GuestOnly>
      <AuthPage
        title="Tạo tài khoản"
        submitLabel="Tạo tài khoản"
        form={form}
        footer={<Link to="/login" state={state} className="text-link">Đã có tài khoản, đăng nhập</Link>}
      >
        <Field label="Tên hiển thị" name="name" autoComplete="name" maxLength={120} hint="Hiện công khai cùng đánh giá của bạn" />
        <Field label="Email" name="email" type="email" autoComplete="username" maxLength={320} />
        <NewPasswordField />
      </AuthPage>
    </GuestOnly>
  );
}
