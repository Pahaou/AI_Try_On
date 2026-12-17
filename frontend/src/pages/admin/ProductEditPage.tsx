import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { FormError } from '../../components/Field';
import { Disclosure } from '../../features/admin/Disclosure';
import { ImageUpload, uploadProductImage } from '../../features/admin/ImageUpload';
import { Loaded } from '../../features/admin/Loaded';
import { ProductForm } from '../../features/admin/ProductForm';
import { ProductImages } from '../../features/admin/ProductImages';
import { ShadeForm } from '../../features/admin/ShadeForm';
import { VariantForm } from '../../features/admin/VariantForm';
import { useApi } from '../../hooks/useApi';
import { usePageTitle } from '../../hooks/usePageTitle';
import { api, errorMessage, imageConfig } from '../../services/api';
import type { AdminProduct, TaxonomyRow } from '../../types/admin';

export function ProductEditPage() {
  const { id } = useParams();
  const categories = useApi<TaxonomyRow[]>('/admin/categories');
  const brands = useApi<TaxonomyRow[]>('/admin/brands');
  return (
    <>
      <Link to="/admin/products" className="text-link font-normal">Tất cả sản phẩm</Link>
      <Loaded api={categories}>
        {(categoryRows) => (
          <Loaded api={brands}>
            {(brandRows) =>
              id === 'new' ? (
                <NewProduct categories={categoryRows} brands={brandRows} />
              ) : (
                <ExistingProduct key={id} id={id!} categories={categoryRows} brands={brandRows} />
              )
            }
          </Loaded>
        )}
      </Loaded>
    </>
  );
}

type Taxonomy = { categories: TaxonomyRow[]; brands: TaxonomyRow[] };

type Created = { id: string; shades: { id: string; code: string }[] };
/** Ảnh chưa tải được khi tạo sản phẩm. expected là số ảnh đã chọn. */
type ImageFailure = { error: string; expected: number };

function NewProduct(taxonomy: Taxonomy) {
  usePageTitle('Thêm sản phẩm');
  const navigate = useNavigate();
  return (
    <>
      <h1 className="mb-6 mt-2 font-display text-3xl">Thêm sản phẩm</h1>
      <p className="mb-6 max-w-prose">Phiên bản bán ra (dung tích, SKU, tồn kho) được thêm ở bước sau.</p>
      <ProductForm
        {...taxonomy}
        onSave={async (body, images) => {
          const { data } = await api.post<Created>('/admin/products', body);
          let error = '';
          // Lần lượt, để ảnh nằm đúng thứ tự đã nhập. Sản phẩm đã tạo xong, nên ảnh lỗi thì vẫn sang trang sửa để thêm lại
          for (const { file, code } of images) {
            const shadeId = data.shades.find((shade) => shade.code === code)?.id;
            await uploadProductImage(data.id, file, shadeId).catch((cause) => (error = errorMessage(cause)));
          }
          const state: ImageFailure | null = error ? { error, expected: images.length } : null;
          navigate(`/admin/products/${data.id}`, { replace: true, state });
        }}
      />
    </>
  );
}

function ExistingProduct({ id, ...taxonomy }: Taxonomy & { id: string }) {
  const request = useApi<AdminProduct>(`/admin/products/${id}`);
  const failure = useLocation().state as ImageFailure | null;
  usePageTitle(request.data?.name);
  return (
    <Loaded api={request}>
      {(product) => (
        <>
          <h1 className="mb-6 mt-2 break-words font-display text-3xl">{product.name}</h1>
          {product.status === 'ACTIVE' && (
            <p className="mb-4"><Link to={`/products/${product.slug}`} className="text-link">Xem trang sản phẩm</Link></p>
          )}
          {failure && product.images.length < failure.expected && (
            <div className="mb-6 max-w-4xl">
              <FormError
                message={`Đã tạo sản phẩm nhưng mới tải được ${product.images.length}/${failure.expected} ảnh. Hãy thêm ảnh còn thiếu ở mục Ảnh hoặc Màu bên dưới. ${failure.error}`}
              />
            </div>
          )}
          <ProductForm
            {...taxonomy}
            product={product}
            onSave={async (body) => {
              await api.patch(`/admin/products/${id}`, body);
              request.reload();
            }}
          />
          <Section title="Ảnh" empty={product.images.length === 0 && 'Chưa có ảnh. Cửa hàng đang hiện bảng màu thay cho ảnh.'}>
            <ProductImages product={product} onSaved={request.reload} />
          </Section>
          <Section title="Màu" empty={product.shades.length === 0 && 'Chưa có màu. Sản phẩm thử ảo cần ít nhất một màu đang bán.'}>
            {product.shades.map((shade) => (
              <Disclosure
                key={shade.id}
                summary={
                  <>
                    <span className="h-7 w-7 shrink-0 border border-line" style={{ backgroundColor: shade.hexColor }} />
                    <span className="min-w-0 break-words">{shade.code} {shade.name}{!shade.isActive && ' (ngừng bán)'}</span>
                  </>
                }
              >
                <ShadeForm productId={id} shade={shade} onSaved={request.reload} />
                <div className="pb-4">
                  <ImageUpload
                    label="Thêm ảnh cho màu này"
                    ariaLabel={`Thêm ảnh cho màu ${shade.name}`}
                    onUpload={async (file) => {
                      await api.post(`/admin/products/${id}/images`, file, { ...imageConfig(file), params: { shadeId: shade.id } });
                      request.reload();
                    }}
                  />
                </div>
              </Disclosure>
            ))}
            <Disclosure summary="Thêm màu mới"><ShadeForm productId={id} onSaved={request.reload} /></Disclosure>
          </Section>
          <Section title="Phiên bản (SKU)" empty={product.variants.length === 0 && 'Chưa có phiên bản.'}>
            {product.variants.map((variant) => (
              <Disclosure
                key={variant.id}
                summary={
                  <span className="min-w-0 break-words">
                    {variant.sku}, còn {variant.stock}{!variant.isActive && ' (ngừng bán)'}
                  </span>
                }
              >
                <VariantForm productId={id} shades={product.shades} variant={variant} onSaved={request.reload} />
              </Disclosure>
            ))}
            <Disclosure summary="Thêm phiên bản mới">
              <VariantForm productId={id} shades={product.shades} onSaved={request.reload} />
            </Disclosure>
          </Section>
        </>
      )}
    </Loaded>
  );
}

const Section = ({ title, empty, children }: { title: string; empty: string | false; children: ReactNode }) => (
  <section aria-label={title} className="mt-12 max-w-4xl">
    <h2 className="mb-4 font-display text-2xl">{title}</h2>
    {empty && <p className="mb-4 text-sm">{empty}</p>}
    <div className="divide-y divide-line border-y border-line">{children}</div>
  </section>
);
