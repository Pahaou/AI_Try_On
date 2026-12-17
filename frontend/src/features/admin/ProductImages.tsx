import { useState } from 'react';
import { Field, SelectField } from '../../components/Field';
import { useSubmit } from '../../hooks/useSubmit';
import { api, imageConfig } from '../../services/api';
import type { AdminImage, AdminProduct } from '../../types/admin';
import { ActionButton } from './ActionButton';
import { ImageUpload } from './ImageUpload';
import { SaveBar } from './SaveBar';

export const ProductImages = ({ product, onSaved }: { product: AdminProduct; onSaved: () => void }) => (
  <>
    {product.images.map((image, index) => (
      <div key={image.id} className="grid gap-5 py-5 sm:grid-cols-[8rem_1fr]">
        <img src={image.url} alt={`Ảnh ${index + 1}`} loading="lazy" className="aspect-square w-32 bg-nude object-cover" />
        <div className="flex flex-col gap-4">
          <ImageForm image={image} position={index + 1} shades={product.shades} onSaved={onSaved} />
          <div className="flex flex-wrap gap-3">
            <ImageUpload
              label="Thay ảnh"
              ariaLabel={`Thay ảnh ${index + 1}`}
              onUpload={async (file) => {
                await api.put(`/admin/images/${image.id}`, file, imageConfig(file));
                onSaved();
              }}
            />
            <ActionButton
              label="Xóa ảnh"
              ariaLabel={`Xóa ảnh ${index + 1}`}
              confirm="Xóa ảnh này khỏi sản phẩm?"
              action={() => api.delete(`/admin/images/${image.id}`).then(onSaved)}
            />
          </div>
        </div>
      </div>
    ))}
    <div className="py-4">
      <ImageUpload
        label="Thêm ảnh"
        onUpload={async (file) => {
          await api.post(`/admin/products/${product.id}/images`, file, imageConfig(file));
          onSaved();
        }}
      />
    </div>
  </>
);

type Props = { image: AdminImage; position: number; shades: AdminProduct['shades']; onSaved: () => void };

function ImageForm({ image, position, shades, onSaved }: Props) {
  const [saved, setSaved] = useState(false);
  const form = useSubmit(async ({ shadeId, sortOrder }) => {
    setSaved(false);
    await api.patch(`/admin/images/${image.id}`, { shadeId: shadeId || null, sortOrder: Number(sortOrder) });
    setSaved(true);
    onSaved();
  });
  return (
    <form onSubmit={form.onSubmit} aria-label={`Sửa ảnh ${position}`} className="grid gap-4 sm:grid-cols-2">
      <SelectField label="Hiện khi chọn màu" name="shadeId" defaultValue={image.shadeId ?? ''}>
        <option value="">Mọi màu</option>
        {shades.map(({ id, code, name }) => <option key={id} value={id}>{code} {name}</option>)}
      </SelectField>
      <Field label="Thứ tự" name="sortOrder" type="number" min={0} max={1000} defaultValue={image.sortOrder} hint="Số nhỏ nhất là ảnh đại diện" />
      <div className="flex flex-col gap-4 sm:col-span-2"><SaveBar label="Lưu màu và thứ tự" form={form} saved={saved} /></div>
    </form>
  );
}
