import { useState, type FormEvent } from 'react';
import { errorMessage } from '../services/api';

/** Gửi form: chặn gửi trùng, giữ lỗi để hiện ra. action nhận các trường dạng chuỗi. */
export function useSubmit(action: (fields: Record<string, string>, form: HTMLFormElement) => Promise<void>) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const form = event.currentTarget;
    setSubmitting(true);
    setError('');
    try {
      await action(Object.fromEntries(new FormData(form)) as Record<string, string>, form);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  }

  return { submitting, error, onSubmit };
}
