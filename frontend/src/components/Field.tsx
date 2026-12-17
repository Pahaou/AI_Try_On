import { useId, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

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

export function TextAreaField({ label, hint, ...textarea }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm">{label}</label>
      <textarea id={id} className="field py-2" aria-describedby={hint && `${id}-hint`} {...textarea} />
      {hint && <p id={`${id}-hint`} className="mt-1 text-sm text-muted">{hint}</p>}
    </div>
  );
}

export const SelectField = ({ label, ...select }: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) => (
  <label className="block min-w-0 text-sm">
    <span className="mb-1 block">{label}</span>
    <select className="field" {...select} />
  </label>
);

export const CheckField = ({ label, ...input }: InputHTMLAttributes<HTMLInputElement> & { label: string }) => (
  <label className="flex min-h-11 items-center gap-2 text-sm">
    <input type="checkbox" className="h-5 w-5 shrink-0 accent-rose" {...input} />
    {label}
  </label>
);

export const NewPasswordField = ({ name = 'password', label = 'Mật khẩu' }) => (
  <Field label={label} name={name} type="password" autoComplete="new-password" minLength={8} maxLength={128} hint="Ít nhất 8 ký tự" />
);

export const FormError = ({ message }: { message: string }) =>
  message ? <p role="alert" className="border-l-4 border-rose bg-beige p-3 text-sm">{message}</p> : null;
