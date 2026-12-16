import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/db.js';

let productId: string;
let shadeId: string;
let otherProductId: string;
let userId: string;
let variantId: string;

beforeAll(async () => {
  const shade = await prisma.productShade.findFirstOrThrow({
    where: { code: 'ROSE-01' },
    include: { product: true, variants: true }
  });
  productId = shade.productId;
  shadeId = shade.id;
  variantId = shade.variants[0].id;
  const { categoryId, brandId } = shade.product;
  const other = await prisma.product.create({
    data: { categoryId, brandId, name: 'Khác', slug: 'other', description: '', price: '1' }
  });
  otherProductId = other.id;
  userId = (await prisma.user.create({ data: { email: 'db@example.test', passwordHash: 'x', name: 'DB' } })).id;
});

afterAll(() => prisma.$disconnect());

describe('ràng buộc database', () => {
  it('seed chạy lại không tạo trùng', async () => {
    expect(await prisma.role.count()).toBe(2);
    expect(await prisma.product.count({ where: { slug: 'velvet-lip-color' } })).toBe(1);
  });

  it('từ chối màu không thuộc sản phẩm', async () => {
    await expect(prisma.tryOnSession.create({ data: { productId: otherProductId, shadeId } })).rejects.toThrow(
      /tryon_sessions_shade_id_product_id_fkey/
    );
    await expect(
      prisma.productVariant.create({ data: { productId: otherProductId, shadeId, sku: 'WRONG' } })
    ).rejects.toThrow(/product_variants_shade_id_product_id_fkey/);
  });

  it('không lưu ảnh gốc khi chưa đồng ý', async () => {
    const session = await prisma.tryOnSession.create({ data: { productId, shadeId, userId } });
    const inputExpiresAt = new Date(Date.now() + 1000);
    await expect(
      prisma.tryOnSession.update({ where: { id: session.id }, data: { inputStorageKey: 'k', inputExpiresAt } })
    ).rejects.toThrow(/tryon_sessions_input_consent_check/);
    await prisma.tryOnSession.update({
      where: { id: session.id },
      data: { inputStorageKey: 'k', inputExpiresAt, storeInputConsent: true, consentAt: new Date() }
    });
  });

  it('không xóa phiên khi còn kết quả', async () => {
    const session = await prisma.tryOnSession.create({
      data: { productId, shadeId, results: { create: { outputStorageKey: 'k' } } }
    });
    await expect(prisma.tryOnSession.delete({ where: { id: session.id } })).rejects.toThrow(
      /tryon_results_session_id_fkey/
    );
  });

  it('CHECK chặn giá trị sai', async () => {
    await expect(prisma.product.update({ where: { id: productId }, data: { price: -1 } })).rejects.toThrow(
      /products_price_check/
    );
    await expect(prisma.productVariant.update({ where: { id: variantId }, data: { stock: -1 } })).rejects.toThrow(
      /product_variants_values_check/
    );
    await expect(prisma.productShade.update({ where: { id: shadeId }, data: { hexColor: 'red' } })).rejects.toThrow(
      /product_shades_values_check/
    );
    await expect(prisma.review.create({ data: { userId, productId, rating: 6 } })).rejects.toThrow(
      /reviews_rating_check/
    );
    await expect(prisma.report.create({ data: { reporterId: userId, reason: 'r' } })).rejects.toThrow(
      /reports_one_target_check/
    );
    await expect(
      prisma.cart.create({ data: { userId, items: { create: { variantId, quantity: 0 } } } })
    ).rejects.toThrow(/cart_items_quantity_check/);
    await expect(
      prisma.order.create({
        data: {
          userId,
          total: 0,
          shippingAddress: {},
          items: { create: { variantId, productName: 'x', sku: 'x', unitPrice: 1, quantity: 0 } }
        }
      })
    ).rejects.toThrow(/order_items_values_check/);
  });
});
