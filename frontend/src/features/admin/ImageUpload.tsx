import { Field, FormError } from '../../components/Field';
import { useSubmit } from '../../hooks/useSubmit';

type Props = {
  label: string;
  /** Tên đầy đủ cho trình đọc màn hình, khi trang có nhiều form cùng loại */
  ariaLabel?: string;
  onUpload: (file: File) => Promise<void>;
};

export const ImageField = (props: { label: string; required?: boolean }) => (
  <Field name="image" type="file" accept="image/jpeg,image/png,image/webp" className="field py-2" hint="JPEG, PNG hoặc WebP, tối đa 5 MB" {...props} />
);

/** Chọn tệp rồi gửi ngay, tách khỏi form thông tin bên cạnh. */
export function ImageUpload({ label, ariaLabel = label, onUpload }: Props) {
  const form = useSubmit(async (_fields, element) => {
    await onUpload(new FormData(element).get('image') as File);
    element.reset();
  });
  return (
    <form onSubmit={form.onSubmit} aria-label={ariaLabel} className="flex flex-col gap-4 py-4">
      <ImageField label="Tệp ảnh" />
      <FormError message={form.error} />
      <button type="submit" className="button secondary self-start" disabled={form.submitting}>{form.submitting ? 'Đang tải lên' : label}</button>
    </form>
  );
}
