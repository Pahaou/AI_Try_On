import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { toExcerpt } from '../src/modules/posts/service.js';

let admin: string;
let lan: { id: string; token: string; cookie: string };
let categoryId: string;
let brandId: string;

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
const call = (method: Method, path: string, body?: object, token: string | null = admin) => {
  const pending = request(app)[method](`/api/v1${path}`);
  if (token) pending.set('Authorization', `Bearer ${token}`);
  return pending.send(body);
};
const product = (changes = {}) => ({
  name: 'Son Kiểm Thử',
  slug: 'son-kiem-thu',
  categoryId,
  brandId,
  description: 'Mô tả',
  usageInstructions: null,
  price: '199000',
  tryOnType: 'LIPSTICK',
  isFeatured: false,
  status: 'DRAFT',
  ingredients: ['Sáp ong', 'Dầu jojoba', 'Sáp ong'],
  ...changes
});
const shade = { code: 'K01', name: 'Đỏ thử', hexColor: '#aa1122', finish: 'MATTE', coverage: 0.9, isActive: true };
const variant = { shadeId: null, sku: 'ADMIN-TEST-1', sizeLabel: '3 g', price: null, stock: 4, isActive: true };
const create = async (path: string, body: object) => {
  const response = await call('post', path, body);
  expect(response.status, JSON.stringify(response.body)).toBe(201);
  return response.body.id as string;
};

beforeAll(async () => {
  const login = await call('post', '/auth/login', { email: 'admin@example.test', password: 'admin-password' }, null);
  admin = login.body.accessToken;
  const registered = await call('post', '/auth/register', { email: 'lan@admin.test', password: 'mat-khau-dai', name: 'Lan' }, null);
  lan = {
    id: registered.body.user.id,
    token: registered.body.accessToken,
    cookie: registered.headers['set-cookie'][0].split(';')[0]
  };
  categoryId = await create('/admin/categories', { name: 'Thử nghiệm', slug: 'thu-nghiem', parentId: null });
  brandId = await create('/admin/brands', { name: 'Hãng thử', slug: 'hang-thu' });
});

// Các tệp test dùng chung database
afterAll(async () => {
  await prisma.tryOnSession.deleteMany({ where: { product: { brandId } } });
  await prisma.productVariant.deleteMany({ where: { product: { brandId } } });
  await prisma.product.deleteMany({ where: { brandId } });
  await prisma.category.deleteMany({ where: { OR: [{ id: categoryId }, { parentId: categoryId }] } });
  await prisma.brand.deleteMany({ where: { id: brandId } });
  await prisma.post.deleteMany({ where: { kind: 'ARTICLE' } });
  await prisma.$disconnect();
});

it('mọi đường dẫn quản trị từ chối khách và người dùng thường', async () => {
  for (const path of ['dashboard', 'products', 'categories', 'brands', 'users', 'reviews', 'posts', 'khong-co']) {
    expect((await call('get', `/admin/${path}`, undefined, null)).status, path).toBe(401);
    expect((await call('get', `/admin/${path}`, undefined, lan.token)).status, path).toBe(403);
  }
});

describe('sản phẩm', () => {
  let id: string;
  const isPublic = async () => (await call('get', '/products/son-kiem-thu', undefined, null)).status === 200;

  it('tạo bản nháp, thêm màu và SKU, đăng bán, rồi lưu trữ', async () => {
    id = await create('/admin/products', product());
    const shadeId = await create(`/admin/products/${id}/shades`, shade);
    const variantId = await create(`/admin/products/${id}/variants`, { ...variant, shadeId });
    expect(await isPublic()).toBe(false);
    expect((await call('get', '/admin/products?q=kiem thu')).body).toMatchObject({
      total: 1,
      items: [{ id, status: 'DRAFT', shadeCount: 1, variantCount: 1 }]
    });
    expect((await call('get', `/admin/products/${id}`)).body).toMatchObject({
      ingredients: ['Sáp ong', 'Dầu jojoba'],
      shades: [{ id: shadeId, hexColor: '#AA1122', coverage: 0.9 }],
      variants: [{ id: variantId, shadeId, stock: 4 }]
    });

    const changes = { status: 'ACTIVE', ingredients: ['Dầu jojoba', 'Vitamin E'] };
    expect((await call('patch', `/admin/products/${id}`, changes)).status).toBe(204);
    const shown = (await call('get', '/products/son-kiem-thu', undefined, null)).body;
    expect(shown.ingredients.map(({ name }: { name: string }) => name)).toEqual(['Dầu jojoba', 'Vitamin E']);
    expect(shown.name).toBe('Son Kiểm Thử');

    expect((await call('patch', `/admin/shades/${shadeId}`, { isActive: false })).status).toBe(204);
    expect((await call('patch', `/admin/variants/${variantId}`, { stock: 0 })).status).toBe(204);
    expect((await call('get', '/products/son-kiem-thu', undefined, null)).body.shades).toEqual([]);

    expect((await call('patch', `/admin/products/${id}`, { status: 'ARCHIVED' })).status).toBe(204);
    expect(await isPublic()).toBe(false);
  });

  it('giá trị trùng và tham chiếu sai báo 409, không phải 500', async () => {
    // Tạo cùng nhiều màu; một màu sai thì không có gì được tạo
    const colors = { slug: 'nhieu-mau', shades: [shade, { ...shade, code: 'K02', name: 'Hồng' }] };
    const twice = await call('post', '/admin/products', product({ ...colors, shades: [shade, shade] }));
    expect([twice.status, twice.body.error.message]).toEqual([409, 'Mã màu này đã được dùng']);
    expect((await call('post', '/admin/products', product({ ...colors, shades: [{ ...shade, hexColor: 'đỏ' }] }))).status).toBe(400);
    const created = await call('post', '/admin/products', product(colors));
    expect(created.status).toBe(201);
    expect(created.body.shades.map(({ code }: { code: string }) => code).sort()).toEqual(['K01', 'K02']);
    expect((await call('patch', `/admin/products/${created.body.id}`, { shades: [] })).status).toBe(400);
    await prisma.product.delete({ where: { id: created.body.id } });

    const duplicate = await call('post', '/admin/products', product());
    expect([duplicate.status, duplicate.body.error.message]).toEqual([409, 'Đường dẫn này đã được dùng']);
    const sameCode = await call('post', `/admin/products/${id}/shades`, shade);
    expect([sameCode.status, sameCode.body.error.message]).toEqual([409, 'Mã màu này đã được dùng']);
    const sameSku = await call('post', `/admin/products/${id}/variants`, variant).then(() => call('post', `/admin/products/${id}/variants`, variant));
    expect([sameSku.status, sameSku.body.error.message]).toEqual([409, 'Mã SKU này đã được dùng']);
    const missing = crypto.randomUUID();
    expect((await call('post', '/admin/products', product({ slug: 'khac', brandId: missing }))).status).toBe(409);
    // Màu của sản phẩm khác
    const other = await prisma.productShade.findFirstOrThrow({ where: { productId: { not: id } } });
    expect((await call('post', `/admin/products/${id}/variants`, { ...variant, sku: 'ADMIN-TEST-2', shadeId: other.id })).status).toBe(409);
    expect((await call('patch', `/admin/products/${missing}`, { name: 'x' })).status).toBe(404);
    expect((await call('get', `/admin/products/${missing}`)).status).toBe(404);
  });

  it('từ chối dữ liệu không hợp lệ', async () => {
    for (const bad of [{ price: '-1' }, { price: '1e5' }, { slug: 'Có Dấu' }, { name: ' ' }, { status: 'X' }, { deletedAt: null }, {}]) {
      expect((await call('patch', `/admin/products/${id}`, bad)).status, JSON.stringify(bad)).toBe(400);
    }
    expect((await call('post', `/admin/products/${id}/shades`, { ...shade, hexColor: 'red' })).status).toBe(400);
    expect((await call('post', `/admin/products/${id}/variants`, { ...variant, stock: -1 })).status).toBe(400);
  });
});

it('danh mục, thương hiệu: không xóa khi còn sản phẩm, danh mục chỉ có hai cấp', async () => {
  expect((await call('delete', `/admin/categories/${categoryId}`)).status).toBe(409);
  expect((await call('delete', `/admin/brands/${brandId}`)).status).toBe(409);
  const row = (await call('get', '/admin/brands')).body.find(({ id }: { id: string }) => id === brandId);
  expect(row).toMatchObject({ name: 'Hãng thử', productCount: 1 });

  const child = await create('/admin/categories', { name: 'Con', slug: 'thu-nghiem-con', parentId: categoryId });
  const grandchild = { name: 'Cháu', slug: 'thu-nghiem-chau', parentId: child };
  expect((await call('post', '/admin/categories', grandchild)).status).toBe(409);
  expect((await call('patch', `/admin/categories/${child}`, { parentId: child })).status).toBe(409);
  const top = (await prisma.category.findUniqueOrThrow({ where: { slug: 'thu-nghiem' } })).id;
  const otherTop = await create('/admin/categories', { name: 'Khác', slug: 'thu-nghiem-khac', parentId: null });
  expect((await call('patch', `/admin/categories/${top}`, { parentId: otherTop })).status).toBe(409);
  expect((await call('patch', `/admin/categories/${child}`, { name: 'Con mới' })).status).toBe(204);
  for (const id of [child, otherTop]) expect((await call('delete', `/admin/categories/${id}`)).status).toBe(204);
});

describe('người dùng', () => {
  const me = async () => (await call('get', '/admin/users?q=ADMIN@EXAMPLE')).body.items[0];

  it('tìm được, không lộ mật khẩu', async () => {
    const { body } = await call('get', '/admin/users?q=lan@admin');
    expect(body).toMatchObject({ total: 1, items: [{ id: lan.id, status: 'ACTIVE', roles: ['USER'] }] });
    expect(JSON.stringify(body)).not.toContain('assword');
  });

  it('cấp và thu quyền có hiệu lực ngay', async () => {
    expect((await call('patch', `/admin/users/${lan.id}`, { roles: ['USER', 'ADMIN'] })).status).toBe(204);
    expect((await call('get', '/admin/users', undefined, lan.token)).status).toBe(200);
    expect((await call('patch', `/admin/users/${lan.id}`, { roles: ['USER'] })).status).toBe(204);
    expect((await call('get', '/admin/users', undefined, lan.token)).status).toBe(403);
  });

  it('khóa tài khoản đóng mọi phiên, mở lại không hồi sinh phiên cũ', async () => {
    const refresh = () => request(app).post('/api/v1/auth/refresh').set('Cookie', lan.cookie);
    expect((await call('patch', `/admin/users/${lan.id}`, { status: 'DISABLED' })).status).toBe(204);
    expect((await call('get', '/auth/profile', undefined, lan.token)).status).toBe(401);
    expect((await call('patch', `/admin/users/${lan.id}`, { status: 'ACTIVE' })).status).toBe(204);
    expect((await refresh()).status).toBe(401);
    expect((await call('get', '/auth/profile', undefined, lan.token)).status).toBe(200);
  });

  it('không tự khóa hay tự hạ quyền, không nhận vai trò lạ', async () => {
    const { id } = await me();
    for (const changes of [{ status: 'DISABLED' }, { roles: ['USER'] }]) {
      expect((await call('patch', `/admin/users/${id}`, changes)).status).toBe(409);
    }
    for (const bad of [{ roles: [] }, { roles: ['ROOT'] }, { email: 'x@y.z' }, {}]) {
      expect((await call('patch', `/admin/users/${lan.id}`, bad)).status).toBe(400);
    }
    expect(await me()).toMatchObject({ status: 'ACTIVE' });
  });
});

describe('Beauty Tips', () => {
  const article = { title: 'Chọn màu son', slug: 'chon-mau-son', body: 'Đoạn một.\n\nĐoạn hai.', status: 'PENDING' };

  it('bản nháp không công khai; đăng thì hiện; xóa thì mất và trả lại đường dẫn', async () => {
    const id = await create('/admin/posts', article);
    const show = () => call('get', '/posts/chon-mau-son', undefined, null);
    const list = async () => (await call('get', '/posts?kind=ARTICLE', undefined, null)).body;
    expect((await show()).status).toBe(404);
    expect((await call('get', `/posts/${id}`, undefined, null)).status).toBe(404);
    expect((await list()).total).toBe(0);
    expect((await call('get', '/admin/posts')).body).toMatchObject({ total: 1, items: [{ id, status: 'PENDING' }] });

    expect((await call('patch', `/admin/posts/${id}`, { status: 'PUBLISHED' })).status).toBe(204);
    expect((await show()).body).toMatchObject({ title: article.title, body: article.body });
    expect((await list()).items).toMatchObject([{ slug: 'chon-mau-son', excerpt: 'Đoạn một. Đoạn hai.' }]);

    expect((await call('post', '/admin/posts', article)).status).toBe(409);
    expect((await call('delete', `/admin/posts/${id}`)).status).toBe(204);
    expect((await show()).status).toBe(404);
    expect((await call('delete', `/admin/posts/${id}`)).status).toBe(404);
    await create('/admin/posts', article);
  });

  it('người viết xóa tài khoản thì bài vẫn còn', async () => {
    const author = { email: 'tac-gia@admin.test', password: 'mat-khau-dai', name: 'Tác giả' };
    const { body } = await call('post', '/auth/register', author, null);
    await prisma.post.create({
      data: { ...article, slug: 'bai-cua-tac-gia', status: 'PUBLISHED', kind: 'ARTICLE', authorId: body.user.id }
    });
    expect((await call('delete', '/auth/profile', { password: author.password }, body.accessToken)).status).toBe(204);
    expect((await call('get', '/posts/bai-cua-tac-gia', undefined, null)).status).toBe(200);
  });

  it('trích đoạn cắt ở ranh giới từ', () => {
    expect(toExcerpt('a\n\n b')).toBe('a b');
    const long = toExcerpt('từng chữ '.repeat(40));
    expect(long).toMatch(/(từng|chữ)…$/);
    expect(long.length).toBeLessThanOrEqual(161);
    expect(toExcerpt('x'.repeat(300))).toBe(`${'x'.repeat(160)}…`);
  });
});

it('thống kê lượt thử trong khoảng thời gian', async () => {
  // Mốc tương lai, để lượt thử của các tệp test khác không lẫn vào
  const createdAt = new Date('2099-06-02T00:00:00Z');
  const dashboard = async (from: string) => (await call('get', `/admin/dashboard?from=${from}`)).body;
  const { id: productId } = await prisma.product.findUniqueOrThrow({ where: { slug: 'son-kiem-thu' } });
  const add = async (code: string, statuses: ('SUCCEEDED' | 'FAILED' | 'PROCESSING')[]) => {
    const { id: shadeId } = await prisma.productShade.create({ data: { productId, code, name: code, hexColor: '#112233' } });
    await prisma.tryOnSession.createMany({ data: statuses.map((status) => ({ productId, shadeId, status, createdAt })) });
    return shadeId;
  };
  const few = await add('IT', ['FAILED']);
  const many = await add('NHIEU', ['SUCCEEDED', 'SUCCEEDED', 'PROCESSING']);

  const body = await dashboard('2099-06-01T00:00:00Z');
  expect(body).toMatchObject({
    tryOns: { total: 4, succeeded: 2, failed: 1, successRate: 2 / 3 },
    topProducts: [{ id: productId, name: 'Son Kiểm Thử', count: 4 }],
    topShades: [
      { id: many, name: 'NHIEU', hexColor: '#112233', productName: 'Son Kiểm Thử', count: 3 },
      { id: few, count: 1 }
    ]
  });
  expect(body.users).toBeGreaterThanOrEqual(2);
  expect(await dashboard('2099-07-01T00:00:00Z')).toMatchObject({ tryOns: { total: 0, successRate: null }, topShades: [] });
  expect((await call('get', '/admin/dashboard?from=hom-nay')).status).toBe(400);
});
