import { useId, type InputHTMLAttributes } from 'react';

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string };

export function Field({ label, hint, ...input }: Props) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm">{label}</label>
      <input id={id} required className="field" aria-describedby={hint && `${id}-hint`} {...input} />
      {hint && <p id={`${id}-hint`} className="mt-1 text-sm text-muted">{hint}</p>}
    </div>
  );
}

export const NewPasswordField = ({ name = 'password', label = 'Mật khẩu' }) => (
  <Field label={label} name={name} type="password" autoComplete="new-password" minLength={8} maxLength={128} hint="Ít nhất 8 ký tự" />
);

export const FormError = ({ message }: { message: string }) =>
  message ? <p role="alert" className="border-l-4 border-rose bg-beige p-3 text-sm">{message}</p> : null;
