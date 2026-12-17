import { useState } from 'react';
import { CheckField, Field, SelectField } from '../../components/Field';
import type { AdminShade } from '../../types/admin';
import { ImageField } from './ImageUpload';
import { FINISH, toOptions } from './labels';

/** prefix phân biệt các màu khi nhiều màu nằm chung một form. */
type Props = { shade?: AdminShade; prefix?: string; defaultCode?: string };

/** Các ô của một màu. Màu mới có thêm ô chọn ảnh. */
export function ShadeFields({ shade, prefix = '', defaultCode }: Props) {
  const [hexColor, setHexColor] = useState(shade?.hexColor ?? '');
  return (
    <>
      <Field label="Tên màu" name={`${prefix}name`} defaultValue={shade?.name} maxLength={100} />
      <Field label="Mã màu" name={`${prefix}code`} defaultValue={shade?.code ?? defaultCode} maxLength={40} hint="Mã in trên bao bì, ví dụ 01" />
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <Field
            label="Mã HEX"
            name={`${prefix}hexColor`}
            value={hexColor}
            onChange={({ target }) => setHexColor(target.value.trim())}
            pattern="#[0-9a-fA-F]{6}"
            title="Dạng #RRGGBB, ví dụ #A84F58"
            placeholder="#A84F58"
            hint="Bấm ô vuông để chọn màu"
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
      <SelectField label="Hiệu ứng" name={`${prefix}finish`} defaultValue={shade?.finish ?? 'SATIN'}>{toOptions(FINISH)}</SelectField>
      <Field
        label="Độ che phủ (%)"
        name={`${prefix}coverage`}
        type="number"
        min={0}
        max={100}
        defaultValue={Math.round((shade?.coverage ?? 0.8) * 100)}
        hint="Độ đậm thật của chất son"
      />
      <div className="sm:pt-6">
        <CheckField label="Đang bán" name={`${prefix}isActive`} defaultChecked={shade?.isActive ?? true} />
      </div>
      {!shade && <div className="sm:col-span-2 lg:col-span-3"><ImageField label="Ảnh của màu này (không bắt buộc)" name={`${prefix}image`} /></div>}
    </>
  );
}

/** Đọc lại các ô ở trên. image rỗng (size = 0) nếu không chọn tệp. */
export function readShade(fields: Record<string, string>, prefix = '') {
  const get = (name: string) => fields[prefix + name];
  return {
    body: {
      code: get('code').trim().normalize('NFC'),
      name: get('name'),
      hexColor: get('hexColor'),
      finish: get('finish'),
      coverage: Number(get('coverage')) / 100,
      isActive: get('isActive') === 'on'
    },
    // useSubmit ghi mọi trường là chuỗi, riêng trường tệp là File
    image: get('image') as unknown as File
  };
}
