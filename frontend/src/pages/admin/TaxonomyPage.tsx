import { useState } from 'react';
import { SelectField } from '../../components/Field';
import { ActionButton } from '../../features/admin/ActionButton';
import { Disclosure } from '../../features/admin/Disclosure';
import { ImageUpload } from '../../features/admin/ImageUpload';
import { Loaded } from '../../features/admin/Loaded';
import { NameAndSlug } from '../../features/admin/NameAndSlug';
import { SaveBar } from '../../features/admin/SaveBar';
import { Thumbnail } from '../../features/admin/Thumbnail';
import { useApi } from '../../hooks/useApi';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useSubmit } from '../../hooks/useSubmit';
import { api, imageConfig } from '../../services/api';
import type { TaxonomyRow } from '../../types/admin';

type Kind = 'categories' | 'brands';
const LABELS = { categories: { title: 'Danh mục', one: 'danh mục' }, brands: { title: 'Thương hiệu', one: 'thương hiệu' } };

export function TaxonomyPage({ kind }: { kind: Kind }) {
  const { title, one } = LABELS[kind];
  usePageTitle(`Quản lý ${one}`);
  const request = useApi<TaxonomyRow[]>(`/admin/${kind}`);
  return (
    <div className="max-w-4xl">
      <h1 className="mb-6 font-display text-3xl">{title}</h1>
      <Loaded api={request}>
        {(rows) => (
          <>
            <ul className="divide-y divide-line border-y border-line empty:hidden">
              {rows.map((row) => (
                <li key={row.id}>
                  <Disclosure
                    summary={
                      <>
                        {kind === 'categories' && <Thumbnail url={row.imageUrl} />}
                        <span className="min-w-0 break-words">
                          {row.name}
                          {row.parentId && ` (thuộc ${rows.find(({ id }) => id === row.parentId)?.name})`}
                        </span>
                        <span className="shrink-0 font-normal text-muted">{row.productCount} sản phẩm</span>
                      </>
                    }
                  >
                    <TaxonomyForm kind={kind} row={row} rows={rows} onSaved={request.reload} />
                    {kind === 'categories' && <CategoryImage row={row} onSaved={request.reload} />}
                    <div className="pb-4">
                      {row.productCount === 0 ? (
                        <ActionButton
                          label={`Xóa ${one}`}
                          confirm={`Xóa ${one} "${row.name}"?`}
                          action={async () => {
                            await api.delete(`/admin/${kind}/${row.id}`);
                            request.reload();
                          }}
                        />
                      ) : (
                        <p className="text-sm text-muted">Chỉ xóa được khi không còn sản phẩm nào, kể cả bản nháp và đã lưu trữ.</p>
                      )}
                    </div>
                  </Disclosure>
                </li>
              ))}
            </ul>
            {rows.length === 0 && <p className="py-6">Chưa có {one} nào.</p>}
            <h2 className="mt-12 font-display text-2xl">Thêm {one}</h2>
            <TaxonomyForm kind={kind} rows={rows} onSaved={request.reload} />
          </>
        )}
      </Loaded>
    </div>
  );
}

function CategoryImage({ row, onSaved }: { row: TaxonomyRow; onSaved: () => void }) {
  const path = `/admin/categories/${row.id}/image`;
  return (
    <div className="flex flex-wrap gap-x-5 pb-4">
      {row.imageUrl && (
        <div className="flex flex-col gap-2 pt-4">
          <img src={row.imageUrl} alt={`Ảnh danh mục ${row.name}`} loading="lazy" className="aspect-square w-32 bg-nude object-cover" />
          <ActionButton label="Gỡ ảnh" confirm={`Gỡ ảnh khỏi danh mục "${row.name}"?`} action={() => api.delete(path).then(onSaved)} />
        </div>
      )}
      <ImageUpload
        label={row.imageUrl ? 'Thay ảnh' : 'Thêm ảnh'}
        ariaLabel={`Ảnh của ${row.name}`}
        onUpload={async (file) => {
          await api.put(path, file, imageConfig(file));
          onSaved();
        }}
      />
    </div>
  );
}

type FormProps = { kind: Kind; row?: TaxonomyRow; rows: TaxonomyRow[]; onSaved: () => void };

function TaxonomyForm({ kind, row, rows, onSaved }: FormProps) {
  const [saved, setSaved] = useState(false);
  const form = useSubmit(async ({ name, slug, parentId }, element) => {
    setSaved(false);
    const body = { name, slug, ...(kind === 'categories' && { parentId: parentId || null }) };
    if (row) {
      await api.patch(`/admin/${kind}/${row.id}`, body);
    } else {
      await api.post(`/admin/${kind}`, body);
      element.reset();
    }
    setSaved(true);
    onSaved();
  });
  const { one } = LABELS[kind];
  return (
    <form onSubmit={form.onSubmit} aria-label={row ? `Sửa ${row.name}` : `Thêm ${one}`} className="grid gap-4 py-4 sm:grid-cols-2">
      <NameAndSlug label="Tên" name={row?.name} slug={row?.slug} maxLength={120} />
      {kind === 'categories' && (
        <SelectField label="Danh mục cha" name="parentId" defaultValue={row?.parentId ?? ''}>
          <option value="">Không có</option>
          {rows
            .filter(({ id, parentId }) => !parentId && id !== row?.id)
            .map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </SelectField>
      )}
      <div className="flex flex-col gap-4 sm:col-span-2">
        <SaveBar label={row ? 'Lưu' : `Thêm ${one}`} form={form} saved={saved} />
      </div>
    </form>
  );
}
