import { useState } from 'react';
import { useSubmit } from '../../hooks/useSubmit';
import { api } from '../../services/api';
import type { AdminShade } from '../../types/admin';
import { uploadProductImage } from './ImageUpload';
import { SaveBar } from './SaveBar';
import { readShade, ShadeFields } from './ShadeFields';

type Props = { productId: string; shade?: AdminShade; onSaved: () => void };

export function ShadeForm({ productId, shade, onSaved }: Props) {
  const [added, setAdded] = useState(0);
  const [saved, setSaved] = useState(false);
  const form = useSubmit(async (fields) => {
    setSaved(false);
    const { body, image } = readShade(fields);
    if (shade) {
      await api.patch(`/admin/shades/${shade.id}`, body);
    } else {
      const { data } = await api.post<{ id: string }>(`/admin/products/${productId}/shades`, body);
      // Màu đã có rồi: làm trống các ô và tải lại danh sách cả khi ảnh lỗi, để không gửi trùng
      setAdded((count) => count + 1);
      try {
        if (image.size) await uploadProductImage(productId, image, data.id);
      } finally {
        onSaved();
      }
    }
    setSaved(true);
    if (shade) onSaved();
  });
  return (
    <form onSubmit={form.onSubmit} aria-label={shade ? `Sửa màu ${shade.name}` : 'Thêm màu'} className="grid gap-4 py-4 sm:grid-cols-2 lg:grid-cols-3">
      <ShadeFields key={added} shade={shade} />
      <div className="flex flex-col gap-4 sm:col-span-2 lg:col-span-3">
        <SaveBar label={shade ? 'Lưu màu' : 'Thêm màu'} form={form} saved={saved} />
      </div>
    </form>
  );
}
