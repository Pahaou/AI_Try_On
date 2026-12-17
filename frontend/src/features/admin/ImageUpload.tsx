import { useEffect, useRef, useState } from 'react';
import { Field, FormError } from '../../components/Field';
import { useSubmit } from '../../hooks/useSubmit';
import { api, imageConfig } from '../../services/api';
import { shrinkImage } from '../tryon/canvas';

const ACCEPT = 'image/jpeg,image/png,image/webp';

/** Gửi ảnh chọn bằng ImageField. Có shadeId thì ảnh chỉ hiện khi khách chọn màu đó. */
export async function uploadProductImage(productId: string, image: Blob, shadeId?: string) {
  const file = await shrinkImage(image);
  await api.post(`/admin/products/${productId}/images`, file, { ...imageConfig(file), params: { shadeId } });
}

/** Ô chọn ảnh nằm trong một form khác, có xem trước. Ảnh chỉ được gửi khi gửi form đó. */
export function ImageField({ label, name }: { label: string; name: string }) {
  const [preview, setPreview] = useState('');
  useEffect(() => () => URL.revokeObjectURL(preview), [preview]);
  return (
    <div className="flex flex-wrap items-center gap-5">
      {preview ? (
        <img src={preview} alt="Ảnh vừa chọn" className="h-32 w-32 shrink-0 bg-nude object-cover" />
      ) : (
        <span className="flex h-32 w-32 shrink-0 items-center justify-center bg-nude text-sm">Chưa có ảnh</span>
      )}
      <div className="min-w-0 flex-1 basis-60">
        <Field
          label={label}
          name={name}
          type="file"
          accept={ACCEPT}
          required={false}
          className="field py-2"
          hint="JPEG, PNG hoặc WebP. Ảnh lớn được tự thu nhỏ"
          onChange={({ target }) => setPreview(target.files?.[0] ? URL.createObjectURL(target.files[0]) : '')}
        />
      </div>
    </div>
  );
}

type Props = {
  label: string;
  /** Tên đầy đủ cho trình đọc màn hình, khi trang có nhiều nút cùng loại */
  ariaLabel?: string;
  onUpload: (image: Blob) => Promise<void>;
};

/** Một nút: bấm, chọn tệp là tải lên ngay. */
export function ImageUpload({ label, ariaLabel = label, onUpload }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const form = useSubmit(async (_fields, element) => {
    const [file] = input.current!.files!;
    try {
      if (file) await onUpload(await shrinkImage(file));
    } finally {
      // Để chọn lại đúng tệp vừa lỗi vẫn gửi lại được
      element.reset();
    }
  });
  return (
    <form onSubmit={form.onSubmit} aria-label={ariaLabel} className="flex flex-col gap-2">
      <input ref={input} type="file" accept={ACCEPT} aria-label="Tệp ảnh" className="hidden" onChange={({ target }) => target.form!.requestSubmit()} />
      <button type="button" aria-label={ariaLabel} className="button secondary self-start" disabled={form.submitting} onClick={() => input.current!.click()}>
        {form.submitting ? 'Đang tải lên' : label}
      </button>
      <FormError message={form.error} />
    </form>
  );
}
