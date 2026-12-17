import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { FormError } from '../../components/Field';
import { Disclosure } from '../../features/admin/Disclosure';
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

function NewProduct(taxonomy: Taxonomy) {
  usePageTitle('Thêm sản phẩm');
  const navigate = useNavigate();
  return (
    <>
      <h1 className="mb-6 mt-2 font-display text-3xl">Thêm sản phẩm</h1>
      <p className="mb-6 max-w-prose">Tạo sản phẩm trước, rồi thêm màu, phiên bản và ảnh cho từng màu ở bước sau.</p>
      <ProductForm
        {...taxonomy}
        onSave={async (body, image) => {
          const { data } = await api.post<{ id: string }>('/admin/products', body);
          const path = `/admin/products/${data.id}`;
          // Sản phẩm đã tạo xong, nên ảnh lỗi thì vẫn sang trang sửa để tải lại, không gửi lại form
          const imageError = image.size > 0 && (await api.post(`${path}/images`, image, imageConfig(image)).then(() => '', errorMessage));
          navigate(path, { replace: true, state: imageError });
        }}
      />
    </>
  );
}

function ExistingProduct({ id, ...taxonomy }: Taxonomy & { id: string }) {
  const request = useApi<AdminProduct>(`/admin/products/${id}`);
  const imageError = useLocation().state as string | null;
  usePageTitle(request.data?.name);
  return (
    <Loaded api={request}>
      {(product) => (
        <>
          <h1 className="mb-6 mt-2 break-words font-display text-3xl">{product.name}</h1>
          {product.status === 'ACTIVE' && (
            <p className="mb-4"><Link to={`/products/${product.slug}`} className="text-link">Xem trang sản phẩm</Link></p>
          )}
          {imageError && product.images.length === 0 && (
            <div className="mb-6 max-w-4xl"><FormError message={`Đã tạo sản phẩm nhưng chưa tải được ảnh. Hãy thêm lại ở mục Ảnh bên dưới. ${imageError}`} /></div>
          )}
          <ProductForm
            {...taxonomy}
            product={product}
            onSave={async (body) => {
              await api.patch(`/admin/products/${id}`, body);
              request.reload();
            }}
          />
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
              </Disclosure>
            ))}
            <Disclosure summary="Thêm màu mới"><ShadeForm productId={id} onSaved={request.reload} /></Disclosure>
          </Section>
          <Section title="Ảnh" empty={product.images.length === 0 && 'Chưa có ảnh. Cửa hàng đang hiện bảng màu thay cho ảnh.'}>
            <ProductImages product={product} onSaved={request.reload} />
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
