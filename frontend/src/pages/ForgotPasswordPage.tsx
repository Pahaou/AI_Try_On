import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Field } from '../components/Field';
import { AuthPage } from '../features/auth/AuthPage';
import { useSubmit } from '../hooks/useSubmit';
import { api } from '../services/api';

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const form = useSubmit(async ({ email }) => {
    await api.post('/auth/password/forgot', { email });
    setSent(true);
  });
  return (
    <AuthPage
      title="Quên mật khẩu"
      submitLabel="Gửi liên kết"
      form={form}
      footer={
        <>
          <p role="status" className="leading-relaxed">
            {sent && 'Nếu email này có tài khoản, bạn sẽ nhận được liên kết đặt lại trong ít phút. Liên kết dùng được trong 30 phút.'}
          </p>
          <Link to="/login" className="text-link">Quay lại đăng nhập</Link>
        </>
      }
    >
      <Field label="Email của tài khoản" name="email" type="email" autoComplete="username" maxLength={320} />
    </AuthPage>
  );
}
