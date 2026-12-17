import { useState } from 'react';
import { CheckField, Field, SelectField, TextAreaField } from '../../components/Field';
import { useSubmit } from '../../hooks/useSubmit';
import type { AdminProduct, TaxonomyRow } from '../../types/admin';
import { TRY_ON_TYPE } from '../../utils/tryon';
import { ImageField } from './ImageUpload';
import { PRODUCT_STATUS, toOptions } from './labels';
import { NameAndSlug } from './NameAndSlug';
import { SaveBar } from './SaveBar';
import { readShade, ShadeFields } from './ShadeFields';

type Props = {
  product?: AdminProduct;
  categories: TaxonomyRow[];
  brands: TaxonomyRow[];
  /** images chỉ có khi tạo mới; ảnh không có code là ảnh chung của mọi màu */
  onSave: (body: object, images: NewImage[]) => Promise<void>;
};
export type NewImage = { file: File; code?: string };

const shadePrefix = (key: number) => `shade-${key}-`;

const options = (rows: TaxonomyRow[]) => rows.map(({ id, name }) => <option key={id} value={id}>{name}</option>);

export function ProductForm({ product, categories, brands, onSave }: Props) {
  const [saved, setSaved] = useState(false);
  /** Mỗi màu trong form tạo mới là một số, để bỏ màu ở giữa không xáo trộn các màu còn lại */
  const [shadeKeys, setShadeKeys] = useState(product ? [] : [1]);
  const form = useSubmit(async ({ tryOnType, usageInstructions, ingredients, isFeatured, image, ...fields }) => {
    setSaved(false);
    const shades = shadeKeys.map((key) => readShade(fields, shadePrefix(key)));
    const body = {
      ...Object.fromEntries(Object.entries(fields).filter(([name]) => !name.startsWith('shade-'))),
      ...(!product && { shades: shades.map((shade) => shade.body) }),
      tryOnType: tryOnType || null,
      usageInstructions: usageInstructions.trim() || null,
      ingredients: ingredients.split('\n').map((line) => line.trim()).filter(Boolean),
      isFeatured: isFeatured === 'on'
    };
    const images: NewImage[] = product ? [] : [{ file: image as unknown as File }, ...shades.map((shade) => ({ file: shade.image, code: shade.body.code }))];
    await onSave(body, images.filter(({ file }) => file.size > 0));
    setSaved(true);
  });

  return (
    <form onSubmit={form.onSubmit} aria-label="Thông tin sản phẩm" className="grid max-w-4xl gap-5 sm:grid-cols-2">
      {!product && <div className="sm:col-span-2"><ImageField label="Ảnh sản phẩm (không bắt buộc)" name="image" /></div>}
      <NameAndSlug label="Tên sản phẩm" name={product?.name} slug={product?.slug} maxLength={180} />
      <SelectField label="Danh mục" name="categoryId" required defaultValue={product?.categoryId ?? ''}>
        <option value="" disabled>Chọn danh mục</option>
        {options(categories)}
      </SelectField>
      <SelectField label="Thương hiệu" name="brandId" required defaultValue={product?.brandId ?? ''}>
        <option value="" disabled>Chọn thương hiệu</option>
        {options(brands)}
      </SelectField>
      <Field
        label="Giá (₫)"
        name="price"
        defaultValue={product?.price}
        inputMode="numeric"
        pattern="\d{1,10}(\.\d{1,2})?"
        title="Chỉ nhập số, ví dụ 199000"
      />
      <SelectField label="Loại thử ảo" name="tryOnType" defaultValue={product?.tryOnType ?? ''}>
        <option value="">Không thử được</option>
        {toOptions(TRY_ON_TYPE)}
      </SelectField>
      {!product && (
        <div className="border-y border-line py-5 sm:col-span-2">
          <h2 className="font-display text-2xl">Màu</h2>
          <p className="mt-1 text-sm text-muted">Mỗi sản phẩm có một hoặc nhiều màu. Khách chọn màu nào thì thấy ảnh của màu đó.</p>
          {shadeKeys.map((key, index) => (
            <fieldset key={key} className="mt-5 grid gap-4 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-3">
              <legend className="float-left mb-4 w-full font-medium sm:col-span-2 lg:col-span-3">Màu {index + 1}</legend>
              <ShadeFields prefix={shadePrefix(key)} defaultCode={String(key).padStart(2, '0')} />
              {shadeKeys.length > 1 && (
                <button type="button" className="button secondary justify-self-start" aria-label={`Bỏ màu ${index + 1}`} onClick={() => setShadeKeys(shadeKeys.filter((other) => other !== key))}>
                  Bỏ màu này
                </button>
              )}
            </fieldset>
          ))}
          <button type="button" className="button secondary mt-5" onClick={() => setShadeKeys([...shadeKeys, shadeKeys[shadeKeys.length - 1] + 1])}>
            Thêm màu khác
          </button>
        </div>
      )}
      <div className="grid gap-5 sm:col-span-2">
        <TextAreaField label="Mô tả" name="description" rows={4} maxLength={5000} defaultValue={product?.description} />
        <TextAreaField label="Hướng dẫn sử dụng (không bắt buộc)" name="usageInstructions" rows={3} maxLength={5000} defaultValue={product?.usageInstructions ?? ''} />
        <TextAreaField
          label="Thành phần (không bắt buộc)"
          name="ingredients"
          rows={4}
          hint="Mỗi dòng một thành phần, theo thứ tự trên bao bì"
          defaultValue={product?.ingredients.join('\n')}
        />
      </div>
      <SelectField label="Trạng thái" name="status" defaultValue={product?.status ?? 'DRAFT'}>
        {toOptions(PRODUCT_STATUS)}
      </SelectField>
      <div className="self-end">
        <CheckField label="Hiện ở mục Nổi bật" name="isFeatured" defaultChecked={product?.isFeatured} />
      </div>
      <div className="flex flex-col gap-4 sm:col-span-2">
        <SaveBar label={product ? 'Lưu sản phẩm' : 'Tạo sản phẩm'} form={form} saved={saved} />
      </div>
    </form>
  );
}
