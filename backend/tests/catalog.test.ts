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
  await prisma.productImage.createMany({
    data: [
      { productId, storageKey: 'products/a' },
      { productId, storageKey: 'products/private', visibility: 'PRIVATE' }
    ]
  });
  await prisma.productIngredient.create({
    data: { product: { connect: { id: productId } }, ingredient: { create: { name: 'Sáp ong' } } }
  });
  const { categoryId, brandId } = product;
  const draft = await prisma.product.create({
    data: { categoryId, brandId, name: 'Bản nháp', slug: 'draft', description: '', price: '1' }
  });
  draftId = draft.id;
});

afterAll(() => prisma.$disconnect());

describe('catalog API', () => {
  it('trả sản phẩm đã seed, chỉ gồm dữ liệu công khai', async () => {
    const { status, body } = await api.get('/api/v1/products');
    expect(status).toBe(200);
    expect(body).toMatchObject({ page: 1, limit: 12, total: 1 });
    const [item] = body.items;
    expect(item).toMatchObject({ name: 'Velvet Lip Color', price: '320000', tryOnType: 'LIPSTICK' });
    expect(item.shades.map((shade: { code: string }) => shade.code)).toEqual(['BERRY-03', 'NUDE-02', 'ROSE-01']);
    expect(item.shades[0]).toMatchObject({ hexColor: '#783E52', finish: 'MATTE', coverage: 0.85 });
    expect(item.images.map((image: { url: string }) => image.url)).toEqual([
      'https://res.cloudinary.com/test-cloud/image/upload/f_auto,q_auto/products/a'
    ]);
  });

  it('không lộ trường nội bộ ở trang chi tiết', async () => {
    const { status, body } = await api.get(`/api/v1/products/${productId}`);
    expect(status).toBe(200);
    expect(body.ingredients).toEqual([{ id: expect.any(String), name: 'Sáp ong' }]);
    expect(JSON.stringify(body)).not.toMatch(/storageKey|deletedAt|"status"|createdAt|products\/private/);
  });

  it('lọc theo từ khóa và danh mục', async () => {
    expect((await api.get('/api/v1/products').query({ q: 'VELVET' })).body.total).toBe(1);
    expect((await api.get('/api/v1/products').query({ q: 'không có' })).body).toMatchObject({ items: [], total: 0 });
    const [category] = (await api.get('/api/v1/categories')).body;
    expect((await api.get('/api/v1/products').query({ categoryId: category.id })).body.total).toBe(1);
  });

  it('trả 404 cho sản phẩm nháp, sản phẩm và endpoint không tồn tại', async () => {
    for (const path of [`products/${draftId}`, `products/${crypto.randomUUID()}`, 'nope']) {
      const { status, body } = await api.get(`/api/v1/${path}`);
      expect([status, body.error.code]).toEqual([404, 'NOT_FOUND']);
    }
  });

  it('trả 400 cho tham số và JSON sai', async () => {
    const badQuery = await api.get('/api/v1/products').query({ limit: 1000 });
    expect(badQuery.status).toBe(400);
    expect(badQuery.body.error).toMatchObject({ code: 'VALIDATION_ERROR', details: [{ path: 'limit' }] });
    expect((await api.get('/api/v1/products/abc')).status).toBe(400);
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
