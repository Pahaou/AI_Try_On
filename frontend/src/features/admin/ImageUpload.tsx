import { Field, FormError } from '../../components/Field';
import { useSubmit } from '../../hooks/useSubmit';

/** Chọn tệp rồi gửi ngay, tách khỏi form thông tin bên cạnh. */
export function ImageUpload({ label, onUpload }: { label: string; onUpload: (file: File) => Promise<void> }) {
  const form = useSubmit(async (_fields, element) => {
    await onUpload(new FormData(element).get('image') as File);
    element.reset();
  });
  return (
    <form onSubmit={form.onSubmit} aria-label={label} className="flex flex-col gap-4 py-4">
      <Field label="Tệp ảnh" name="image" type="file" accept="image/jpeg,image/png,image/webp" className="field py-2" hint="JPEG, PNG hoặc WebP, tối đa 5 MB" />
      <FormError message={form.error} />
      <button type="submit" className="button secondary self-start" disabled={form.submitting}>{form.submitting ? 'Đang tải lên' : label}</button>
    </form>
  );
}
