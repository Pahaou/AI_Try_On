import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';

const api = request(app);
const SESSIONS = '/api/v1/tryon/sessions';
const metadata = { source: 'UPLOAD' };
let shadeId: string;

const shadeOf = async (slug: string, product: object, shade: object = {}) => {
  const { categoryId, brandId } = await prisma.product.findFirstOrThrow({ where: { slug: 'velvet-lip-color' } });
  const created = await prisma.product.create({
    data: {
      categoryId, brandId, slug, name: slug, description: '', price: '1', status: 'ACTIVE', tryOnType: 'LIPSTICK',
      ...product,
      shades: { create: { code: 'X', name: 'X', hexColor: '#AA0000', ...shade } }
    },
    include: { shades: true }
  });
  return created.shades[0].id;
};
const start = async () => (await api.post(SESSIONS).send({ shadeId })).body.id as string;

beforeAll(async () => {
  shadeId = (await prisma.productShade.findFirstOrThrow({ where: { code: 'ROSE-01' } })).id;
});

afterAll(async () => {
  // Các file test dùng chung database, nên không để lại sản phẩm làm lệch danh sách ở file khác
  await prisma.product.deleteMany({ where: { slug: { in: ['inactive-shade', 'draft-product', 'no-tryon'] } } });
  await prisma.$disconnect();
});

describe('phiên thử', () => {
  it('ghi nhận phiên thành công của khách, suy ra sản phẩm từ màu', async () => {
    const created = await api.post(SESSIONS).send({ shadeId });
    expect([created.status, created.body.status]).toEqual([201, 'PROCESSING']);
    const done = await api.patch(`${SESSIONS}/${created.body.id}`).send({ status: 'SUCCEEDED', durationMs: 120, metadata });
    expect(done.status).toBe(204);
    const session = await prisma.tryOnSession.findUniqueOrThrow({
      where: { id: created.body.id },
      include: { product: true }
    });
    expect(session).toMatchObject({ status: 'SUCCEEDED', durationMs: 120, metadata, userId: null, inputStorageKey: null });
    expect(session.product.slug).toBe('velvet-lip-color');
    expect(session.processingFinishedAt!.getTime()).toBeGreaterThanOrEqual(session.processingStartedAt!.getTime());
  });

  it('ghi mã lỗi khi thất bại và không cho kết thúc hai lần', async () => {
    const id = await start();
    const failure = { status: 'FAILED', errorCode: 'FACE_NOT_FOUND', metadata };
    expect((await api.patch(`${SESSIONS}/${id}`).send(failure)).status).toBe(204);
    expect((await api.patch(`${SESSIONS}/${id}`).send({ status: 'SUCCEEDED', durationMs: 1, metadata })).status).toBe(409);
    expect(await prisma.tryOnSession.findUnique({ where: { id } })).toMatchObject({
      status: 'FAILED', errorCode: 'FACE_NOT_FOUND', durationMs: null
    });
  });

  it('từ chối màu ngừng bán, sản phẩm nháp và sản phẩm không hỗ trợ thử', async () => {
    const shades = [
      await shadeOf('inactive-shade', {}, { isActive: false }),
      await shadeOf('draft-product', { status: 'DRAFT' }),
      await shadeOf('no-tryon', { tryOnType: null }),
      crypto.randomUUID()
    ];
    for (const id of shades) expect((await api.post(SESSIONS).send({ shadeId: id })).status).toBe(404);
  });

  it('không nhận dữ liệu ngoài danh sách cho phép', async () => {
    const url = `${SESSIONS}/${await start()}`;
    const success = { status: 'SUCCEEDED', durationMs: 1, metadata };
    for (const body of [
      { ...success, metadata: { ...metadata, landmarks: [[0, 1]] } },
      { ...success, image: 'data:image/png;base64,' },
      { ...success, durationMs: -1 },
      { status: 'PROCESSING' }
    ]) {
      expect((await api.patch(url).send(body)).status).toBe(400);
    }
    expect((await api.patch(`${SESSIONS}/${crypto.randomUUID()}`).send(success)).status).toBe(404);
  });

  it('lọc sản phẩm theo loại thử ảo', async () => {
    const lipsticks = await api.get('/api/v1/products').query({ tryOnType: 'LIPSTICK' });
    const slugs = lipsticks.body.items.map((item: { slug: string }) => item.slug);
    expect(slugs).toContain('velvet-lip-color');
    expect(slugs).not.toContain('no-tryon');
    expect((await api.get('/api/v1/products').query({ tryOnType: 'HAT' })).status).toBe(400);

    const all = async (tryOn: boolean) =>
      (await api.get('/api/v1/products').query({ tryOn, limit: 48 })).body.items.map((item: { slug: string }) => item.slug);
    const supported = await all(true);
    expect(supported).toEqual(
      expect.arrayContaining(['velvet-lip-color', 'ma-hong-kem-nang-som', 'phan-mat-hoang-hon', 'kem-nen-lua-mong-nhe'])
    );
    expect(supported).not.toContain('no-tryon');
    expect(await all(false)).toEqual(['no-tryon']);
  });

  it('giới hạn tần suất', async () => {
    const statuses = [];
    for (let i = 0; i < 125; i++) statuses.push((await api.post(SESSIONS).send({})).status);
    expect(statuses.at(-1)).toBe(429);
  });
});
