import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';

let productId: string;
let lan: string;
let mai: string;
let admin: string;

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
const call = (method: Method, path: string, token?: string, body?: object) => {
  const pending = request(app)[method](`/api/v1${path}`);
  if (token) pending.set('Authorization', `Bearer ${token}`);
  return pending.send(body);
};
const register = async (name: string) =>
  (await call('post', '/auth/register', undefined, { email: `${name}@engagement.test`, password: 'mat-khau-dai', name })).body
    .accessToken as string;

beforeAll(async () => {
  productId = (await prisma.product.findUniqueOrThrow({ where: { slug: 'velvet-lip-color' } })).id;
  [lan, mai] = await Promise.all([register('Lan'), register('Mai')]);
  const login = await call('post', '/auth/login', undefined, { email: 'admin@example.test', password: 'admin-password' });
  admin = login.body.accessToken;
  expect(login.body.user.roles.sort()).toEqual(['ADMIN', 'USER']);
});
afterAll(() => prisma.$disconnect());

describe('yêu thích', () => {
  it('thêm, liệt kê, bỏ; gọi lại nhiều lần vẫn đúng', async () => {
    for (let i = 0; i < 2; i++) expect((await call('put', `/favorites/${productId}`, lan)).status).toBe(204);
    expect((await call('get', '/favorites', lan)).body).toMatchObject({ total: 1, items: [{ slug: 'velvet-lip-color' }] });
    expect((await call('get', '/favorites/ids', lan)).body).toEqual([productId]);
    expect((await call('get', '/favorites/ids', mai)).body).toEqual([]);
    for (let i = 0; i < 2; i++) expect((await call('delete', `/favorites/${productId}`, lan)).status).toBe(204);
    expect((await call('get', '/favorites', lan)).body.total).toBe(0);
  });

  it('cần đăng nhập và sản phẩm phải đang bán', async () => {
    expect((await call('put', `/favorites/${productId}`)).status).toBe(401);
    expect((await call('put', `/favorites/${crypto.randomUUID()}`, lan)).status).toBe(404);
  });
});

describe('đánh giá', () => {
  const published = async () => (await call('get', '/products/velvet-lip-color/reviews')).body;

  it('chỉ công khai sau khi quản trị viên duyệt; sửa thì phải duyệt lại', async () => {
    expect(await published()).toMatchObject({ items: [], total: 0, averageRating: null });
    const created = await call('post', '/reviews', lan, { productId, rating: 5, body: ' Màu đẹp ' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ status: 'PENDING', body: 'Màu đẹp', product: { id: productId } });
    const { id } = created.body;
    expect((await published()).total).toBe(0);
    expect((await call('post', '/reviews', lan, { productId, rating: 1 })).status).toBe(409);

    const pending = await call('get', '/admin/reviews', admin);
    expect(pending.body.items.map((review: { id: string }) => review.id)).toContain(id);
    expect((await call('patch', `/admin/reviews/${id}`, admin, { status: 'PUBLISHED' })).status).toBe(204);
    const page = await published();
    expect(page).toMatchObject({ total: 1, averageRating: 5, items: [{ rating: 5, body: 'Màu đẹp', authorName: 'Lan' }] });
    expect(JSON.stringify(page)).not.toContain('@');

    expect((await call('patch', `/reviews/${id}`, lan, { rating: 4 })).status).toBe(204);
    expect((await published()).total).toBe(0);
    expect((await call('get', '/reviews/mine', lan)).body).toMatchObject([{ id, rating: 4, body: null, status: 'PENDING' }]);
  });

  it('không đụng được đánh giá của người khác, người thường không duyệt được', async () => {
    const [{ id }] = (await call('get', '/reviews/mine', lan)).body;
    expect((await call('patch', `/reviews/${id}`, mai, { rating: 1 })).status).toBe(404);
    expect((await call('delete', `/reviews/${id}`, mai)).status).toBe(404);
    expect((await call('get', '/admin/reviews', lan)).status).toBe(403);
    expect((await call('patch', `/admin/reviews/${id}`, lan, { status: 'PUBLISHED' })).status).toBe(403);
    expect((await call('get', '/admin/reviews')).status).toBe(401);
    expect((await call('delete', `/reviews/${id}`, lan)).status).toBe(204);
  });

  it('từ chối số sao và trường không hợp lệ', async () => {
    for (const bad of [{ rating: 0 }, { rating: 6 }, { rating: 4.5 }, { rating: 5, status: 'PUBLISHED' }]) {
      expect((await call('post', '/reviews', mai, { productId, ...bad })).status).toBe(400);
    }
  });
});
