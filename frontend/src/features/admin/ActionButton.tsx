import { FormError } from '../../components/Field';
import { useSubmit } from '../../hooks/useSubmit';

type Props = {
  label: string;
  /** Tên đầy đủ cho trình đọc màn hình, khi nhiều dòng có cùng nút */
  ariaLabel?: string;
  /** Câu hỏi xác nhận trước khi làm */
  confirm?: string;
  primary?: boolean;
  action: () => Promise<unknown>;
};

export function ActionButton({ label, ariaLabel, confirm, primary, action }: Props) {
  const form = useSubmit(async () => {
    if (!confirm || window.confirm(confirm)) await action();
  });
  return (
    <form onSubmit={form.onSubmit} className="flex flex-col gap-2">
      <button type="submit" aria-label={ariaLabel} className={`button ${primary ? 'primary' : 'secondary'}`} disabled={form.submitting}>
        {label}
      </button>
      <FormError message={form.error} />
    </form>
  );
}
