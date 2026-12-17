import { createHash } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { cleanUpMedia } from '../src/modules/media/service.js';
import { sign } from '../src/services/cloudinary.js';

// Cloudinary giả: kiểm tra chữ ký, giữ ảnh theo "loại/khóa"
const stored = new Map<string, Buffer>();
let down: 'upload' | 'destroy' | null = null;
let onUpload: (() => Promise<unknown>) | undefined;

const isSigned = ({ signature, api_key, ...params }: Record<string, string>) => {
  const text = Object.keys(params).sort().map((name) => `${name}=${params[name]}`).join('&');
  return api_key === 'test-key' && signature === createHash('sha1').update(`${text}test-secret`).digest('hex');
};
async function cloudinary(input: string, init?: RequestInit) {
  const url = new URL(input);
  const [action] = url.pathname.split('/').slice(-1);
  expect(url.href).toContain('http://cloudinary.invalid/v1_1/test-cloud/image/');
  const form = init?.body as FormData | undefined;
  const file = form?.get('file') as Blob | null | undefined;
  form?.delete('file');
  const params = Object.fromEntries(form ?? url.searchParams) as Record<string, string>;
  if (!isSigned(params)) return new Response('Invalid Signature', { status: 401 });
  if (action === down) return new Response('down', { status: 500 });
  const key = `${params.type}/${params.public_id}`;
  if (action === 'upload') {
    await onUpload?.();
    stored.set(key, Buffer.from(await file!.arrayBuffer()));
  }
  if (action === 'destroy') stored.delete(key);
  if (action !== 'download') return Response.json({ result: 'ok' });
  return new Response(new Uint8Array(stored.get(key)!));
}
vi.stubGlobal('fetch', vi.fn(cloudinary));

const JPEG = Buffer.from('ffd8ffe000104a46', 'hex');
const PNG = Buffer.from('89504e470d0a1a0a00', 'hex');
const CONSENT = 'consentVersion=2026-12';
const metadata = { source: 'UPLOAD' };
let lan: string;
let mai: string;
let admin: string;
let shadeId: string;

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
const call = (method: Method, path: string, token?: string, body?: object) => {
  const pending = request(app)[method](`/api/v1${path}`);
  if (token) pending.set('Authorization', `Bearer ${token}`);
  if (Buffer.isBuffer(body)) return pending.set('Content-Type', 'image/jpeg').serialize((value) => value as never).send(body);
  return pending.send(body);
};
const ok = async (...args: Parameters<typeof call>) => {
  const response = await call(...args);
  expect(response.status, `${args[0]} ${args[1]} ${JSON.stringify(response.body)}`).toBeLessThan(300);
  return response.body;
};
const register = async (name: string) =>
  (await ok('post', '/auth/register', undefined, { email: `${name}@media.test`, password: 'mat-khau-dai', name })).accessToken as string;

const trySession = async (token?: string) => {
  const { id } = await ok('post', '/tryon/sessions', token, { shadeId });
  await ok('patch', `/tryon/sessions/${id}`, token, { status: 'SUCCEEDED', durationMs: 5, metadata });
  return id as string;
};
const save = (token: string | undefined, session: string) =>
  call('post', `/tryon/sessions/${session}/results?intensity=0.6&${CONSENT}`, token, JPEG);
const saved = async (token: string) => {
  const session = await trySession(token);
  const response = await save(token, session);
  expect(response.status, JSON.stringify(response.body)).toBe(201);
  return { session, id: response.body.id as string };
};
const keys = () => [...stored.keys()].sort();
const settled = (check: () => void) => vi.waitFor(check, 3000);
const overAnHourAgo = () => new Date(Date.now() - 61 * 60_000);

beforeAll(async () => {
  shadeId = (await prisma.productShade.findFirstOrThrow({ where: { code: 'ROSE-01' } })).id;
  [lan, mai] = await Promise.all([register('Lan'), register('Mai')]);
  admin = (await ok('post', '/auth/login', undefined, { email: 'admin@example.test', password: 'admin-password' })).accessToken;
});
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  down = null;
  onUpload = undefined;
  stored.clear();
});
// Các tệp test dùng chung database
afterAll(async () => {
  await prisma.post.deleteMany();
  await prisma.tryOnResult.deleteMany();
  await prisma.tryOnSession.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.$disconnect();
});

it('ký yêu cầu đúng như ví dụ trong tài liệu Cloudinary', () => {
  const params = { timestamp: '1315060510', public_id: 'sample_image', eager: 'w_400,h_300,c_pad|w_260,h_200,c_crop' };
  expect(sign(params, 'abcd')).toBe('bfd09f95f331f558cbd1320e67aa8d488770583e');
});

describe('lưu kết quả thử', () => {
  it('lưu riêng tư, trả địa chỉ xem có hạn, chỉ chủ ảnh thấy', async () => {
    const { session, id } = await saved(lan);
    expect(keys()).toEqual([`authenticated/tryon/${session}/${id}`]);
    const { items, total } = await ok('get', '/tryon/results', lan);
    expect([total, items[0].id, items[0].shade.hexColor, items[0].input]).toEqual([1, id, expect.stringMatching(/^#/), null]);

    const url = new URL(items[0].imageUrl);
    const expires = Number(url.searchParams.get('expires_at')) * 1000 - Date.now();
    expect(expires).toBeGreaterThan(4 * 60_000);
    expect(expires).toBeLessThanOrEqual(5 * 60_000);
    expect(url.href).not.toContain('test-secret');
    expect(Buffer.from(await (await fetch(url.href)).arrayBuffer())).toEqual(JPEG);

    expect(await prisma.tryOnSession.findUnique({ where: { id: session } })).toMatchObject({
      storeResultConsent: true, storeInputConsent: false, consentVersion: '2026-12', consentAt: expect.any(Date), inputStorageKey: null
    });
    expect((await ok('get', '/tryon/sessions', lan)).items).toMatchObject([{ id: session, savedCount: 1, product: { slug: 'velvet-lip-color' } }]);
    expect((await ok('get', '/tryon/results', mai)).total).toBe(0);
    expect((await ok('get', '/tryon/sessions', mai)).total).toBe(0);
    for (const path of [`/tryon/results/${id}`, `/tryon/sessions/${session}`]) expect((await call('delete', path, mai)).status).toBe(404);
    expect((await save(mai, session)).status).toBe(404);
    expect(stored.size).toBe(1);
  });

  it('không lưu khi thiếu đồng ý, là khách, phiên của khách, phiên lỗi hoặc không phải ảnh', async () => {
    const session = await trySession(lan);
    const url = `/tryon/sessions/${session}/results?intensity=0.6`;
    expect((await call('post', url, lan, JPEG)).status).toBe(400);
    expect((await call('post', `${url}&consentVersion=cũ`, lan, JPEG)).status).toBe(400);
    expect((await call('post', `/tryon/sessions/${session}/results?intensity=2&${CONSENT}`, lan, JPEG)).status).toBe(400);
    expect((await call('post', `${url}&${CONSENT}`, lan, Buffer.from('<svg onload=alert(1)>'))).status).toBe(415);
    expect((await call('post', `${url}&${CONSENT}`, lan, { image: 'x' })).status).toBe(415);
    expect((await call('post', `${url}&${CONSENT}`, lan, Buffer.concat([JPEG, Buffer.alloc(5 * 1024 * 1024)]))).status).toBe(413);
    expect((await save(undefined, session)).status).toBe(401);
    expect((await save(lan, await trySession())).status).toBe(404);
    const failed = (await ok('post', '/tryon/sessions', lan, { shadeId })).id;
    await ok('patch', `/tryon/sessions/${failed}`, lan, { status: 'FAILED', errorCode: 'FACE_NOT_FOUND', metadata });
    expect((await save(lan, failed)).status).toBe(404);
    expect(stored.size).toBe(0);
    // Người khác, kể cả khách, không kết thúc được phiên của Lan
    const open = (await ok('post', '/tryon/sessions', lan, { shadeId })).id;
    for (const token of [mai, undefined]) {
      expect((await call('patch', `/tryon/sessions/${open}`, token, { status: 'SUCCEEDED', metadata })).status).toBe(404);
    }
  });

  it('ảnh gốc chỉ lưu kèm kết quả, hết hạn sau 30 ngày, và mất theo kết quả cuối cùng', async () => {
    const session = await trySession(lan);
    const input = () => call('put', `/tryon/sessions/${session}/input?${CONSENT}`, lan, PNG);
    expect((await input()).status).toBe(404);
    const { id } = (await save(lan, session)).body;
    expect((await input()).status).toBe(204);
    const row = await prisma.tryOnSession.findUniqueOrThrow({ where: { id: session } });
    expect(row.storeInputConsent).toBe(true);
    expect(Math.round((row.inputExpiresAt!.getTime() - Date.now()) / 86_400_000)).toBe(30);
    expect((await ok('get', '/tryon/results', lan)).items[0].input.imageUrl).toContain('input');

    await ok('delete', `/tryon/results/${id}`, lan);
    await settled(() => expect(stored.size).toBe(0));
    await vi.waitFor(async () =>
      expect(await prisma.tryOnSession.findUnique({ where: { id: session }, include: { results: true } })).toMatchObject({
        inputStorageKey: null, storeInputConsent: false, results: []
      })
    );
  });

  it('ảnh gốc quá hạn thì tác vụ dọn xóa, kết quả vẫn còn', async () => {
    const { session, id } = await saved(lan);
    await ok('put', `/tryon/sessions/${session}/input?${CONSENT}`, lan, JPEG);
    await prisma.tryOnSession.update({ where: { id: session }, data: { inputExpiresAt: new Date(Date.now() - 1) } });
    expect((await ok('get', '/tryon/results', lan)).items[0].input).toBeNull();
    await cleanUpMedia();
    expect(keys()).toEqual([`authenticated/tryon/${session}/${id}`]);
  });
});

it('endpoint dọn ảnh chỉ chạy khi có đúng khóa của lịch', async () => {
  const { id } = await saved(lan);
  await prisma.tryOnResult.update({ where: { id }, data: { deletedAt: overAnHourAgo() } });
  for (const token of [undefined, 'sai', admin]) expect((await call('get', '/cron/clean-media', token)).status).toBe(404);
  expect(stored.size).toBe(1);
  expect((await call('get', '/cron/clean-media', 'cron-test-secret-1234')).status).toBe(204);
  expect(stored.size).toBe(0);
});

describe('lỗi giữa chừng', () => {
  it('tải lên hỏng: không hiện kết quả, và tác vụ dọn xóa dòng sau một giờ', async () => {
    const session = await trySession(lan);
    const before = (await ok('get', '/tryon/results', lan)).total;
    down = 'upload';
    const failed = await save(lan, session);
    expect([failed.status, failed.body.error.code]).toEqual([502, 'STORAGE_FAILED']);
    expect((await ok('get', '/tryon/results', lan)).total).toBe(before);

    down = null;
    const result = { where: { sessionId: session } };
    await cleanUpMedia();
    expect(await prisma.tryOnResult.count(result)).toBe(1);
    await prisma.tryOnResult.updateMany({ ...result, data: { deletedAt: overAnHourAgo() } });
    await cleanUpMedia();
    expect(await prisma.tryOnResult.count(result)).toBe(0);
  });

  it('xóa hỏng: ẩn ngay, giữ dòng để lượt sau xóa lại', async () => {
    const { session, id } = await saved(lan);
    down = 'destroy';
    await ok('delete', `/tryon/sessions/${session}`, lan);
    expect((await ok('get', '/tryon/results', lan)).items.map((item: { id: string }) => item.id)).not.toContain(id);
    await settled(() => expect(console.error).toHaveBeenCalledWith(expect.stringContaining('sẽ thử lại'), expect.anything()));
    expect(stored.size).toBe(1);

    down = null;
    await prisma.tryOnResult.update({ where: { id }, data: { deletedAt: overAnHourAgo() } });
    await prisma.tryOnSession.update({ where: { id: session }, data: { deletedAt: overAnHourAgo() } });
    await cleanUpMedia();
    expect(stored.size).toBe(0);
    expect(await prisma.tryOnSession.count({ where: { id: session } })).toBe(0);
  });

  it('xóa phiên trong lúc đang tải ảnh lên: ảnh không sống lại', async () => {
    const session = await trySession(lan);
    onUpload = () => ok('delete', `/tryon/sessions/${session}`, lan);
    expect((await save(lan, session)).status).toBe(404);
    await prisma.tryOnResult.updateMany({ where: { sessionId: session }, data: { deletedAt: overAnHourAgo() } });
    await prisma.tryOnSession.updateMany({ where: { id: session }, data: { deletedAt: overAnHourAgo() } });
    await cleanUpMedia();
    expect(stored.size).toBe(0);
  });
});

describe('xóa và chia sẻ', () => {
  it('chia sẻ tạo bản sao công khai, sống độc lập với lịch sử, mất khi xóa bài', async () => {
    const { session, id } = await saved(lan);
    expect((await call('post', '/posts', mai, { body: 'Ảnh của Lan', tryOnResultId: id })).status).toBe(404);
    const post = await ok('post', '/posts', lan, { body: 'Màu này đẹp', tryOnResultId: id });
    const copy = keys().find((key) => key.startsWith('upload/posts/'))!;
    expect(stored.get(copy)).toEqual(JPEG);

    const { imageUrl } = await ok('get', `/posts/${post.id}`, lan);
    expect(imageUrl).toMatch(/^https:\/\/res\.cloudinary\.com\/test-cloud\/image\/upload\/.*posts\//);
    const queue = (await ok('get', '/admin/community-posts', admin)).items;
    const pending = queue.find((row: { id: string }) => row.id === post.id);
    expect(pending.imageUrl).toBe(imageUrl);
    expect(JSON.stringify(pending)).not.toMatch(/StorageKey|tryOnResultId/);

    await ok('delete', '/tryon/sessions', lan);
    await settled(() => expect(keys()).toEqual([copy]));
    await vi.waitFor(async () => expect(await prisma.tryOnSession.count({ where: { id: session } })).toBe(0));
    expect([(await ok('get', '/tryon/results', lan)).total, (await ok('get', '/tryon/sessions', lan)).total]).toEqual([0, 0]);
    expect((await ok('get', `/posts/${post.id}`, lan)).imageUrl).toBe(imageUrl);

    await ok('delete', `/posts/${post.id}`, lan);
    await settled(() => expect(stored.size).toBe(0));
  });

  it('chia sẻ hỏng thì không có bài nào hiện ra', async () => {
    const { id } = await saved(lan);
    down = 'upload';
    expect((await call('post', '/posts', lan, { body: 'Hỏng', tryOnResultId: id })).status).toBe(502);
    expect((await ok('get', '/posts/mine', lan)).items.map(({ body }: { body: string }) => body)).not.toContain('Hỏng');
  });

  it('xóa tài khoản xóa mọi ảnh của người đó, không đụng ảnh người khác', async () => {
    const token = await register('Xoa');
    const { session, id } = await saved(token);
    await ok('put', `/tryon/sessions/${session}/input?${CONSENT}`, token, JPEG);
    await ok('post', '/posts', token, { body: 'Bài có ảnh', tryOnResultId: id });
    const other = await saved(mai);
    expect(stored.size).toBe(4);
    await ok('delete', '/auth/profile', token, { password: 'mat-khau-dai' });
    await settled(() => expect(keys()).toEqual([`authenticated/tryon/${other.session}/${other.id}`]));
  });
});

describe('ảnh của cửa hàng', () => {
  it('thêm, sắp xếp, gắn màu và xóa ảnh sản phẩm', async () => {
    const { productId } = await prisma.productShade.findUniqueOrThrow({ where: { id: shadeId } });
    const path = `/admin/products/${productId}`;
    const publicImages = async () => (await ok('get', `/products/${productId}`)).images as { id: string; url: string; shadeId: string | null }[];
    expect((await call('post', `${path}/images`, lan, JPEG)).status).toBe(403);
    expect((await call('post', `/admin/products/${crypto.randomUUID()}/images`, admin, JPEG)).status).toBe(404);
    const first = await ok('post', `${path}/images`, admin, JPEG);
    const second = await ok('post', `${path}/images?shadeId=${shadeId}`, admin, JPEG);
    expect((await publicImages()).map((image) => [image.id, image.shadeId])).toEqual([[first.id, null], [second.id, shadeId]]);

    await ok('patch', `/admin/images/${first.id}`, admin, { sortOrder: 5 });
    expect((await ok('get', path, admin)).images.map((image: { id: string }) => image.id)).toEqual([second.id, first.id]);
    const other = await prisma.productShade.findFirstOrThrow({ where: { productId: { not: productId } } });
    expect((await call('patch', `/admin/images/${first.id}`, admin, { shadeId: other.id })).status).toBe(409);

    // Thay ảnh: giữ dòng, màu và thứ tự; chỉ đổi tệp
    const row = () => prisma.productImage.findUniqueOrThrow({ where: { id: second.id } });
    const old = await row();
    expect((await call('put', `/admin/images/${second.id}`, lan, PNG)).status).toBe(403);
    expect((await call('put', `/admin/images/${second.id}`, admin, Buffer.from('không phải ảnh'))).status).toBe(415);
    expect((await call('put', `/admin/images/${crypto.randomUUID()}`, admin, PNG)).status).toBe(404);
    down = 'upload';
    expect((await call('put', `/admin/images/${second.id}`, admin, PNG)).status).toBe(502);
    expect(await row()).toEqual(old);
    down = null;
    await ok('put', `/admin/images/${second.id}`, admin, PNG);
    const { storageKey, shadeId: keptShade, sortOrder } = await row();
    expect([keptShade, sortOrder]).toEqual([old.shadeId, old.sortOrder]);
    expect([stored.size, stored.has(`upload/${old.storageKey}`), stored.get(`upload/${storageKey}`)]).toEqual([2, false, PNG]);
    const listed = (await ok('get', '/admin/products?limit=48', admin)).items;
    expect(listed.find(({ id }: { id: string }) => id === productId).imageUrl).toContain(storageKey);
    expect(JSON.stringify(listed)).not.toContain('storageKey');

    down = 'destroy';
    expect((await call('delete', `/admin/images/${first.id}`, admin)).status).toBe(502);
    expect(await publicImages()).toHaveLength(2);
    down = null;
    for (const { id } of [first, second]) await ok('delete', `/admin/images/${id}`, admin);
    expect([await publicImages(), stored.size]).toEqual([[], 0]);
  });

  it('đặt, thay và gỡ ảnh danh mục; xóa danh mục thì xóa ảnh', async () => {
    const lips = await prisma.category.findUniqueOrThrow({ where: { slug: 'son-moi' } });
    const path = `/admin/categories/${lips.id}`;
    const imageUrl = async () => (await ok('get', '/categories')).find(({ id }: { id: string }) => id === lips.id).imageUrl as string | null;
    expect(await imageUrl()).toBeNull();
    expect((await call('put', `${path}/image`, lan, JPEG)).status).toBe(403);
    expect((await call('put', `/admin/categories/${crypto.randomUUID()}/image`, admin, JPEG)).status).toBe(404);
    await ok('put', `${path}/image`, admin, JPEG);
    const before = await imageUrl();
    // Ảnh mới đã lưu thì không xóa được ảnh cũ cũng không phải lỗi của người dùng
    down = 'destroy';
    await ok('put', `${path}/image`, admin, PNG);
    expect(await imageUrl()).not.toBe(before);
    down = null;
    const admins = await ok('get', '/admin/categories', admin);
    expect(admins.find(({ id }: { id: string }) => id === lips.id).imageUrl).toBe(await imageUrl());
    expect(JSON.stringify(admins)).not.toContain('StorageKey');

    // Còn sản phẩm: không xóa được, và ảnh phải còn nguyên
    expect((await call('delete', path, admin)).status).toBe(409);
    expect(await imageUrl()).not.toBeNull();
    await ok('delete', `${path}/image`, admin);
    await ok('delete', `${path}/image`, admin);
    expect(await imageUrl()).toBeNull();

    stored.clear();
    const empty = await ok('post', '/admin/categories', admin, { name: 'Trống', slug: 'anh-trong', parentId: null });
    await ok('put', `/admin/categories/${empty.id}/image`, admin, JPEG);
    await ok('delete', `/admin/categories/${empty.id}`, admin);
    expect(stored.size).toBe(0);
  });

  it('đặt, thay và gỡ ảnh bài Beauty Tips; xóa bài thì xóa ảnh', async () => {
    const { id } = await ok('post', '/admin/posts', admin, { title: 'Có ảnh', slug: 'co-anh', body: 'Nội dung', status: 'PUBLISHED' });
    const imageUrl = async () => (await ok('get', '/posts/co-anh')).imageUrl as string | null;
    expect(await imageUrl()).toBeNull();
    await ok('put', `/admin/posts/${id}/image`, admin, JPEG);
    const before = await imageUrl();
    await ok('put', `/admin/posts/${id}/image`, admin, PNG);
    expect(await imageUrl()).not.toBe(before);
    expect((await ok('get', '/posts')).items[0].imageUrl).toBe(await imageUrl());
    expect(stored.size).toBe(1);
    await ok('delete', `/admin/posts/${id}/image`, admin);
    expect([await imageUrl(), stored.size]).toEqual([null, 0]);
    await ok('put', `/admin/posts/${id}/image`, admin, JPEG);
    await ok('delete', `/admin/posts/${id}`, admin);
    await settled(() => expect(stored.size).toBe(0));
  });
});
