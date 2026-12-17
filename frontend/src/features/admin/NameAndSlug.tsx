import { Field } from '../../components/Field';
import { toSlug } from '../../utils/slug';

type Props = { label: string; field?: string; name?: string; slug?: string | null; maxLength: number };

/** Ô tên và ô đường dẫn. Đường dẫn còn trống thì tự điền từ tên. */
export const NameAndSlug = ({ label, field = 'name', name, slug, maxLength }: Props) => (
  <>
    <Field
      label={label}
      name={field}
      defaultValue={name}
      maxLength={maxLength}
      onBlur={({ target }) => {
        const slugInput = target.form!.elements.namedItem('slug') as HTMLInputElement;
        slugInput.value ||= toSlug(target.value);
      }}
    />
    <Field
      label="Đường dẫn trang"
      name="slug"
      defaultValue={slug ?? ''}
      maxLength={140}
      pattern="[a-z0-9]+(-[a-z0-9]+)*"
      title="Chữ thường không dấu, số và dấu gạch nối"
      hint="Tự điền từ tên. Đây là phần cuối địa chỉ trang web, không phải đường dẫn ảnh"
    />
  </>
);
