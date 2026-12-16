import { useState } from 'react';
import { CheckField, Field, SelectField } from '../../components/Field';
import { useSubmit } from '../../hooks/useSubmit';
import { api } from '../../services/api';
import type { AdminShade, AdminVariant } from '../../types/admin';
import { SaveBar } from './SaveBar';

type Props = { productId: string; shades: AdminShade[]; variant?: AdminVariant; onSaved: () => void };

export function VariantForm({ productId, shades, variant, onSaved }: Props) {
  const [saved, setSaved] = useState(false);
  const form = useSubmit(async ({ shadeId, sku, sizeLabel, price, stock, isActive }, element) => {
    setSaved(false);
    const body = {
      shadeId: shadeId || null,
      sku,
      sizeLabel: sizeLabel.trim() || null,
      price: price || null,
      stock: Number(stock),
      isActive: isActive === 'on'
    };
    if (variant) {
      await api.patch(`/admin/variants/${variant.id}`, body);
    } else {
      await api.post(`/admin/products/${productId}/variants`, body);
      element.reset();
    }
    setSaved(true);
    onSaved();
  });
  return (
    <form onSubmit={form.onSubmit} aria-label={variant ? `Sửa phiên bản ${variant.sku}` : 'Thêm phiên bản'} className="grid gap-4 py-4 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="Mã SKU" name="sku" defaultValue={variant?.sku} maxLength={60} />
      <SelectField label="Màu" name="shadeId" defaultValue={variant?.shadeId ?? ''}>
        <option value="">Không theo màu</option>
        {shades.map(({ id, code, name }) => <option key={id} value={id}>{code} {name}</option>)}
      </SelectField>
      <Field label="Dung tích (không bắt buộc)" name="sizeLabel" required={false} defaultValue={variant?.sizeLabel ?? ''} maxLength={40} placeholder="3,5 g" />
      <Field
        label="Giá riêng (₫)"
        name="price"
        required={false}
        defaultValue={variant?.price ?? ''}
        inputMode="numeric"
        pattern="\d{1,10}(\.\d{1,2})?"
        title="Chỉ nhập số, ví dụ 199000"
        hint="Để trống để dùng giá sản phẩm"
      />
      <Field label="Tồn kho" name="stock" type="number" min={0} max={1_000_000} defaultValue={variant?.stock ?? 0} />
      <div className="sm:pt-6">
        <CheckField label="Đang bán" name="isActive" defaultChecked={variant?.isActive ?? true} />
      </div>
      <div className="flex flex-col gap-4 sm:col-span-2 lg:col-span-3">
        <SaveBar label={variant ? 'Lưu phiên bản' : 'Thêm phiên bản'} form={form} saved={saved} />
      </div>
    </form>
  );
}
