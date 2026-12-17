import { useState } from 'react';
import { CheckField, Field, SelectField, TextAreaField } from '../../components/Field';
import { useSubmit } from '../../hooks/useSubmit';
import type { AdminProduct, TaxonomyRow } from '../../types/admin';
import { TRY_ON_TYPE } from '../../utils/tryon';
import { ImageField } from './ImageUpload';
import { PRODUCT_STATUS, toOptions } from './labels';
import { NameAndSlug } from './NameAndSlug';
import { SaveBar } from './SaveBar';

type Props = {
  product?: AdminProduct;
  categories: TaxonomyRow[];
  brands: TaxonomyRow[];
  /** image chỉ có khi tạo mới, và rỗng (size = 0) nếu không chọn tệp */
  onSave: (body: object, image: File) => Promise<void>;
};

const options = (rows: TaxonomyRow[]) => rows.map(({ id, name }) => <option key={id} value={id}>{name}</option>);

export function ProductForm({ product, categories, brands, onSave }: Props) {
  const [saved, setSaved] = useState(false);
  const form = useSubmit(async ({ tryOnType, usageInstructions, ingredients, isFeatured, image, ...fields }) => {
    setSaved(false);
    const body = {
      ...fields,
      tryOnType: tryOnType || null,
      usageInstructions: usageInstructions.trim() || null,
      ingredients: ingredients.split('\n').map((line) => line.trim()).filter(Boolean),
      isFeatured: isFeatured === 'on'
    };
    // useSubmit ghi mọi trường là chuỗi, riêng trường tệp là File
    await onSave(body, image as unknown as File);
    setSaved(true);
  });

  return (
    <form onSubmit={form.onSubmit} aria-label="Thông tin sản phẩm" className="grid max-w-4xl gap-5 sm:grid-cols-2">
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
        {!product && <ImageField label="Ảnh đại diện (không bắt buộc)" required={false} />}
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
