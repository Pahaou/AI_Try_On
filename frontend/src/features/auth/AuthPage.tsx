import type { FormEventHandler, ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { FormError } from '../../components/Field';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useAuth } from '../../stores/auth';

type Props = {
  title: string;
  submitLabel: string;
  form: { submitting: boolean; error: string; onSubmit: FormEventHandler<HTMLFormElement> };
  children: ReactNode;
  footer?: ReactNode;
};

/** Khung chung của các form tài khoản. */
export function AuthPage({ title, submitLabel, form, children, footer }: Props) {
  usePageTitle(title);
  return (
    <div className="mx-auto w-full max-w-md px-5 pt-12">
      <h1 className="font-display text-3xl">{title}</h1>
      <form onSubmit={form.onSubmit} className="mt-8 flex flex-col gap-5">
        {children}
        <FormError message={form.error} />
        <button type="submit" className="button primary" disabled={form.submitting}>
          {form.submitting ? 'Đang gửi' : submitLabel}
        </button>
      </form>
      {footer && <div className="mt-6 text-sm">{footer}</div>}
    </div>
  );
}

/** Trang chỉ dành cho khách. Đăng nhập xong thì quay lại nơi vừa rời đi. */
export function GuestOnly({ children }: { children: ReactNode }) {
  const user = useAuth((state) => state.user);
  const { state } = useLocation();
  return user ? <Navigate to={state?.from ?? '/profile'} replace /> : children;
}
