import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';

const api = request(app);
let productId: string;
let draftId: string;

beforeAll(async () => {
  const product = await prisma.product.findUniqueOrThrow({ where: { slug: 'velvet-lip-color' } });
  productId = product.id;
  await prisma.productShade.create({
    data: { productId, code: 'OLD-99', name: 'Ngừng bán', hexColor: '#000000', isActive: false }
  });
  await prisma.productVariant.create({ data: { productId, sku: 'VLC-OLD', stock: 0, isActive: false } });
  await prisma.productImage.createMany({
    data: [
      { productId, storageKey: 'products/a' },
      { productId, storageKey: 'products/private', visibility: 'PRIVATE' }
    ]
  });
  await prisma.productIngredient.create({
    data: { product: { connect: { id: productId } }, position: 9, ingredient: { create: { name: 'Hương liệu' } } }
  });
  const { categoryId, brandId } = product;
  const draft = await prisma.product.create({
    data: { categoryId, brandId, name: 'Bản nháp', slug: 'draft', description: '', price: '1' }
  });
  draftId = draft.id;
});

const slugs = async (query: object) => {
  const { status, body } = await api.get('/api/v1/products').query(query);
  expect(status).toBe(200);
  return body.items.map((item: { slug: string }) => item.slug) as string[];
};

afterAll(() => prisma.$disconnect());

describe('catalog API', () => {
  it('trả sản phẩm đã seed, chỉ gồm dữ liệu công khai', async () => {
    const { status, body } = await api.get('/api/v1/products');
    expect(status).toBe(200);
    expect(body).toMatchObject({ page: 1, limit: 12, total: 6 });
    const item = body.items.find(({ id }: { id: string }) => id === productId);
    expect(item).toMatchObject({ name: 'Velvet Lip Color', price: '320000', tryOnType: 'LIPSTICK' });
    expect(item.shades.map((shade: { code: string }) => shade.code)).toEqual(['BERRY-03', 'NUDE-02', 'ROSE-01']);
    expect(item.shades[0]).toMatchObject({ hexColor: '#783E52', finish: 'MATTE', coverage: 0.85 });
    expect(item.images.map((image: { url: string }) => image.url)).toEqual([
      'https://res.cloudinary.com/test-cloud/image/upload/c_limit,w_1600/f_auto,q_auto/products/a'
    ]);
  });

  it('không lộ trường nội bộ ở trang chi tiết', async () => {
    const { status, body } = await api.get(`/api/v1/products/${productId}`);
    expect(status).toBe(200);
    expect(body.ingredients.at(-1)).toEqual({ id: expect.any(String), name: 'Hương liệu' });
    expect(body.variants).toHaveLength(3);
    expect(body.variants[0]).toEqual({
      id: expect.any(String), shadeId: expect.any(String), sku: 'VLC-BERRY-03', sizeLabel: '3.5 g', price: '320000', inStock: true
    });
    expect(JSON.stringify(body)).not.toMatch(/storageKey|deletedAt|"status"|createdAt|"stock"|products\/private/);
  });

  it('mở trang chi tiết bằng slug, giá theo dung tích', async () => {
    const { body } = await api.get('/api/v1/products/kem-nen-lua-mong-nhe');
    expect(body.price).toBe('450000');
    const prices = body.variants.slice(0, 2).map((v: { sizeLabel: string; price: string }) => [v.sizeLabel, v.price]);
    expect(prices).toEqual([['15 ml', '260000'], ['30 ml', '450000']]);
  });

  it('tìm không phân biệt dấu, hoa thường và thứ tự từ', async () => {
    const lips = ['son-bong-suong-mai', 'son-satin-pho-co', 'velvet-lip-color'];
    expect((await slugs({ q: 'SON MOI' })).sort()).toEqual(lips);
    expect((await slugs({ q: 'Son môi'.normalize('NFD') })).sort()).toEqual(lips);
    expect(await slugs({ q: 'lua bong' })).toEqual(['son-bong-suong-mai']);
    expect(await slugs({ q: 'không có' })).toEqual([]);
    // Ký tự đại diện của SQL được hiểu như chữ thường
    expect(await slugs({ q: '%' })).toEqual([]);
    expect((await api.get('/api/v1/products?q=%00')).status).toBe(400);
  });

  it('lọc theo danh mục cha, thương hiệu, nổi bật', async () => {
    const lips = await prisma.category.findUniqueOrThrow({ where: { slug: 'son-moi' } });
    const parent = await prisma.category.create({ data: { name: 'Môi', slug: 'moi' } });
    await prisma.category.create({ data: { name: 'Trống', slug: 'trong' } });
    await prisma.category.update({ where: { id: lips.id }, data: { parentId: parent.id } });
    expect(await slugs({ categoryId: parent.id })).toHaveLength(3);

    const names = (await api.get('/api/v1/categories')).body.map(({ name }: { name: string }) => name);
    expect(names).toContain('Môi');
    expect(names).not.toContain('Trống');

    const brand = await prisma.brand.findUniqueOrThrow({ where: { slug: 'lua-studio' } });
    expect(await slugs({ brandId: brand.id, featured: true })).toEqual(['son-bong-suong-mai', 'ma-hong-kem-nang-som']);
  });

  it('sắp xếp theo giá và phân trang không lặp, không sót', async () => {
    const all = await slugs({ sort: 'price_asc' });
    expect([all[0], all.at(-1)]).toEqual(['phan-mat-hoang-hon', 'kem-nen-lua-mong-nhe']);
    expect(await slugs({ sort: 'price_desc' })).toEqual([...all].reverse());
    const pages = [1, 2, 3].map((page) => slugs({ sort: 'price_asc', limit: 2, page }));
    expect((await Promise.all(pages)).flat()).toEqual(all);
  });

  it('trả 404 cho sản phẩm nháp, sản phẩm và endpoint không tồn tại', async () => {
    for (const path of [`products/${draftId}`, 'products/draft', `products/${crypto.randomUUID()}`, 'products/khong-co', 'nope']) {
      const { status, body } = await api.get(`/api/v1/${path}`);
      expect([status, body.error.code]).toEqual([404, 'NOT_FOUND']);
    }
  });

  it('trả 400 cho tham số và JSON sai', async () => {
    const badQuery = await api.get('/api/v1/products').query({ limit: 1000 });
    expect(badQuery.status).toBe(400);
    expect(badQuery.body.error).toMatchObject({ code: 'VALIDATION_ERROR', details: [{ path: 'limit' }] });
    expect((await api.get('/api/v1/products/A_b')).status).toBe(400);
    expect((await api.get('/api/v1/products').query({ sort: 'name' })).status).toBe(400);
    const badJson = await api.post('/api/v1/products').set('Content-Type', 'application/json').send('{');
    expect([badJson.status, badJson.body.error.code]).toEqual([400, 'VALIDATION_ERROR']);
  });

  it('trả 500 mà không lộ chi tiết lỗi', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const query = vi.spyOn(prisma.brand, 'findMany').mockRejectedValue(new Error('secret detail'));
    const { status, body } = await api.get('/api/v1/brands');
    query.mockRestore();
    log.mockRestore();
    expect(status).toBe(500);
    expect(JSON.stringify(body)).not.toContain('secret detail');
  });
});
