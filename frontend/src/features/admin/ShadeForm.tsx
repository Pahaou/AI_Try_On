import { useState } from 'react';
import { CheckField, Field, SelectField } from '../../components/Field';
import { useSubmit } from '../../hooks/useSubmit';
import { api } from '../../services/api';
import type { AdminShade } from '../../types/admin';
import { FINISH, toOptions } from './labels';
import { SaveBar } from './SaveBar';

type Props = { productId: string; shade?: AdminShade; onSaved: () => void };

export function ShadeForm({ productId, shade, onSaved }: Props) {
  const [hexColor, setHexColor] = useState(shade?.hexColor ?? '');
  const [saved, setSaved] = useState(false);
  const form = useSubmit(async ({ code, name, finish, coverage, isActive }, element) => {
    setSaved(false);
    const body = { code, name, hexColor, finish, coverage: Number(coverage) / 100, isActive: isActive === 'on' };
    if (shade) {
      await api.patch(`/admin/shades/${shade.id}`, body);
    } else {
      await api.post(`/admin/products/${productId}/shades`, body);
      element.reset();
      setHexColor('');
    }
    setSaved(true);
    onSaved();
  });
  return (
    <form onSubmit={form.onSubmit} aria-label={shade ? `Sửa màu ${shade.name}` : 'Thêm màu'} className="grid gap-4 py-4 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="Tên màu" name="name" defaultValue={shade?.name} maxLength={100} />
      <Field label="Mã màu" name="code" defaultValue={shade?.code} maxLength={40} hint="Mã in trên bao bì, ví dụ 01" />
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <Field
            label="Mã HEX"
            value={hexColor}
            onChange={({ target }) => setHexColor(target.value.trim())}
            pattern="#[0-9a-fA-F]{6}"
            title="Dạng #RRGGBB, ví dụ #A84F58"
            placeholder="#A84F58"
          />
        </div>
        <input
          type="color"
          aria-label="Chọn màu trên bảng màu"
          className="mt-6 h-11 w-11 shrink-0 cursor-pointer border border-line bg-white p-1"
          value={/^#[0-9a-f]{6}$/i.test(hexColor) ? hexColor : '#ffffff'}
          onChange={({ target }) => setHexColor(target.value.toUpperCase())}
        />
      </div>
      <SelectField label="Hiệu ứng" name="finish" defaultValue={shade?.finish ?? 'SATIN'}>{toOptions(FINISH)}</SelectField>
      <Field
        label="Độ che phủ (%)"
        name="coverage"
        type="number"
        min={0}
        max={100}
        defaultValue={Math.round((shade?.coverage ?? 0.8) * 100)}
        hint="Độ đậm thật của chất son"
      />
      <div className="sm:pt-6">
        <CheckField label="Đang bán" name="isActive" defaultChecked={shade?.isActive ?? true} />
      </div>
      <div className="flex flex-col gap-4 sm:col-span-2 lg:col-span-3">
        <SaveBar label={shade ? 'Lưu màu' : 'Thêm màu'} form={form} saved={saved} />
      </div>
    </form>
  );
}
